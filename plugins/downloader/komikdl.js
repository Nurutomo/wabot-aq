// plugins/downloader/komikdl.js — baca komik dari komiku.org (scraper, tanpa API key)
// Diadaptasi 2026-11-29 dari scraper WILLzzz Termux (lib-komiku.js di lib/,
// sumber: https://whatsapp.com/channel/0029VbDyRog9WtBzxSrGmF1H).
// BUKAN .komiku lama (foreign RYO, API nexray — DIPERTAHANKAN, vonis: data benar).
// Perintah baru .komikdl + alias .kmd; TIDAK menyentuh .komiku, .komik/.bacakomik,
// menu.js, handler.js, config.js.
// Alur (tanpa session global / handler.before — pola nomor-balasan TIDAK dipakai
// karena handler.before bare-angka 1-10 sudah diklaim .stly; user mengetik ulang
// perintah lengkap dengan slug, tanpa tabrakan):
//   .komikdl <query>               -> daftar hasil bernomor (maks 10)
//   .komikdl <slug>                -> detail + 10 chapter terbaru
//   .komikdl <slug> <nomor>        -> baca chapter, kirim maks 10 halaman
//   .komikdl <slug> <nomor> <mulai>-> lanjut halaman dari nomor <mulai>
// Gambar chapter diunduh ke tmp dulu (butuh header Referer komiku.org),
// dikirim sebagai image, lalu file tmp DIHAPUS (finally). Banner pembuka
// (opening.webp) dilewati — bukan halaman komik.
// Error TIDAK pernah ditelan diam-diam: selalu dibalas jujur berisi sebabnya
// (pelajaran .carianime/.sticker).
const fs = require('fs')
const os = require('os')
const path = require('path')

// Saat deploy: lib ada di /root/wabot/lib/komiku.js (require '../../lib/komiku').
// Saat mock test lokal di ~/workspace/komik-adapt/: fallback './lib-komiku'.
let lib
try { lib = require('../../lib/komiku') } catch { lib = require('./lib-komiku') }
const { search, getDetail, getChapterImages, downloadImage, extractSlug, isBannerImage, safeFilename, sleep } = lib

// MessageType.image ('imageMessage') WAJIB dipaksa saat kirim halaman: halaman
// komik bisa berekstensi .webp, dan LegacyClient.sendFile tanpa type akan
// menebak .webp sebagai STICKER (detectType di lib/wa/legacy.js).
let MessageType
try { MessageType = require('../../lib/wa/message-type').MessageType } catch { MessageType = { image: 'imageMessage' } }

const MAX_LIST = 10      // maks hasil search / chapter di daftar
const MAX_PAGES = 10     // maks gambar chapter per perintah
const SYNOPSIS_MAX = 400 // karakter sinopsis di balasan detail

function usage(usedPrefix, command) {
  return (
    `*KomikDL — baca komik komiku.org*\n\n` +
    `Cari:\n${usedPrefix + command} <judul>\n` +
    `Contoh: ${usedPrefix + command} naruto\n\n` +
    `Detail:\n${usedPrefix + command} <slug>\n` +
    `Contoh: ${usedPrefix + command} naruto\n\n` +
    `Baca chapter (maks ${MAX_PAGES} halaman per perintah):\n${usedPrefix + command} <slug> <nomor-chapter>\n` +
    `Contoh: ${usedPrefix + command} naruto 15\n\n` +
    `Lanjut halaman berikutnya:\n${usedPrefix + command} <slug> <nomor-chapter> <halaman-mulai>\n` +
    `Contoh: ${usedPrefix + command} naruto 15 11`
  )
}

function errText(e) {
  const msg = String((e && e.message) || e || 'Error tidak diketahui')
  // axios: sertakan status HTTP bila ada (mis. 404 = slug tidak ada)
  const status = e && e.response && e.response.status
  return status ? `${msg} (HTTP ${status})` : msg
}

function pickInfo(info, keys) {
  info = info || {}
  for (const k of keys) {
    if (info[k] != null && String(info[k]).trim()) return String(info[k]).trim()
  }
  return '-'
}

function formatSearch(results, query, usedPrefix, command) {
  const list = results.slice(0, MAX_LIST)
  let teks = `*KomikDL — hasil untuk "${query}"* (${results.length} ditemukan, tampil ${list.length})\n\n`
  list.forEach((r, i) => {
    teks += `${i + 1}. *${r.title}*\n`
    if (r.type) teks += `   Tipe: ${r.type}\n`
    if (r.latestChapter) teks += `   Terbaru: ${r.latestChapter}\n`
    teks += `   ${usedPrefix + command} ${r.slug || r.url}\n\n`
  })
  teks += `Balas dengan perintah di atas untuk lihat detail.`
  return teks
}

function formatDetail(d, usedPrefix, command) {
  const latest = [...d.chapters].sort((a, b) => (b.number ?? 0) - (a.number ?? 0)).slice(0, MAX_LIST)
  let teks = `*${d.title || d.slug}*\n`
  teks += `Tipe: ${pickInfo(d.info, ['tipe', 'type'])}\n`
  teks += `Status: ${pickInfo(d.info, ['status'])}\n`
  teks += `Author: ${pickInfo(d.info, ['author', 'pengarang', 'artist'])}\n`
  teks += `Genre: ${pickInfo(d.info, ['genre', 'genres'])}\n`
  teks += `Chapter: ${d.chapterCount} total\n`
  if (d.synopsis) {
    const syn = d.synopsis.length > SYNOPSIS_MAX ? d.synopsis.slice(0, SYNOPSIS_MAX).trim() + '…' : d.synopsis
    teks += `\nSinopsis: ${syn}\n`
  }
  if (latest.length) {
    teks += `\n*${latest.length} chapter terbaru:*\n`
    latest.forEach((c, i) => {
      const num = c.number != null ? c.number : c.title
      teks += `${i + 1}. ${c.title} — ${usedPrefix + command} ${d.slug} ${num}\n`
    })
  }
  teks += `\nBaca: ${usedPrefix + command} ${d.slug} <nomor-chapter>`
  return teks
}

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const react = async (emoji) => {
    try {
      const sock = (conn && conn.sock) || conn
      if (sock && sock.sendMessage) {
        await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
      }
    } catch { /* react gagal bukan alasan gagalkan perintah */ }
  }
  try {
    await react('⏳')
    if (!args.length) return m.reply(usage(usedPrefix, command))

    // ── MODE BACA CHAPTER: .komikdl <slug> <nomor> [halaman-mulai] ──
    if (args.length >= 2 && /^\d+(\.\d+)?$/.test(args[1])) {
      const slug = extractSlug(args[0])
      if (!slug) return m.reply(`❌ Slug tidak valid: ${args[0]}`)
      const wantNum = parseFloat(args[1])
      let startPage = args[2] ? parseInt(args[2], 10) : 1
      if (!Number.isFinite(startPage) || startPage < 1) startPage = 1

      const detail = await getDetail(slug)
      const ch = detail.chapters.find((c) => c.number === wantNum)
      if (!ch) {
        const nums = detail.chapters.map((c) => c.number).filter((n) => n != null)
        const range = nums.length ? `Chapter tersedia: ${Math.min(...nums)}–${Math.max(...nums)} (${nums.length} chapter)` : 'Tidak ada chapter.'
        return m.reply(`❌ Chapter ${args[1]} tidak ditemukan di *${detail.title || slug}*.\n${range}`)
      }

      const chapter = await getChapterImages(ch.url)
      const pages = chapter.images.filter((u) => !isBannerImage(u))
      if (!pages.length) {
        return m.reply(`❌ Chapter ${ch.title} tidak berisi gambar halaman (total URL gambar: ${chapter.images.length}, semua terfilter sebagai banner/lazy). Situs mungkin berubah struktur — coba lagi nanti.`)
      }
      if (startPage > pages.length) {
        return m.reply(`❌ Halaman mulai ${startPage} melebihi total ${pages.length} halaman chapter ${ch.title}.`)
      }

      const slice = pages.slice(startPage - 1, startPage - 1 + MAX_PAGES)
      const endPage = startPage + slice.length - 1
      const tmpDir = path.join(os.tmpdir(), `komikdl-${Date.now()}-${Math.floor(Math.random() * 1e6)}`)
      let sent = 0
      let failed = 0
      try {
        for (let i = 0; i < slice.length; i++) {
          const url = slice[i]
          const pageNo = startPage + i
          const ext = (url.match(/\.(webp|jpe?g|png|gif)(?:\?|$)/i) || ['.jpg'])[0].toLowerCase()
          const file = path.join(tmpDir, `${String(pageNo).padStart(3, '0')}${ext}`)
          try {
            await downloadImage(url, file, chapter.url)
            const caption = i === 0
              ? `*${detail.title || slug} — ${ch.title}*\nHalaman ${pageNo} dari ${pages.length}`
              : ''
            await conn.sendFile(m.chat, file, path.basename(file), caption, m, { type: MessageType.image })
            sent++
          } catch (e) {
            failed++
            console.log(`[komikdl] gagal halaman ${pageNo}:`, errText(e))
          }
          await sleep(150)
        }
      } finally {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch { /* tmp wajib dibersihkan, abaikan bila gagal */ }
      }

      if (!sent) {
        return m.reply(`❌ Gagal mengunduh semua ${slice.length} halaman chapter ${ch.title} dari komiku.org. Coba lagi nanti.`)
      }
      let note = `✅ Terkirim ${sent} halaman (${startPage}–${endPage} dari ${pages.length}) chapter ${ch.title}.`
      if (failed) note += ` ${failed} halaman gagal diunduh.`
      if (endPage < pages.length) {
        note += `\nMasih ada ${pages.length - endPage} halaman lagi — lanjut: ${usedPrefix + command} ${slug} ${args[1]} ${endPage + 1}`
      }
      await react('✅')
      return m.reply(note)
    }

    // ── MODE DETAIL / SEARCH ──
    const query = args.join(' ')
    const single = args.length === 1
    if (single) {
      // Satu token: coba sebagai slug dulu; bila detail gagal, jatuh ke search.
      try {
        const d = await getDetail(query)
        if (d && d.title) {
          await react('✅')
          return m.reply(formatDetail(d, usedPrefix, command))
        }
        throw new Error('Detail kosong.')
      } catch (e) {
        const results = await search(query, { limit: MAX_LIST })
        if (!results.length) {
          return m.reply(`❌ Tidak ditemukan: "${query}" di komiku.org.\nDetail gagal (${errText(e)}) dan pencarian juga kosong. Periksa ejaan judul/slug.`)
        }
        await react('✅')
        return m.reply(formatSearch(results, query, usedPrefix, command))
      }
    }

    const results = await search(query, { limit: MAX_LIST })
    if (!results.length) return m.reply(`❌ Tidak ditemukan: "${query}" di komiku.org. Coba kata kunci lain.`)
    await react('✅')
    return m.reply(formatSearch(results, query, usedPrefix, command))
  } catch (e) {
    await react('❌')
    return m.reply(`❌ KomikDL gagal: ${errText(e)}`)
  }
}

handler.help = ['komikdl <judul>', 'komikdl <slug>', 'komikdl <slug> <chapter> [halaman]', 'kmd <judul>']
handler.tags = ['downloader']
handler.command = /^(komikdl|kmd)$/i
handler.limit = true

module.exports = handler
