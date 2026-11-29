/**
 * lib-komiku.js — Scraper komiku.org (search / detail / chapter images)
 *
 * Diadaptasi 2026-11-29 dari scraper asli WILLzzz Termux
 * (/root/wabot/tmp/komik-test/komiku.js) untuk plugin bot WhatsApp wabot-aq.
 * Creator scraper asli : WILLzzz Termux
 * Channel             : https://whatsapp.com/channel/0029VbDyRog9WtBzxSrGmF1H
 * Base                : https://komiku.org
 *
 * Yang diubah dari aslinya:
 * - Bagian CLI (search/detail/chapter/download/download-all/raw + printUsage)
 *   DIBUANG — file ini murni library CommonJS untuk require() plugin.
 * - emit()/JSON logger DIBUANG (plugin yang membalas ke user).
 * - downloadChapter()/downloadAll() DIBUANG — plugin hanya butuh unduh
 *   per-gambar (downloadImage) karena pengiriman dibatasi 10 halaman.
 * - DITAMBAH isBannerImage() — banner pembuka (opening.webp) harus dilewati
 *   saat mengirim halaman chapter (live-test 2026-11-29: chapter 15 berisi
 *   15 URL = 14 halaman + 1 banner opening.webp).
 *
 * Aturan error (pelajaran .carianime/.sticker): fungsi-fungsi di sini
 * MELEMPAR error jujur (throw Error dengan sebab) — TIDAK ada catch kosong.
 * Plugin yang menangkap dan membalas sebabnya ke user.
 *
 * Dependensi: axios 1.21.1 + cheerio 1.2.0 (SUDAH ada di /root/wabot/node_modules).
 */
const axios = require('axios')
const cheerio = require('cheerio')
const fs = require('fs')
const path = require('path')

// ─── Konfigurasi ────────────────────────────────────────────────
const BASE = 'https://komiku.org'
const API_BASE = 'https://api.komiku.org'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

const BASE_HEADERS = {
  'user-agent': UA,
  'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'accept-language': 'id-ID,id;q=0.9,en;q=0.8',
  'referer': `${BASE}/`,
}

// ─── Helper ─────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const sanitize = (s) => String(s ?? '').trim()
const safeFilename = (s, max = 120) =>
  String(s || 'file').replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim().slice(0, max)

function absUrl(href) {
  if (!href) return null
  if (href.startsWith('http')) return href
  if (href.startsWith('//')) return `https:${href}`
  return `${BASE}${href.startsWith('/') ? '' : '/'}${href}`
}

function extractSlug(input) {
  const s = sanitize(input)
  const m = s.match(/\/manga\/([^/?#]+)/)
  if (m) return m[1]
  if (/^[\w-]+$/.test(s)) return s
  return null
}

/**
 * Benar bila URL adalah banner pembuka chapter, bukan halaman komik.
 * Live-test 2026-11-29: banner bernama opening.webp di awal daftar gambar.
 */
function isBannerImage(url) {
  if (!url) return false
  const file = String(url).split('?')[0].split('/').pop().toLowerCase()
  return file === 'opening.webp' || file === 'opening.jpg' || file === 'opening.png'
}

// ─── HTTP ───────────────────────────────────────────────────────
async function fetchHtml(url, extraHeaders = {}) {
  const res = await axios.get(url, {
    headers: { ...BASE_HEADERS, ...extraHeaders },
    timeout: 30000,
    maxRedirects: 5,
    validateStatus: (s) => s >= 200 && s < 400,
  })
  return res.data
}

async function fetchStream(url, referer) {
  return axios.get(url, {
    responseType: 'stream',
    timeout: 60000,
    headers: { ...BASE_HEADERS, referer: referer || `${BASE}/` },
    maxRedirects: 5,
  })
}

/**
 * Unduh satu gambar ke file lokal. Melempar bila HTTP gagal / stream rusak.
 * @returns {Promise<number>} ukuran file dalam byte
 */
async function downloadImage(url, filepath, referer) {
  const res = await fetchStream(url, referer)
  const dir = path.dirname(filepath)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  return new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(filepath)
    res.data.pipe(writer)
    writer.on('finish', () => {
      try { resolve(fs.statSync(filepath).size) } catch (e) { reject(e) }
    })
    writer.on('error', reject)
    res.data.on('error', reject)
  })
}

// ─── SEARCH ─────────────────────────────────────────────────────
async function search(query, opts = {}) {
  const { limit = null } = opts
  const q = sanitize(query)
  if (!q) throw new Error('Query kosong.')

  const url = `${API_BASE}/?post_type=manga&s=${encodeURIComponent(q)}`
  const html = await fetchHtml(url)

  const $ = cheerio.load(html)
  const results = []
  const seen = new Set()

  const selectors = [
    '.bge', '.bge-list', 'div[class*="list"] article', 'article',
    '.daftar .bge', '.list-update_item',
  ]

  for (const sel of selectors) {
    const nodes = $(sel)
    if (nodes.length === 0) continue

    nodes.each((_, el) => {
      const $el = $(el)
      const link = $el.find('a').first().attr('href')
      if (!link) return
      const fullUrl = absUrl(link)
      if (seen.has(fullUrl)) return
      seen.add(fullUrl)

      const title =
        $el.find('h3, h4, .judul2, .title, .judul').first().text().trim() ||
        $el.find('a').first().attr('title') ||
        $el.find('img').first().attr('alt') ||
        null

      const img = $el.find('img').first()
      const poster = absUrl(img.attr('data-src') || img.attr('src'))

      const type = $el.find('.type, .tipe, .tipe2, span[class*="type"]').first().text().trim() || null
      const latestChapter = $el.find('.newch, .up, .chapter, .upd, span[class*="chapter"]').first().text().trim() || null

      if (title) {
        results.push({ title, url: fullUrl, slug: extractSlug(link), poster, type, latestChapter })
      }
    })

    if (results.length > 0) break
  }

  if (results.length === 0) {
    $('a[href*="/manga/"]').each((_, el) => {
      const $a = $(el)
      const href = $a.attr('href')
      const title = $a.attr('title') || $a.text().trim()
      if (!href || !title || title.length < 3) return
      const fullUrl = absUrl(href)
      if (seen.has(fullUrl)) return
      seen.add(fullUrl)
      results.push({ title, url: fullUrl, slug: extractSlug(href), poster: null, type: null, latestChapter: null })
    })
  }

  return limit ? results.slice(0, limit) : results
}

// ─── DETAIL ─────────────────────────────────────────────────────
async function getDetail(input, opts = {}) {
  const slug = extractSlug(input)
  if (!slug) throw new Error(`Slug tidak valid: ${input}`)

  const url = `${BASE}/manga/${slug}/`
  const html = await fetchHtml(url)
  const $ = cheerio.load(html)

  const title =
    $('h1[itemprop="name"]').first().text().trim() ||
    $('.judul h1, h1.judul, h1').first().text().trim() ||
    null

  const posterImg = $('img[itemprop="image"], .ims img, .cover img, .thumb img').first()
  const poster = absUrl(posterImg.attr('src') || posterImg.attr('data-src'))

  const synopsis =
    $('[itemprop="description"], p.desc, .desc, .sinopsis, .entry-content p').first().text().trim() ||
    null

  const info = {}
  $('table.inftable tr, .infolist tr, .info table tr, table tr').each((_, el) => {
    const $tr = $(el)
    const key = $tr.find('td').eq(0).text().trim().toLowerCase()
    const val = $tr.find('td').eq(1).text().trim()
    if (key && val) info[key] = val
  })

  const chapters = []
  const chapterSeen = new Set()
  const chapterSelectors = [
    '#daftarChapter tr', '.chapter table tr', '.eps-list tr',
    '.chapter-list tr', 'table tr',
  ]

  for (const sel of chapterSelectors) {
    const nodes = $(sel)
    if (nodes.length === 0) continue

    nodes.each((_, el) => {
      const $a = $(el).find('a').first()
      const href = $a.attr('href')
      const text = $a.text().trim()
      if (!href || !text) return
      const fullUrl = absUrl(href)
      if (chapterSeen.has(fullUrl)) return
      chapterSeen.add(fullUrl)

      const numMatch = text.match(/chapter\s*([\d.]+)/i) || fullUrl.match(/chapter-([\d.]+)/)
      const number = numMatch ? parseFloat(numMatch[1]) : null

      chapters.push({ title: text, url: fullUrl, number })
    })

    if (chapters.length > 0) break
  }

  chapters.sort((a, b) => (a.number ?? 0) - (b.number ?? 0))

  return {
    title, slug, url, poster, synopsis, info,
    chapterCount: chapters.length,
    chapters,
  }
}

// ─── CHAPTER IMAGES ─────────────────────────────────────────────
async function getChapterImages(chapterUrl, opts = {}) {
  const url = absUrl(chapterUrl)
  const html = await fetchHtml(url)
  const $ = cheerio.load(html)

  const images = []
  const seen = new Set()

  const containers = [
    '#Baca_Komik', '#baca-komik', '.baca-komik',
    '.chapter-content', '#chapter-content', 'article section',
  ]

  for (const sel of containers) {
    const $c = $(sel)
    if ($c.length === 0) continue

    $c.find('img').each((_, el) => {
      const $img = $(el)
      const src = $img.attr('data-src') || $img.attr('src')
      if (!src) return
      if (/lazy\.|placeholder|blank|spinner/i.test(src)) return
      const full = absUrl(src)
      if (seen.has(full)) return
      seen.add(full)
      images.push(full)
    })

    if (images.length > 0) break
  }

  if (images.length === 0) {
    $('img').each((_, el) => {
      const $img = $(el)
      const src = $img.attr('data-src') || $img.attr('src')
      if (!src) return
      if (!/\/(upload|wp-content|img)\//i.test(src)) return
      const full = absUrl(src)
      if (seen.has(full)) return
      seen.add(full)
      images.push(full)
    })
  }

  const chapterTitle =
    $('h1').first().text().trim() ||
    $('.judul h2, .chapter-title').first().text().trim() ||
    null

  return { url, chapterTitle, images }
}

module.exports = {
  BASE,
  search,
  getDetail,
  getChapterImages,
  downloadImage,
  extractSlug,
  isBannerImage,
  safeFilename,
  sleep,
}
