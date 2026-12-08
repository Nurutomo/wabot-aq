/**
 * Helper HTTP bersama untuk route dan scraper API lokal.
 * Satu-satunya tempat yang tahu cara mengambil data dari internet
 * (single responsibility + dependency inversion: modul lain tidak
 * memanggil fetch secara langsung).
 */
const fetch = require('node-fetch')

const USER_AGENT = 'wabot-aq-localapi/1.0 (+https://github.com/Azaelve/wabot-aq)'
const TIMEOUT = 25000

/** Rapikan teks: buang nbsp dan spasi berlebih. */
function clean(str) {
  return String(str == null ? '' : str)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Parameter query yang aman dipakai. */
function text(value) {
  return String(value == null ? '' : value).trim()
}

/**
 * Ambil respons HTTP mentah.
 * Hook keamanan (Fitur C9 + audit round 2): sebelum fetch, URL divalidasi
 * lib/media-guard.js (blokir SSRF ke IP privat/loopback/metadata, skema
 * non-http/https). Validasi ini untuk SEMUA request lewat helper ini
 * (termasuk scraper HTML/JSON — mereka hanya memanggil host publik, jadi
 * tidak terganggu). Redirect DITANGANI MANUAL: tiap hop Location divalidasi
 * juga, supaya URL publik yang me-redirect ke IP privat tidak lolos.
 * Kalau URL ditolak, throw sebelum ada koneksi keluar.
 * @param {String} url
 * @param {Object} [options]
 * @returns {Promise<import('node-fetch').Response>}
 */
// Jumlah redirect yang diikuti (manual, tiap hop divalidasi media-guard).
const MAX_REDIRECTS = 5
const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308])

// Validasi satu URL lewat media-guard (throw bila ditolak).
// Dipakai untuk URL awal DAN tiap hop redirect.
async function guardUrl(url) {
  try {
    const { validateDownloadUrl } = require('../media-guard')
    const check = await validateDownloadUrl(url)
    if (!check.ok) throw new Error('URL ditolak media-guard: ' + check.reason)
  } catch (e) {
    if (e && /URL ditolak media-guard/.test(e.message || '')) throw e
    // [Audit 2026-12-05] FAIL-CLOSED: sebelumnya semua error lain di sini
    // ditelan dan request jalan tanpa validasi, sehingga bug/berkas
    // media-guard yang hilang mematikan proteksi SSRF secara diam-diam.
    // validateDownloadUrl menolak dengan { ok:false } (bukan throw), jadi
    // error di sini berarti guard benar-benar gagal berjalan.
    console.error('[media-guard] validasi URL gagal, request dibatalkan:', e && e.message ? e.message : e)
    throw new Error('URL tidak bisa divalidasi (media-guard gagal): ' + (e && e.message ? e.message : e))
  }
}

async function request(url, options = {}) {
  await guardUrl(url)
  // Redirect DITANGANI MANUAL (bukan 'follow'): tiap Location divalidasi
  // media-guard SEBELUM diikuti, supaya URL publik yang me-redirect ke
  // IP privat/loopback/metadata (SSRF via open redirect) tertolak.
  // 'manual' dipaksa SETELAH ...options supaya pemanggil tidak bisa
  // mengembalikannya ke 'follow'.
  let currentUrl = url
  let res = null
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    res = await fetch(currentUrl, {
      timeout: TIMEOUT,
      ...options,
      redirect: 'manual',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
        ...options.headers,
      },
    })
    if (!REDIRECT_STATUS.has(res.status)) break
    const loc = res.headers && typeof res.headers.get === 'function'
      ? res.headers.get('location')
      : null
    if (!loc) break
    if (hop === MAX_REDIRECTS) {
      try { if (res.body && typeof res.body.destroy === 'function') res.body.destroy() } catch {}
      throw new Error('Terlalu banyak redirect (max ' + MAX_REDIRECTS + ')')
    }
    const nextUrl = new URL(loc, currentUrl).toString()
    await guardUrl(nextUrl)
    try { if (res.body && typeof res.body.destroy === 'function') res.body.destroy() } catch {}
    currentUrl = nextUrl
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} dari ${new URL(currentUrl).host}`)
  return res
}

/** Ambil HTML/XML sebagai string. */
async function getHTML(url, options) {
  return (await request(url, options)).text()
}

/** Ambil JSON. */
async function getJSON(url, options = {}) {
  const res = await request(url, {
    ...options,
    headers: { Accept: 'application/json', ...options.headers },
  })
  return res.json()
}

/**
 * Ambil media (gambar/video/audio/pdf) dengan batas ukuran + tipe.
 * Memakai request() (sudah ada validasi SSRF) lalu memeriksa header
 * respons: content-length melebihi maxBytes atau content-type di luar
 * allowlist -> throw SEBELUM body dibaca. Pemanggil yang mengunduh
 * media sebaiknya memakai ini, bukan request() langsung.
 * @param {String} url
 * @param {Object} [options] { maxBytes, allowedTypes, ...fetch options }
 * @returns {Promise<import('node-fetch').Response>}
 */
async function requestMedia(url, options = {}) {
  const { maxBytes, allowedTypes, ...fetchOptions } = options || {}
  const res = await request(url, fetchOptions)
  try {
    const { validateResponseHeaders } = require('../media-guard')
    const len = res.headers && typeof res.headers.get === 'function'
      ? Number(res.headers.get('content-length'))
      : NaN
    const check = validateResponseHeaders({
      contentLength: Number.isFinite(len) ? len : undefined,
      contentType: res.headers && typeof res.headers.get === 'function' ? res.headers.get('content-type') : undefined,
    }, { maxBytes, allowedTypes })
    if (!check.ok) {
      try { if (res.body && typeof res.body.destroy === 'function') res.body.destroy() } catch {}
      throw new Error('Media ditolak media-guard: ' + check.reason)
    }
  } catch (e) {
    if (e && /Media ditolak media-guard/.test(e.message || '')) throw e
    console.error('[media-guard] validasi header media gagal:', e && e.message ? e.message : e)
  }
  return res
}

module.exports = {
  clean,
  text,
  request,
  getHTML,
  getJSON,
  requestMedia,
}
