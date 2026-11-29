// plugins/tools/compress.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/plugins/tools/compress.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: compress, kompres
// Adaptasi: runtime xorizn (getMedia + run {sock,msg,from,args,prefix,reply}) -> handler
// CJS target; unduh via quoted.download()/m.download().
'use strict'

const sharp = require('sharp')

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

async function getImageBuffer(m) {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/image/.test(mime)) return null
  let buf = null
  if (typeof q.download === 'function') buf = await q.download().catch(() => null)
  if (!buf && q !== m && typeof m.download === 'function') buf = await m.download().catch(() => null)
  return buf
}

const handler = async (m, { conn, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const q = Math.min(Math.max(parseInt((args && args[0]) || '', 10) || 55, 10), 90)
  const media = await getImageBuffer(m)
  if (!media) return m.reply('Reply gambar dengan caption `' + (usedPrefix || '.') + (command || 'compress') + ' [kualitas 10-90]`.')
  try {
    const out = await sharp(media, { failOn: 'none' }).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: q, mozjpeg: true }).toBuffer()
    const kb = (n) => (n / 1024).toFixed(0) + ' KB'
    await sock.sendMessage(m.chat, { image: out, caption: 'Dikompres: ' + kb(media.length) + ' → ' + kb(out.length) + ' (kualitas ' + q + ')' }, { quoted: m })
  } catch (e) {
    console.log('[compress]', e.message)
    return m.reply('Gagal memproses gambar.')
  }
}
handler.help = ['compress [kualitas 10-90]']
handler.tags = ['tools']
handler.command = ['compress', 'kompres', 'com', 'kom']
handler.limit = true
module.exports = handler
