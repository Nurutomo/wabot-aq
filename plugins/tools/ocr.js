// plugins/tools/ocr.js — Port xorizn-bot src/plugins/tools/ocr.js (ISC).
// Perintah: ocr, totext, imagetotext, readtext (reply/kirim gambar).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient):
// - runtime xorizn (S.wrap + ctx sock/qmsg/mime/reply) diganti handler CJS
//   biasa; unduh via m.download()/m.quoted.download(); balas via m.reply.
// - react via raw sock (smsg target tidak punya m.react).
// - contextInfo forward spoof sumber (forwardingScore 9999 + newsletter)
//   DIHAPUS — hasil dikirim sebagai balasan biasa.
// - tesseract.js 7 terpasang di VPS; Tesseract.recognize terverifikasi live
//   di VPS 2026-11-29 (gambar uji "HELLO OCR 123 / Jakarta 2026" terbaca).
'use strict'

const Tesseract = require('tesseract.js')

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
  } catch {}
}

const handler = async (m, { conn, usedPrefix, command }) => {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || ''
  const isImage = /image/.test(mime)

  if (!isImage) {
    return m.reply(
      '⚠️ *CARA PAKAI*\n\n' +
      `> Reply/kirim gambar dengan \`${usedPrefix + command}\`\n\n` +
      '> Media yang didukung: JPG, PNG, GIF, WEBP'
    )
  }

  await react(conn, m, '🕒')

  try {
    const buffer = typeof q.download === 'function' ? await q.download().catch(() => null) : null

    if (!buffer || buffer.length === 0) {
      await react(conn, m, '❌')
      return m.reply('❌ *GAGAL*\n\n> Tidak dapat mendownload gambar')
    }

    const { data: { text: ocrText } } = await Tesseract.recognize(buffer, 'eng', {})
    const extractedText = ocrText ? ocrText.trim() : ''

    if (!extractedText || extractedText.length === 0) {
      await react(conn, m, '❌')
      return m.reply('❌ *TIDAK ADA TEKS*\n\n> Tidak ada teks yang terdeteksi di gambar')
    }

    await react(conn, m, '✅')

    const responseText =
      '📖 *OCR RESULT*\n\n' +
      '╭┈┈⬡「 📝 *TEKS* 」\n' +
      extractedText.split('\n').map((l) => `┃ ${l}`).join('\n') + '\n' +
      '╰┈┈┈┈┈┈┈⬡\n\n' +
      `> Total: ${extractedText.length} karakter`

    return m.reply(responseText)
  } catch (e) {
    console.error('[OCR ERROR]', e)
    await react(conn, m, '❌')
    return m.reply(`❌ Terjadi kesalahan saat memproses OCR: ${e.message || e}`)
  }
}

handler.help = ['ocr (reply gambar)', 'totext (reply gambar)', 'imagetotext (reply gambar)', 'readtext (reply gambar)']
handler.tags = ['tools']
handler.command = ['ocr', 'totext', 'imagetotext', 'readtext', 'imag', 'rd']
handler.limit = true

module.exports = handler
