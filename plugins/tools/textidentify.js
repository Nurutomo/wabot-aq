// plugins/tools/textidentify.js — Port xorizn-bot textidentify.js (ISC).
// Perintah: textidentify, scantext, identifytext. OCR gambar (eng+ind).
// Adaptasi target:
// - downloadMediaMessage dari lib xorizn -> m.download()/m.quoted.download().
// - m.type (tidak ada di smsg) -> m.mtype / m.quoted.mtype.
// - tesseract.js 7 terpasang; createWorker('eng+ind') terverifikasi live di
//   VPS 2026-11-29 (gambar uji terbaca, confidence 95).
// - Persona 'Ai/Gomen ne' dipertahankan seperlunya (teks sumber).
'use strict'

const handler = async (m, { usedPrefix }) => {
  try {
    const isImage = m.mtype === 'imageMessage'
    const isQuotedImage = m.quoted && m.quoted.mtype === 'imageMessage'

    if (!isImage && !isQuotedImage) {
      return m.reply(
        '📸 *TEXT IDENTIFY*\n\n' +
        'Kirim atau reply gambar yang mengandung teks, lalu gunakan perintah ini!\n\n' +
        `> Contoh: Kirim gambar + caption \`${usedPrefix}textidentify\`\n` +
        `> Atau: Reply gambar lalu ketik \`${usedPrefix}textidentify\``
      )
    }

    await m.reply('🔍 *Sedang membaca teks dari gambar...*\n> Mohon tunggu sebentar~')

    const msg = isQuotedImage ? m.quoted : m
    const buffer = typeof msg.download === 'function' ? await msg.download().catch(() => null) : null

    if (!buffer || buffer.length === 0) {
      return m.reply('❌ *Gomen ne~* ✦\n\n> Tidak bisa mengunduh gambar. Coba lagi~ 🥺')
    }

    const { createWorker } = await import('tesseract.js')
    const worker = await createWorker('eng+ind')
    const { data: { text, confidence } } = await worker.recognize(buffer)
    await worker.terminate()

    const hasil = text ? text.trim() : ''

    if (!hasil) {
      return m.reply(
        '❌ *Tidak ada teks terdeteksi*\n\n' +
        '> Pastikan gambar jelas dan teksnya terbaca!'
      )
    }

    const akurasi = confidence ? `${Math.round(confidence)}%` : 'N/A'

    await m.reply(
      '📝 *TEXT IDENTIFY*\n' +
      '━━━━━━━━━━━━━━━\n' +
      `${hasil}\n` +
      '━━━━━━━━━━━━━━━\n' +
      `> 🎯 Akurasi: ${akurasi}`
    )
  } catch (error) {
    console.error('TextIdentify Plugin Error:', error)
    await m.reply(`❌ *Gomen ne~* ✦\n\n> ${error.message}\n\n_Ai udah coba yang terbaik tapi gagal juga... coba lagi nanti ya~ 🌸_`)
  }
}

handler.help = ['textidentify (reply gambar)']
handler.tags = ['tools']
handler.command = ['textidentify', 'scantext', 'identifytext', 'tx', 'sca', 'ide']
handler.limit = true

module.exports = handler
