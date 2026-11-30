// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/search/objectgeometrydash.js
// — Stage 7 Batch A (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.args/m.prefix, sock.sendMessage,
//   m.react) -> kontrak target wabot-aq: (m, { conn, text, args, usedPrefix,
//   command }), m.reply; react via raw socket (conn.sock), pola Stage 4.
// - User-Agent dinetralkan (sumber menyisipkan URL channel WhatsApp xorizn).
// - Rebrand "xorizn-bot"/"Hoshino AI" -> netral.
// - Tanpa API key. Endpoint: https://geometrydash.wiki.gg/wiki/Category:*_images
//   (scrape daftar objek, terverifikasi live 2026-11-29: Category:Block_images
//   HTTP 200) + https://geometrydash.wiki.gg/images/<file>.png.
// - Perilaku berat dipertahankan apa adanya (scrape 18 halaman kategori sekali
//   per 6 jam, cache memori): pemakaian pertama bisa lambat.
const axios = require('axios')

const RESULT_LIMIT = 8
const LIST_PAGE_SIZE = 30
const LIST_CACHE_TTL_MS = 10 * 60 * 1000 // 10 menit
const CACHE_TTL_MS = 6 * 60 * 60 * 1000 // 6 jam
const IMG_BASE = 'https://geometrydash.wiki.gg/images/'
const HEADERS = {
  'User-Agent': 'WABot/1.0 (+https://github.com/Azaelve/wabot-aq)',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
}

const OBJECT_CATEGORIES = [
  'Category:Animated_decor_images',
  'Category:Animated_hazard_images',
  'Category:Block_images',
  'Category:Ground_decor_images',
  'Category:Other_level_object_images',
  'Category:Outline_images',
  'Category:Pick-up_images',
  'Category:Pit_images',
  'Category:Platform_images',
  'Category:Portal_images',
  'Category:Pulsating_decor_images',
  'Category:Regular_decor_images',
  'Category:Rotating_decor_images',
  'Category:Saw-blade_images',
  'Category:Slope_images',
  'Category:Spike_images',
  'Category:Transporter_images',
  'Category:Trigger_images'
]

let objectIndexCache = { items: [], cachedAt: 0 }
let lastScrapeErrors = []
const lastListCache = new Map()

async function scrapePageFilenames (pageTitle) {
  const url = `https://geometrydash.wiki.gg/wiki/${pageTitle}`
  const { data: html } = await axios.get(url, { headers: HEADERS, timeout: 15000 })
  const found = new Set()
  const regex = /\/images\/(?:thumb\/)?([A-Za-z0-9_\-]+\.png)/gi
  let match
  while ((match = regex.exec(html)) !== null) found.add(match[1])
  return [...found]
}

function categoryLabel (categoryTitle) {
  return categoryTitle.replace(/^Category:/, '').replace(/_/g, ' ')
}

async function refreshObjectIndex () {
  const map = new Map()
  lastScrapeErrors = []
  for (const category of OBJECT_CATEGORIES) {
    try {
      const names = await scrapePageFilenames(category)
      for (const name of names) {
        if (!map.has(name)) map.set(name, categoryLabel(category))
      }
    } catch (err) {
      const status = err.response?.status
      const msg = status ? `HTTP ${status}` : (err.code || err.message || String(err))
      lastScrapeErrors.push(`${category}: ${msg}`)
      console.error(`[objectgeometrydash] gagal scrape ${category}:`, err.message || err)
    }
  }
  objectIndexCache = {
    items: [...map.entries()].map(([filename, category]) => ({ filename, category })),
    cachedAt: Date.now()
  }
  return objectIndexCache.items
}

async function getObjectIndex () {
  const isStale = Date.now() - objectIndexCache.cachedAt > CACHE_TTL_MS
  if (!objectIndexCache.items.length || isStale) await refreshObjectIndex()
  return objectIndexCache.items
}

function normalizeName (filename) {
  return filename
    .replace(/\.png$/i, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .replace(/(\d)([A-Za-z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function compact (str) { return str.replace(/\s+/g, '').toLowerCase() }

function findMatches (query, items) {
  const qTokens = normalizeName(query).split(' ').filter(Boolean)
  const qCompact = compact(query)
  const scored = []
  for (const item of items) {
    const normalized = normalizeName(item.filename)
    const nCompact = compact(normalized)
    let score = 0
    if (nCompact === qCompact) score = 1000
    else if (nCompact.includes(qCompact)) score = 500
    else {
      const allTokensPresent = qTokens.every((t) => normalized.includes(t))
      if (allTokensPresent) score = 100 + qTokens.length
    }
    if (score > 0) scored.push({ filename: item.filename, category: item.category, normalized, score })
  }
  scored.sort((a, b) => b.score - a.score)
  return scored
}

async function downloadBuffer (url) {
  const res = await axios.get(url, { headers: HEADERS, responseType: 'arraybuffer', timeout: 15000 })
  return Buffer.from(res.data)
}

function getPngDimensions (buffer) {
  if (!buffer || buffer.length < 24) return null
  if (buffer.readUInt32BE(0) !== 0x89504e47) return null
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

function cacheList (chatId, items, offset = 0) {
  lastListCache.set(chatId, { items, offset, timestamp: Date.now() })
}

function getCachedList (chatId) {
  const cached = lastListCache.get(chatId)
  if (!cached) return null
  if (Date.now() - cached.timestamp > LIST_CACHE_TTL_MS) {
    lastListCache.delete(chatId)
    return null
  }
  return cached
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const prefix = usedPrefix || '.'
  const rawArgs = (Array.isArray(args) ? args.join(' ') : String(text || '')).trim()

  const errorReply = async (error) => {
    await react('❌')
    return m.reply(
      `💥 *ERROR*\n\n` +
      `> ${error.message || 'Unknown error'}\n\n` +
      `> Maaf ya~ gagal kali ini...\n` +
      `> Coba lagi nanti ya~ 🌸`
    )
  }

  const noIndexReply = async () => {
    await react('❌')
    const detail = lastScrapeErrors.length
      ? '\n\n```' + lastScrapeErrors.slice(0, 6).join('\n') + '```'
      : ''
    return m.reply(
      `💥 *ERROR*\n\n` +
      `> Gagal ambil daftar objek dari wiki 😢\n` +
      `> Coba lagi beberapa saat ya~${detail}`
    )
  }

  async function sendObject (item) {
    try {
      const imgUrl = `${IMG_BASE}${item.filename}`
      const buffer = await downloadBuffer(imgUrl)
      const dimensions = getPngDimensions(buffer)
      const sizeKb = (buffer.length / 1024).toFixed(1)
      const normalized = normalizeName(item.filename)
      await react('✅')
      await conn.sendMessage(m.chat, {
        image: buffer,
        caption:
          `🌟 *OBJEK GEOMETRY DASH DITEMUKAN* 🌟\n\n` +
          `🖼️ *Nama:* ${normalized}\n` +
          `📁 *Filename:* ${item.filename}\n` +
          `🏷️ *Kategori:* ${item.category || '-'}\n` +
          (dimensions ? `📐 *Dimensi:* ${dimensions.width}x${dimensions.height}px\n` : '') +
          `💾 *Ukuran file:* ${sizeKb} KB\n` +
          `🔗 *Sumber:* ${imgUrl}\n\n` +
          `> File PNG-nya nyusul di bawah! ✨`
      }, { quoted: m })
      await conn.sendMessage(m.chat, {
        document: buffer,
        mimetype: 'image/png',
        fileName: item.filename
      }, { quoted: m })
    } catch (error) {
      errorReply(error)
    }
  }

  async function handleListCase (page) {
    await react('⭐')
    try {
      const items = await getObjectIndex()
      if (!items.length) return noIndexReply()
      const sorted = [...items].sort((a, b) => a.filename.localeCompare(b.filename))
      const totalPages = Math.max(1, Math.ceil(sorted.length / LIST_PAGE_SIZE))
      const clampedPage = Math.min(Math.max(1, page), totalPages)
      const start = (clampedPage - 1) * LIST_PAGE_SIZE
      const pageItems = sorted.slice(start, start + LIST_PAGE_SIZE)
      cacheList(m.chat, pageItems, start)
      const list = pageItems.map((it, i) => `│ ${start + i + 1}. ${it.filename}`).join('\n')
      await react('✅')
      return m.reply(
        `📋 *DAFTAR OBJEK GEOMETRY DASH* 📋\n\n` +
        `📄 *Halaman:* ${clampedPage}/${totalPages}\n` +
        `📦 *Total objek:* ${sorted.length}\n\n` +
        list + '\n\n' +
        `💡 *Tips:*\n` +
        `• Ambil objek langsung pakai nomor: \`${prefix}objgd ${start + 1}\`\n` +
        `• Lihat halaman lain: \`${prefix}objgd --list ${clampedPage + 1}\``
      )
    } catch (error) {
      errorReply(error)
    }
  }

  async function handleNumberSelection (number) {
    await react('⭐')
    const cached = getCachedList(m.chat)
    if (!cached) {
      await react('❌')
      return m.reply(
        `💔 *Belum Ada Daftar~*\n\n` +
        `> Belum ada daftar objek aktif di chat ini nih~\n` +
        `> Coba \`${prefix}objgd --list\` dulu ya buat liat daftarnya~ 💕`
      )
    }
    const localIndex = number - 1 - cached.offset
    const item = cached.items[localIndex]
    if (!item) {
      await react('❌')
      return m.reply(
        `💔 *Nomor Gak Valid~*\n\n` +
        `> Nomor \`${number}\` gak ada di daftar yang lagi aktif~\n` +
        `> Coba \`${prefix}objgd --list\` lagi buat liat nomor yang valid~ 💕`
      )
    }
    return sendObject(item)
  }

  async function handleSearch (query) {
    await react('⭐')
    try {
      const items = await getObjectIndex()
      if (!items.length) return noIndexReply()
      const matches = findMatches(query, items)
      if (!matches.length) {
        await react('❌')
        return m.reply(
          `💔 *Tidak Ditemukan~*\n\n` +
          `> Objek dengan kata kunci \`${query}\` gak ketemu nih~\n` +
          `> Coba kata kunci lain, atau cek \`${prefix}objgd --list\` ya~ 💕`
        )
      }
      const top = matches[0]
      const isConfident = top.score >= 500 || matches.length === 1
      if (isConfident) return sendObject(top)
      const pageItems = matches.slice(0, RESULT_LIMIT)
      cacheList(m.chat, pageItems, 0)
      const list = pageItems.map((r, i) => `│ ${i + 1}. ${r.filename}`).join('\n')
      await react('✅')
      return m.reply(
        `🌟 *HASIL PENCARIAN OBJEK GD* 🌟\n\n` +
        `🔍 *Kata kunci:* ${query}\n` +
        `📋 *Ada beberapa objek yang mirip:*\n\n` +
        list + '\n\n' +
        `💡 *Tips:* Pilih pakai nomor, contoh: \`${prefix}objgd 1\`\n` +
        `atau ketik ulang pakai nama yang lebih spesifik~`
      )
    } catch (error) {
      errorReply(error)
    }
  }

  if (!rawArgs) {
    return m.reply(
      `🔍 *CARI OBJEK GEOMETRY DASH* 🔍\n\n` +
      `✨ *Cara pakai:*\n` +
      `\`${prefix}objgd <nama objek>\`\n` +
      `\`${prefix}objgd <nomor>\` (dari daftar terakhir)\n` +
      `\`${prefix}objgd --list [halaman]\`\n\n` +
      `💫 *Contoh:*\n` +
      `\`${prefix}objgd regular block 01\`\n` +
      `\`${prefix}objgd --list 2\``
    )
  }

  if (/^--list\b/i.test(rawArgs)) {
    const rest = rawArgs.replace(/^--list\s*/i, '').trim()
    const page = parseInt(rest, 10) || 1
    return handleListCase(page)
  }

  if (/^\d+$/.test(rawArgs)) {
    return handleNumberSelection(parseInt(rawArgs, 10))
  }

  return handleSearch(rawArgs)
}

handler.help = ['objgd <nama objek>', 'objgd --list [halaman]', 'objgd <nomor>']
handler.tags = ['search']
handler.command = /^(objectgeometrydash|objgd|objgdsearch|searchobjgd|obj|objg|sear)$/i
handler.limit = true
handler.cooldown = 10000

module.exports = handler
