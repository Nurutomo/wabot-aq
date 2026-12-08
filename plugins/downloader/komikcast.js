// plugins/<kategori>/komikcast.js — baca komik dari komikcast.info
// Diadaptasi 2026-11-29 dari scraper WILLzzz Termux
// (https://whatsapp.com/channel/0029VbDyRog9WtBzxSrGmF1H),
// sumber: /root/wabot/tmp/komik-test/komikcast.js (ESM, native fetch, tanpa dep).
// Lib ESM disalin verbatim ke lib/lib-komikcast.mjs dan dimuat plugin ini
// (CommonJS) lewat dynamic import() yang lazy + di-cache (tanpa top-level await).
//
// Perintah:
//   .komikcast <query>               → cari, daftar bernomor (maks 10)
//   .komikcast <slug>                → detail + 10 chapter terbaru
//   .komikcast <slug> <nomor>        → baca chapter, kirim maks 10 halaman
//   .komikcast <slug> <nomor> <mulai>→ lanjut dari halaman <mulai> (1-69 dst.)
// Alias: .kcast (dicek 2026-11-29: tidak bentrok dengan plugin mana pun).
// Plugin .komiku LAMA (foreign RYO, API nexray) TIDAK disentuh.
//
// CATATAN WEBP: gambar chapter komikcast berformat WEBP. LegacyClient.sendFile
// di lib/wa/legacy.js menganggap file .webp sebagai STIKER bila tidak diberi
// opsi type — karena itu plugin ini selalu mengirim dengan
// { type: MessageType.image, mimetype: 'image/webp' } agar terkirim sebagai
// gambar. Perilaku WA nyata untuk gambar webp (apakah tampil sebagai gambar
// biasa) BELUM teruji live — perlu dites user di chat setelah deploy.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { pathToFileURL } = require('url')

const MAX_LIST = 10        // maks entri daftar search / chapter di detail
const MAX_PAGES = 10       // maks halaman gambar per perintah baca chapter
const IMAGE_TYPE = 'imageMessage' // = MessageType.image (lib/wa/message-type.js)

let MessageType = null
try {
  // Jalur deploy: plugins/<kategori>/komikcast.js -> lib/wa/message-type.js
  MessageType = require('../../lib/wa/message-type').MessageType
} catch {
  try { MessageType = require('../lib/wa/message-type').MessageType } catch { /* fallback di bawah */ }
}
if (!MessageType || !MessageType.image) MessageType = { image: IMAGE_TYPE }

// ---- muat lib ESM (lazy + cache promise; tanpa top-level await) ----
let libPromise = null
function loadLib() {
  // Seam untuk mock test: global.__komikcastLib yang sudah di-stub.
  if (global.__komikcastLib) return Promise.resolve(global.__komikcastLib)
  if (libPromise) return libPromise
  const candidates = [
    process.env.KOMIKCAST_LIB_PATH || '',
    path.join(__dirname, 'lib-komikcast.mjs'),            // dir adaptasi lokal
    path.join(__dirname, '..', 'lib', 'lib-komikcast.mjs'), // deploy: plugins/<kat>/ -> lib/
    path.join(__dirname, '..', '..', 'lib', 'lib-komikcast.mjs'),
  ].filter(Boolean)
  const found = candidates.find(p => { try { return fs.existsSync(p) } catch { return false } })
  if (!found) {
    libPromise = Promise.reject(new Error('lib-komikcast.mjs tidak ditemukan (cari di: ' + candidates.join(', ') + ')'))
    return libPromise
  }
  libPromise = import(pathToFileURL(found).href)
  return libPromise
}

const fmtDate = (iso) => {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10)
  return d.toISOString().slice(0, 10)
}

function errText(e) {
  const code = e && e.code
  const msg = (e && e.message) || String(e)
  if (code === 'BLOCKED' || /diblokir|anti-bot|403/.test(msg)) {
    return 'Komikcast memblokir permintaan ini (anti-bot / HTTP ' + (e.status || '403') + '). Coba lagi nanti.'
  }
  if (code === 'TIMEOUT') return 'Komikcast tidak merespons (timeout). Coba lagi nanti.'
  if (code === 'NETWORK') return 'Tidak bisa menjangkau komikcast.info (' + msg + '). Periksa koneksi server lalu coba lagi.'
  if (code === 'EMPTY_RESULT') return 'Tidak ditemukan di komikcast.info.'
  if (code === 'BAD_INPUT') return msg
  if (e && e.status === 409) return 'Komikcast menolak versi Inertia lama (HTTP 409). Lib sudah mencoba sinkron ulang dan gagal — beri tahu owner.'
  return 'Gagal: ' + msg
}

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const prefix = usedPrefix || '.'
  const cmd = command || 'komikcast'
  const reply = async (text) => {
    if (m && typeof m.reply === 'function') return m.reply(text)
    if (conn && typeof conn.reply === 'function') return conn.reply(m.chat, text, m)
    return conn.sendMessage(m.chat, text, 'conversation', { quoted: m })
  }
  const react = async (emoji) => {
    try {
      const sock = conn && conn.sock
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const usage = [
    '*Komikcast* — baca komik dari komikcast.info',
    '',
    '• Cari:',
    `  ${prefix}${cmd} <judul>`,
    '• Detail komik:',
    `  ${prefix}${cmd} <slug>`,
    '  contoh: ' + prefix + cmd + ' sss-class-suicide-hunter',
    '• Baca chapter (maks ' + MAX_PAGES + ' halaman per perintah):',
    `  ${prefix}${cmd} <slug> <nomor-chapter>`,
    `  ${prefix}${cmd} <slug> <nomor> <halaman-mulai>`,
    '  contoh: ' + prefix + cmd + ' sss-class-suicide-hunter 161',
    '  lanjut: ' + prefix + cmd + ' sss-class-suicide-hunter 161 11',
  ].join('\n')

  if (!args || !args.length) return reply(usage)

  const a0 = String(args[0]).trim()
  const a1 = args[1] != null ? String(args[1]).trim() : null
  const a2 = args[2] != null ? String(args[2]).trim() : null
  const isChapterNo = (s) => s != null && /^\d+(\.\d+)?$/.test(s)

  try {
    await react('⏳')
    const lib = await loadLib()

    // ---------- BACA CHAPTER: .komikcast <slug> <nomor> [halaman-mulai] ----------
    // Juga: URL penuh .../manga/<slug>/chapter/<nomor> sebagai argumen tunggal.
    let chapterMatch = null
    if (a1 && isChapterNo(a1)) chapterMatch = { slug: a0, number: a1, start: a2 }
    else if (!a1) {
      const cm = /\/manga\/([^/?#]+)\/chapter\/([^/?#]+)/i.exec(a0)
      if (cm) chapterMatch = { slug: decodeURIComponent(cm[1]), number: cm[2], start: null }
    }
    if (chapterMatch) {
      const start = chapterMatch.start != null ? parseInt(chapterMatch.start, 10) : 1
      if (!Number.isFinite(start) || start < 1) return reply('Nomor halaman mulai tidak valid. Contoh: ' + prefix + cmd + ' ' + chapterMatch.slug + ' ' + chapterMatch.number + ' 11')
      const ch = await lib.getChapter(chapterMatch.slug, chapterMatch.number)
      const images = Array.isArray(ch.images) ? [...ch.images].sort((x, y) => (x.page || 0) - (y.page || 0)) : []
      if (!images.length) return reply('Chapter ' + (ch.number ?? chapterMatch.number) + ' "' + (ch.title || chapterMatch.slug) + '" tidak berisi gambar.')
      const total = ch.pageCount || images.length
      if (start > total) return reply('Chapter ini hanya punya ' + total + ' halaman. Halaman mulai ' + start + ' melebihi total.')
      const slice = images.filter(im => (im.page || 0) >= start).slice(0, MAX_PAGES)
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'komikcast-'))
      let sent = 0
      const failed = []
      try {
        for (const im of slice) {
          const page = im.page
          const name = String(page).padStart(3, '0') + '.webp'
          let file
          try {
            const dl = await lib.downloadFile(im.url, tmpDir, { name, referer: 'https://komikcast.info/' })
            file = dl && dl.path ? dl.path : path.join(tmpDir, name)
          } catch (e) {
            failed.push(page)
            continue
          }
          const caption = '*' + (ch.title || ('Chapter ' + ch.number)) + '*\nHalaman ' + page + ' dari ' + total
          // type+mimetype eksplisit: tanpa ini legacy sendFile mengira .webp = stiker.
          await conn.sendFile(m.chat, file, name, caption, m, { type: MessageType.image, mimetype: 'image/webp' })
          sent++
        }
      } finally {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
      }
      if (!sent) return reply('Gagal mengunduh semua halaman chapter ' + ch.number + '. Situs mungkin memblokir unduhan gambar — coba lagi nanti.')
      let note = ''
      const nextStart = start + sent
      if (nextStart <= total) {
        note = '\n\n_Terkirim halaman ' + start + '–' + (start + sent - 1) + ' dari ' + total + ' halaman._\nLanjut: ' + prefix + cmd + ' ' + chapterMatch.slug + ' ' + chapterMatch.number + ' ' + nextStart
      } else if (failed.length) {
        note = '\n\n_' + failed.length + ' halaman gagal diunduh (hal. ' + failed.join(', ') + '). Ulangi perintah untuk mencoba lagi._'
      }
      if (note) await reply('📖 *' + (ch.title || ('Chapter ' + ch.number)) + '*' + note)
      await react('✅')
      return
    }

    // ---------- DETAIL: argumen tunggal yang mirip slug / URL detail ----------
    const looksLikeSlug = /^[\w.-]+$/.test(a0) && !isChapterNo(a0)
    const isDetailUrl = /komikcast\.info\/manga\//i.test(a0)
    if (!a1 && (looksLikeSlug || isDetailUrl)) {
      let detail = null
      try {
        detail = await lib.getDetail(a0, { limit: MAX_LIST })
      } catch (e) {
        // Slug tidak ada -> jatuh ke pencarian, supaya ".komikcast hunter"
        // tetap menampilkan hasil cari, bukan sekadar error.
        if (e && (e.code === 'EMPTY_RESULT' || e.status === 404)) detail = null
        else throw e
      }
      if (detail) {
        const lines = []
        lines.push('*' + (detail.title || detail.slug) + '*')
        if (detail.alternativeTitles && detail.alternativeTitles.length) lines.push('_' + detail.alternativeTitles[0] + '_')
        lines.push('Tipe: ' + (detail.type || '-'))
        lines.push('Status: ' + (detail.status || '-'))
        if (detail.author) lines.push('Author: ' + detail.author)
        if (detail.artist && detail.artist !== detail.author) lines.push('Artist: ' + detail.artist)
        if (detail.genres && detail.genres.length) lines.push('Genre: ' + detail.genres.join(', '))
        if (detail.rating != null) lines.push('Rating: ' + detail.rating + (detail.ratingCount != null ? ' (' + detail.ratingCount + ' penilai)' : ''))
        if (detail.releaseYear) lines.push('Rilis: ' + detail.releaseYear)
        lines.push('Chapter: ' + (detail.chapterCount ?? (detail.chapters || []).length) + ' chapter')
        if (detail.latestChapter) lines.push('Terbaru: Chapter ' + detail.latestChapter.number + ' (' + fmtDate(detail.latestChapter.publishedAt) + ')')
        const chs = (detail.chapters || []).slice(0, MAX_LIST)
        if (chs.length) {
          lines.push('')
          lines.push('*' + MAX_LIST + ' chapter terbaru:*')
          chs.forEach((c, i) => lines.push((i + 1) + '. Chapter ' + c.number + ' — ' + fmtDate(c.publishedAt)))
          lines.push('')
          lines.push('Baca: ' + prefix + cmd + ' ' + detail.slug + ' <nomor-chapter>')
        }
        if (detail.synopsis) lines.push('', detail.synopsis.slice(0, 500))
        await reply(lines.join('\n'))
        await react('✅')
        return
      }
      // jatuh ke bawah: perlakukan sebagai kata kunci pencarian
    }

    // ---------- SEARCH: sisa argumen digabung jadi kata kunci ----------
    const query = args.join(' ').trim()
    if (!query) return reply(usage)
    const results = await lib.search(query, { category: 'all', limit: MAX_LIST })
    if (!results || !results.length) return reply('Tidak ditemukan hasil untuk "' + query + '" di komikcast.info.')
    const lines = ['*Komikcast: ' + query + '*', '']
    results.slice(0, MAX_LIST).forEach((it, i) => {
      lines.push((i + 1) + '. *' + (it.title || '-') + '*')
      lines.push('   Tipe: ' + (it.type || '-') + ' | Status: ' + (it.status || '-'))
      lines.push('   Slug: ' + (it.slug || '-'))
    })
    lines.push('')
    lines.push('Lihat detail: ' + prefix + cmd + ' <slug>')
    await reply(lines.join('\n'))
    await react('✅')
  } catch (e) {
    await react('❌')
    return reply(errText(e))
  }
}

handler.help = ['komikcast <query|slug>', 'komikcast <slug> <chapter> [halaman-mulai]', 'kcast <query|slug>']
handler.tags = ['search']
handler.command = /^(komikcast|kcast)$/i
handler.limit = true

module.exports = handler
