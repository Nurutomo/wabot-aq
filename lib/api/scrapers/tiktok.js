/**
 * Scraper TikTok: tikwm sebagai sumber utama, tikloapp sebagai cadangan
 * (termasuk untuk postingan foto/live photo), dan scrape langsung halaman
 * tiktok.com sebagai cadangan terakhir.
 *
 * Diagnosis 2026-11-30 (Fase 3): tikwm DAN tikloapp sama-sama HANG dari VPS
 * maupun dari VM lain (curl 15 detik, 0 byte) — kedua host mati/hang, bukan
 * blokir IP VPS. Penyebab hang rute /dl/tiktok: viaTikwm me-retry 3x dengan
 * timeout 25 detik per percobaan (lib/api/http) + tikloapp 25 detik, jadi
 * total bisa >90 detik tanpa respons. Perbaikan: timeout tegas per sumber
 * (8 dtk tikwm/tikloapp, 12 dtk langsung; total terburuk ~36 dtk) dan sumber
 * ketiga berupa scrape langsung halaman video tiktok.com — halaman itu
 * terbukti masih mengembalikan JSON __UNIVERSAL_DATA__ lengkap (playAddr,
 * cover, durasi, author) dari VPS.
 * Pesan error dibuat jujur: bedakan rate limit, cadangan tak terhubungi,
 * dan media tidak ditemukan.
 */
const { getJSON, getHTML, request } = require('../http')

const TIKWM = 'https://www.tikwm.com/api/?url='
const TIKLO = 'https://tikloapp.com/api/download/'
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const TIKWM_ATTEMPTS = 2
const TIKWM_RETRY_MS = 1300 // di atas batas 1 request/detik tikwm
const TIKWM_TIMEOUT_MS = 8000
const TIKLO_TIMEOUT_MS = 8000
const DIRECT_TIMEOUT_MS = 12000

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
 * Ambil playAddr dari HTML mentah sebagai cadangan bila JSON
 * __UNIVERSAL_DATA__ tidak bisa diurai (halaman berubah sebagian).
 * @param {String} html
 * @returns {String} URL video atau ''
 */
function extractPlayAddr(html) {
  const m = /"playAddr":"((?:[^"\\]|\\.)*)"/.exec(String(html || ''))
  if (!m) return ''
  try {
    return JSON.parse(`"${m[1]}"`)
  } catch {
    return m[1].replace(/\\u002F/g, '/').replace(/\\\//g, '/')
  }
}

/**
 * Urai halaman video TikTok (fungsi murni, mudah dites).
 * Sumber: JSON __UNIVERSAL_DATA_FOR_REHYDRATION__ ->
 * __DEFAULT_SCOPE__['webapp.video-detail'].itemInfo.itemStruct.
 * @param {String} html isi halaman tiktok.com
 * @returns {Object|null} hasil seragam (video/photos) atau null bila tidak ada data
 */
function parseDirectPage(html) {
  const text = String(html || '')
  const script = /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/.exec(text)
  if (script) {
    try {
      const data = JSON.parse(script[1])
      const item = data
        && data.__DEFAULT_SCOPE__
        && data.__DEFAULT_SCOPE__['webapp.video-detail']
        && data.__DEFAULT_SCOPE__['webapp.video-detail'].itemInfo
        && data.__DEFAULT_SCOPE__['webapp.video-detail'].itemInfo.itemStruct
      if (item) {
        const author = item.author || {}
        const name = author.nickname || author.uniqueId || ''
        const video = item.video || {}
        const images = item.imagePost && Array.isArray(item.imagePost.images)
          ? item.imagePost.images
            .map((im) => im && im.imageURL && Array.isArray(im.imageURL.urlList) && im.imageURL.urlList[0])
            .filter(Boolean)
          : []
        if (images.length) {
          return photoResult({
            id: String(item.id || ''),
            title: item.desc || '',
            author: name,
            images,
          })
        }
        const play = video.playAddr || video.downloadAddr || ''
        if (play) {
          return videoResult({
            id: String(item.id || ''),
            title: item.desc || '',
            author: name,
            duration: video.duration || 0,
            cover: video.cover || video.originCover || '',
            video: play,
          })
        }
      }
    } catch {
      // JSON rusak — jatuh ke regex di bawah
    }
  }
  const play = extractPlayAddr(text)
  if (!play) return null
  const cover = /"originCover":"((?:[^"\\]|\\.)*)"/.exec(text)
  const author = /"uniqueId":"([^"]+)"/.exec(text)
  const id = /\/video\/(\d+)/.exec(text)
  return videoResult({
    id: id ? id[1] : '',
    title: '',
    author: author ? author[1] : '',
    duration: 0,
    cover: cover ? cover[1].replace(/\\u002F/g, '/').replace(/\\\//g, '/') : '',
    video: play,
  })
}

/**
 * Sumber utama: tikwm (tanpa API key). Di-retry karena API gratisnya
 * membatasi 1 request/detik (code -1 "Free Api Limit") — tanpa retry,
 * satu kena-limit langsung jatuh ke cadangan.
 * @returns {Promise<{result: Object|null, rateLimited: Boolean}>}
 */
async function viaTikwm(url) {
  let rateLimited = false
  for (let i = 0; i < TIKWM_ATTEMPTS; i++) {
    try {
      const json = await getJSON(TIKWM + encodeURIComponent(url), { timeout: TIKWM_TIMEOUT_MS })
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
    timeout: TIKLO_TIMEOUT_MS,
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
 * Cadangan terakhir: scrape langsung halaman tiktok.com (tanpa API key).
 * Halaman video publik masih mengembalikan JSON lengkap dari VPS.
 */
async function viaDirect(url) {
  const html = await getHTML(url, {
    timeout: DIRECT_TIMEOUT_MS,
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
    },
  })
  const result = parseDirectPage(html)
  if (!result) {
    if (/captcha|verify you are human|verify to continue/i.test(html)) {
      throw new Error('TikTok menampilkan halaman verifikasi (captcha) — coba lagi nanti')
    }
    throw new Error('Media TikTok tidak ditemukan (URL salah atau postingan privat)')
  }
  return result
}

/**
 * Ambil media TikTok (video, foto, atau live photo).
 * Urutan: scrape langsung dulu (satu-satunya sumber yang terbukti hidup
 * dari VPS saat ini — tiktok.com mengembalikan JSON lengkap, ~1-2 detik),
 * lalu tikwm, lalu tikloapp. Total terburuk ~36 detik
 * (12 + 2x8 + 8), tidak lagi hang 90 detik.
 * @param {String} url
 * @returns {Promise<Object>} hasil seragam
 */
async function tiktok(url) {
  const target = parseTikTokUrl(url)

  try {
    return await viaDirect(target)
  } catch (directErr) {
    const primary = await viaTikwm(target).catch(() => ({ result: null, rateLimited: false }))
    if (primary.result) return primary.result

    const fallback = await viaTikloapp(target).catch(() => null)
    if (fallback) return fallback

    throw new Error(primary.rateLimited
      ? `TikTok membatasi permintaan sesaat (rate limit) dan ${directErr.message} — coba lagi beberapa detik lagi`
      : `Gagal mengambil media TikTok: ${directErr.message} (tikwm dan tikloapp juga tidak merespons)`)
  }
}

module.exports = {
  tiktok,
  parseTikTokUrl,
  normalizeTikloapp,
  videoResult,
  photoResult,
  parseDirectPage,
  extractPlayAddr,
  TIKWM_ATTEMPTS,
  TIKWM_TIMEOUT_MS,
  TIKLO_TIMEOUT_MS,
  DIRECT_TIMEOUT_MS,
}
