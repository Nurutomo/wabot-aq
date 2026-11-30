/**
 * Scraper Facebook keyless (tanpa login).
 *
 * Status 2026-11-30 (Fase 3): TIDAK ADA sumber keyless yang berhasil dari VPS.
 * - mbasic.facebook.com mengalihkan ke halaman login (302 -> login.php).
 * - fdown.net diblokir Cloudflare (403 "Just a moment...").
 * - Jaky /v1/download/facebook juga HTTP 500.
 * Modul ini tetap mencoba dua jalur keyless yang tersisa (mbasic lalu www,
 * keduanya dicari playable_url di HTML) supaya bisa sembuh sendiri bila
 * Facebook membuka lagi akses publik, dan bila gagal memberi pesan jelas
 * tanpa memanggil Jaky lagi (hemat kuota — Jaky sudah pasti 500).
 */
const { getHTML } = require('../http')

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const FB_TIMEOUT_MS = 10000

const FB_URL = /^https?:\/\/(?:www\.|m\.|web\.|mbasic\.)?facebook\.com\//i
const FB_WATCH_URL = /^https?:\/\/fb\.watch\//i

/**
 * Validasi URL Facebook.
 * @param {String} value
 * @returns {String} URL yang sudah dirapikan
 */
function parseFacebookUrl(value) {
  const url = String(value == null ? '' : value).trim()
  if (!FB_URL.test(url) && !FB_WATCH_URL.test(url)) {
    throw new Error('URL Facebook tidak valid (contoh: https://www.facebook.com/NASA/videos/123/)')
  }
  return url
}

/** Dekode string JSON yang ter-escape (\/, \u002F, dsb.). */
function decodeJsonString(raw) {
  try {
    return JSON.parse(`"${raw}"`)
  } catch {
    return String(raw).replace(/\\u002F/g, '/').replace(/\\\//g, '/')
  }
}

/**
 * Cari URL video (playable_url) di HTML halaman Facebook.
 * @param {String} html
 * @returns {{sd: String, hd: String}} URL SD/HD ('' bila tidak ada)
 */
function extractPlayableUrl(html) {
  const text = String(html || '')
  const out = { sd: '', hd: '' }
  const hd = /"playable_url_quality_hd":"((?:[^"\\]|\\.)*)"/.exec(text)
  if (hd) out.hd = decodeJsonString(hd[1])
  const sd = /"playable_url":"((?:[^"\\]|\\.)*)"/.exec(text)
  if (sd) out.sd = decodeJsonString(sd[1])
  return out
}

/** Ambil og:title / og:description / og:image bila ada. */
function extractMeta(html) {
  const text = String(html || '')
  const pick = (prop) => {
    const m = new RegExp(`<meta[^>]+property="${prop}"[^>]+content="([^"]*)"`, 'i').exec(text)
      || new RegExp(`<meta[^>]+content="([^"]*)"[^>]+property="${prop}"`, 'i').exec(text)
    return m ? m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"') : ''
  }
  return { title: pick('og:title'), description: pick('og:description'), thumbnail: pick('og:image') }
}

/** Coba satu halaman Facebook, kembalikan hasil bila ada playable_url. */
async function tryPage(url) {
  const html = await getHTML(url, {
    timeout: FB_TIMEOUT_MS,
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
    },
  })
  const { sd, hd } = extractPlayableUrl(html)
  const video = hd || sd
  if (!video) return null
  const meta = extractMeta(html)
  return {
    title: meta.title || '',
    author: { name: '', url: '' },
    description: meta.description || '',
    video,
    hd,
    sd,
    thumbnail: meta.thumbnail || '',
  }
}

/**
 * Ambil video Facebook publik (keyless).
 * Jalur: mbasic.facebook.com (paling ringan) -> www.facebook.com.
 * @param {String} url
 * @returns {Promise<Object>}
 */
async function facebook(url) {
  const target = parseFacebookUrl(url)
  const mbasic = target.replace(
    /^https?:\/\/(?:www\.|m\.|web\.)?facebook\.com/i,
    'https://mbasic.facebook.com'
  )
  const attempts = mbasic === target ? [target] : [mbasic, target]
  for (const attempt of attempts) {
    try {
      const result = await tryPage(attempt)
      if (result) return result
    } catch (e) {
      // Lanjut ke percobaan berikutnya; error akhir dilaporkan di bawah.
    }
  }
  throw new Error(
    'Video Facebook tidak bisa diambil tanpa login dari server ini ' +
    '(mbasic dialihkan ke halaman login, fdown diblokir Cloudflare, Jaky HTTP 500) — ' +
    'coba unduh dari aplikasi Facebook lalu kirim videonya langsung'
  )
}

module.exports = { facebook, parseFacebookUrl, extractPlayableUrl, extractMeta, FB_TIMEOUT_MS }
