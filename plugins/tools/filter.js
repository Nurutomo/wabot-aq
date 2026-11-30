// plugins/tools/filter.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/plugins/tools/filter.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: filter, efek
// Adaptasi: runtime xorizn (getMedia + run) -> handler CJS target.
// KONFLIK DIPANGKAS: `edit` sudah dipakai plugin lokal — hanya filter/efek yang hidup.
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
const EFFECTS = {
  grayscale: (s) => s.grayscale(),
  blur: (s) => s.blur(12),
  invert: (s) => s.negate({ alpha: false }),
  sepia: (s) => s.modulate({ saturation: 0.4 }).tint({ r: 112, g: 66, b: 20 }),
  sharpen: (s) => s.sharpen({ sigma: 2 }),
  terang: (s) => s.modulate({ brightness: 1.3 }),
  gelap: (s) => s.modulate({ brightness: 0.7 }),
  vivid: (s) => s.modulate({ saturation: 1.8 }),
  flip: (s) => s.flip(),
  mirror: (s) => s.flop(),
  rotate: (s) => s.rotate(90)
}
const ALIAS = { bw: 'grayscale', hitamputih: 'grayscale', negatif: 'invert', negative: 'invert', bright: 'terang', dark: 'gelap', cermin: 'mirror' }
const MAX_BYTES = 12 * 1024 * 1024
const handler = async (m, { conn, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  let effect = ((args && args[0]) || '').toLowerCase()
  effect = ALIAS[effect] || effect
  const names = [...Object.keys(EFFECTS), 'pixel']
  if (!names.includes(effect)) {
    return m.reply('Reply/kirim gambar dengan caption `' + (usedPrefix || '.') + (command || 'filter') + ' <efek>`\n\nEfek tersedia:\n' + names.map((n) => '• ' + n).join('\n'))
  }
  const media = await getImageBuffer(m)
  if (!media) return m.reply('Kirim atau reply sebuah gambar/stiker.')
  if (media.length > MAX_BYTES) return m.reply('Ukuran gambar terlalu besar (maks 12 MB).')
  let out
  try {
    const base = sharp(media, { failOn: 'none' }).rotate()
    if (effect === 'pixel') {
      const meta = await base.metadata()
      const small = await base.clone().resize(Math.max(8, Math.round(meta.width / 24)), null, { kernel: 'nearest' }).toBuffer()
      out = await sharp(small).resize(meta.width, meta.height, { kernel: 'nearest' }).png().toBuffer()
    } else {
      out = await EFFECTS[effect](base).png().toBuffer()
    }
  } catch (err) {
    console.log('[filter] gagal:', err.message)
    return m.reply('Gagal memproses gambar. Pastikan file berupa gambar yang valid.')
  }
  await sock.sendMessage(m.chat, { image: out, caption: 'Efek: ' + effect }, { quoted: m })
}
handler.help = ['filter <efek>']
handler.tags = ['tools']
handler.command = ['filter', 'efek']
handler.limit = true
module.exports = handler
