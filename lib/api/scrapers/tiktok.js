/**
 * Scraper TikTok: tikwm sebagai sumber utama, tikloapp sebagai cadangan
 * (termasuk untuk postingan foto/live photo).
 * Perbaikan 2026-11-29 (Fase 1b): tikwm di-retry karena API gratisnya
 * membatasi 1 request/detik (code -1 "Free Api Limit") — tanpa retry,
 * satu kena-limit langsung jatuh ke cadangan; tikloapp DITAHAN sebagai
 * cadangan (sempat dikira mati 2026-11-29 07:54, ternyata hanya DNS VPS
 * yang mati saat itu; setelah DNS pulih tikloapp hidup, HTTP 200).
 * Pesan error dibuat jujur: bedakan rate limit, cadangan tak terhubungi,
 * dan media tidak ditemukan.
 */
const { getJSON, request } = require('../http')

const TIKWM = 'https://www.tikwm.com/api/?url='
const TIKLO = 'https://tikloapp.com/api/download/'
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const TIKWM_ATTEMPTS = 3
const TIKWM_RETRY_MS = 1300 // di atas batas 1 request/detik tikwm

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const TT_URL = /^https?:\/\/(?:www\.|m\.|vt\.|vm\.)?tiktok\.com\//i

/**
 * Validasi URL TikTok.
 * @param {String} value
 * @returns {String} URL yang sudah dirapikan
 */
function parseTikTokUrl(value) {
  const url = String(value == null ? '' : value).trim()
  if (!TT_URL.test(url)) throw new Error('URL TikTok tidak valid (contoh: https://www.tiktok.com/@user/video/123)')
  return url
}

/** Bentuk hasil seragam untuk video. */
function videoResult({ id = '', title = '', author = '', duration = 0, cover = '', video = '' }) {
  return { type: 'video', id, title, author, duration, cover, video, images: [], live: [] }
}

/** Bentuk hasil seragam untuk postingan foto/live photo. */
function photoResult({ id = '', title = '', author = '', images = [], live = [] }) {
  return { type: 'photos', id, title, author, duration: 0, cover: images[0] || '', video: '', images, live }
}

/** Ubah respons tikloapp menjadi hasil seragam. */
function normalizeTikloapp(json) {
  if (!json || !json.ok) return null
  if (json.type === 'video' && json.links) {
    const video = json.links.nowm || json.links.hd || json.links.mp3 || ''
    if (!video) return null
    return videoResult({
      id: json.id,
      title: json.title,
      author: json.author,
      duration: json.duration,
      cover: json.cover,
      video,
    })
  }
  const images = Array.isArray(json.images) ? json.images.filter(Boolean) : []
  if (images.length) {
    return photoResult({
      id: json.id,
      title: json.title || '',
      author: json.author || '',
      images,
      live: Array.isArray(json.live) ? json.live.filter(Boolean) : [],
    })
  }
  return null
}

/**
 * Sumber utama: tikwm (tanpa API key). Di-retry sampai 3x dengan jeda
 * 1,3 detik karena API gratisnya membatasi 1 request/detik
 * (code -1, msg "Free Api Limit: 1 request/second.").
 * @returns {Promise<{result: Object|null, rateLimited: Boolean}>}
 */
async function viaTikwm(url) {
  let rateLimited = false
  for (let i = 0; i < TIKWM_ATTEMPTS; i++) {
    try {
      const json = await getJSON(TIKWM + encodeURIComponent(url))
      if (json && json.code === 0 && json.data) {
        const data = json.data
        const video = data.hdplay || data.play || data.wmplay || ''
        if (!video) return { result: null, rateLimited: false }
        return {
          result: videoResult({
            id: data.id,
            title: data.title || '',
            author: data.author ? data.author.nickname || data.author.unique_id : '',
            duration: data.duration || 0,
            cover: data.cover || '',
            video: /^https?:\/\//i.test(video) ? video : 'https://www.tikwm.com' + video,
          }),
          rateLimited: false,
        }
      }
      // code -1 = rate limit -> retry; code lain = respons final, jangan retry
      if (json && json.code === -1) rateLimited = true
      else return { result: null, rateLimited: false }
    } catch (e) {
      // Error jaringan ikut di-retry (bisa jadi sesaat); tandai bila menyebut limit
      if (/limit/i.test(e.message || '')) rateLimited = true
    }
    if (i < TIKWM_ATTEMPTS - 1) await sleep(TIKWM_RETRY_MS)
  }
  return { result: null, rateLimited }
}

/** Cadangan: tikloapp (mendukung foto/live photo). */
async function viaTikloapp(url) {
  const res = await request(TIKLO, {
    method: 'POST',
    body: JSON.stringify({ url }),
    headers: {
      'User-Agent': USER_AGENT,
      'Content-Type': 'application/json',
      Origin: 'https://tikloapp.com',
      Referer: 'https://tikloapp.com/id/tiktok-live-photo-downloader/',
      Accept: 'application/json',
    },
  })
  return normalizeTikloapp(await res.json())
}

/**
 * Ambil media TikTok (video, foto, atau live photo).
 * @param {String} url
 * @returns {Promise<Object>} hasil seragam
 */
async function tiktok(url) {
  const target = parseTikTokUrl(url)

  const primary = await viaTikwm(target).catch(() => ({ result: null, rateLimited: false }))
  if (primary.result) return primary.result

  let fallbackErr = null
  const fallback = await viaTikloapp(target).catch((e) => { fallbackErr = e; return null })
  if (fallback) return fallback

  // Keduanya gagal — beri pesan jujur, bukan mentahan node-fetch.
  if (fallbackErr) {
    const unreachable = /EAI_AGAIN|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EPIPE|socket hang up/i.test(fallbackErr.message || '')
    const why = unreachable ? 'layanan cadangan tidak bisa dihubungi' : fallbackErr.message
    throw new Error(primary.rateLimited
      ? `TikTok membatasi permintaan sesaat (rate limit) dan ${why} — coba lagi beberapa detik lagi`
      : `Gagal mengambil media TikTok: ${why}`)
  }
  throw new Error(primary.rateLimited
    ? 'TikTok membatasi permintaan sesaat (rate limit) — coba lagi beberapa detik lagi'
    : 'Media TikTok tidak ditemukan (URL salah atau postingan privat)')
}

module.exports = { tiktok, parseTikTokUrl, normalizeTikloapp, videoResult, photoResult }
