/**
 * Scraper stiker LINE keyless (tanpa login) lewat store.line.me.
 * Terbukti 2026-11-30 dari VPS: halaman produk HTTP 200 dan memuat daftar
 * stiker di atribut data-preview (JSON ter-escape HTML) dengan staticUrl
 * langsung ke stickershop.line-scdn.net. Tanpa API key.
 */
const { getHTML } = require('../http')

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const LINE_TIMEOUT_MS = 12000

const LINE_URL = /^https?:\/\/store\.line\.me\/stickershop\/product\/(\d+)/i

/**
 * Validasi URL produk stiker LINE.
 * @param {String} value
 * @returns {{id: String, url: String}}
 */
function parseLineUrl(value) {
  const match = LINE_URL.exec(String(value == null ? '' : value).trim())
  if (!match) throw new Error('URL stiker LINE tidak valid (contoh: https://store.line.me/stickershop/product/8149770)')
  return { id: match[1], url: String(value).trim() }
}

/** Unescape entitas HTML di dalam atribut data-preview. */
function unescapeHtml(value) {
  return String(value || '')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

/**
 * Urai halaman produk LINE (fungsi murni, mudah dites).
 * @param {String} html
 * @returns {{title: String, author: String, animated: Boolean, stickers: String[]}|null}
 */
function parseLinePage(html) {
  const text = String(html || '')
  const titleMatch = /<title>(.*?)<\/title>/i.exec(text)
  const rawTitle = titleMatch ? titleMatch[1].replace(/&amp;/g, '&').trim() : ''
  const title = rawTitle.split(' – ')[0].split(' | ')[0].trim()
  const authorMatch = /"authorName":"([^"]+)"/.exec(text)
    || /"creatorName":"([^"]+)"/.exec(text)
    || /mdCMN08Author[^>]*>([^<]+)</.exec(text)
  const stickers = []
  const seen = new Set()
  for (const m of text.matchAll(/data-preview='([^']*)'/g)) {
    try {
      const item = JSON.parse(unescapeHtml(m[1]))
      const url = item.staticUrl || item.fallbackStaticUrl || ''
      // Abaikan sampul paket (id = id produk, URL .../product/.../main.png)
      // — hanya stiker asli yang URL-nya mengandung '/sticker/'.
      if (!url || !url.includes('/sticker/') || seen.has(url)) continue
      seen.add(url)
      stickers.push({ url, animated: item.type === 'animation' })
    } catch {
      // Abaikan blob preview yang rusak
    }
  }
  if (!stickers.length) return null
  return {
    title,
    author: authorMatch ? authorMatch[1] : '',
    animated: stickers.some((s) => s.animated),
    stickers: stickers.map((s) => s.url),
  }
}

/**
 * Ambil daftar stiker sebuah produk LINE Store.
 * @param {String} url
 * @returns {Promise<Object>}
 */
async function linesticker(url) {
  const target = parseLineUrl(url)
  const html = await getHTML(target.url, {
    timeout: LINE_TIMEOUT_MS,
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  })
  const result = parseLinePage(html)
  if (!result) throw new Error('Stiker tidak ditemukan (URL salah atau produk tidak tersedia)')
  return { id: target.id, ...result }
}

module.exports = { linesticker, parseLineUrl, parseLinePage, unescapeHtml, LINE_TIMEOUT_MS }
