// plugins/tools/hd3.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/nimbus/plugins/tools/hd3.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: hd3, enhance3, upscale3, unblur
// Adaptasi: handler xorizn (m.react/m.prefix/config bot) -> handler CJS target;
// unduh via quoted.download()/m.download(); kirim dokumen hasil via raw sock.
'use strict'

const axios = require('axios')
const FormData = require('form-data')
const sharp = require('sharp')

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

const handler = async (m, { conn, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/image/.test(mime)) {
    return m.reply(
      '*FITUR HD ENHANCE V3 (UNBLUR)*\n\n' +
      'Memperbaiki gambar buram menjadi jelas dengan AI.\n\n' +
      '*Cara:* kirim gambar atau balas gambar dengan `' + (usedPrefix || '.') + (command || 'hd3') + '`'
    )
  }
  await react(conn, m, '🕕')
  try {
    let buffer = null
    if (typeof q.download === 'function') buffer = await q.download().catch(() => null)
    if (!buffer && q !== m && typeof m.download === 'function') buffer = await m.download().catch(() => null)
    if (!buffer) { await react(conn, m, '❌'); return m.reply('Gagal mengunduh gambar. Coba kirim ulang.') }
    const form = new FormData()
    form.append('image', buffer, { filename: 'image.jpg', contentType: 'image/jpeg' })
    const response = await axios.post('https://my.izuka-api.xyz/api/tools/unblur', form, { headers: form.getHeaders(), timeout: 60000 })
    const data = response.data
    if (!data || !data.status || !data.result || !data.result.output_url || !data.result.output_url[0]) {
      await react(conn, m, '❌')
      return m.reply('AI gagal memproses gambarmu kali ini. Coba lagi nanti.')
    }
    await react(conn, m, '✅')
    const resultUrl = data.result.output_url[0]
    const thumbBuffer = await sharp(buffer).resize(50, 50).jpeg({ quality: 30 }).toBuffer()
    await sock.sendMessage(m.chat, {
      document: { url: resultUrl },
      mimetype: 'image/jpeg',
      jpegThumbnail: thumbBuffer,
      fileName: 'UNBLUR_wabot-aq.jpg'
    }, { quoted: m })
  } catch (e) {
    console.error('[hd3]', e.message)
    await react(conn, m, '❌')
    return m.reply('Gagal memproses gambar: ' + (e.message || e))
  }
}
handler.help = ['hd3 (reply gambar)']
handler.tags = ['tools']
handler.command = ['hd3', 'enhance3', 'upscale3', 'unblur', 'enha', 'upsc']
handler.limit = true
module.exports = handler
