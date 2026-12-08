// plugins/tools/hd.js — Port xorizn-bot src/plugins/tools/hd.js (ISC).
// Perintah: hdr (4x). Balas/kirim gambar JPG/PNG.
// KONFLIK DIPANGKAS: `hd` sudah dipakai plugins/tools/enhance.js
// (/^(hd|enhance)$/i, plugin lokal yang dimuat lebih dulu) — .hd di sini
// dihapus, hanya `hdr` yang hidup. Catatan: endpoint enhancer enhance.js
// (IBM Codait) tidak merespons dari VPS (curl 000) — .hd yang lama
// kemungkinan sudah mati; koordinator yang memutuskan nasib enhance.js.
// Adaptasi target:
// - lib hd xorizn (sharp) diganti lib/hd-upscale.js (jimp 1.7.0: bicubic +
//   penajaman). Bukan AI upscale — interpolasi lokal.
// - runtime xorizn (S.wrap + ctx sock/reply) diganti handler CJS biasa;
//   unduh via quoted.download()/m.download(); kirim via conn.sendFile.
// - react via raw sock; branding bot sumber diganti 'wabot-aq'.
'use strict'

const { hdr, reminiHDFallback } = require('../../lib/hd-upscale')

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

const handler = async (m, { conn, usedPrefix, command }) => {
  const quoted = m.quoted ? m.quoted : m
  const mime = (quoted.msg || quoted).mimetype || quoted.mimetype || ''

  if (!/image\/(jpe?g|png)/.test(mime)) {
    return m.reply(
      '*IMAGE HD & UPSCALE*\n\n' +
      'Format:\n' +
      '- Balas atau kirim gambar dengan `' + usedPrefix + command + '`\n\n' +
      '*Perintah:*\n' +
      '- `' + usedPrefix + 'hdr` (Peningkatan 4x)'
    )
  }

  await react(conn, m, '⏳')

  try {
    let media = null
    if (typeof quoted.download === 'function') {
      media = await quoted.download().catch(() => null)
    }
    if (!media && typeof m.download === 'function') {
      media = await m.download().catch(() => null)
    }

    if (!media) throw new Error('Gagal mengunduh gambar.')

    const scale = /^hdr$/i.test(command) ? 4 : 2
    let resultBuffer = null

    try {
      resultBuffer = await hdr(media, scale)
    } catch (e) {
      console.warn('[HD] Upscale utama gagal, pakai fallback:', e.message)
      resultBuffer = await reminiHDFallback(media)
    }

    if (!resultBuffer) throw new Error('Gambar hasil upscale tidak ditemukan.')

    const caption = [
      '*IMAGE HD & UPSCALE*',
      '----------------------------------------',
      '*Tingkat Scale:* ' + scale + 'x',
      '*Status:* Berhasil dijernihkan',
      '',
      '© wabot-aq'
    ].join('\n')

    await conn.sendFile(m.chat, resultBuffer, 'hd.png', caption, m)
    await react(conn, m, '✨')
  } catch (err) {
    console.error('[HD ERROR]:', err)
    await react(conn, m, '❌')
    return m.reply('Gagal memproses gambar: ' + (err.message || err))
  }
}

handler.help = ['hdr']
handler.tags = ['tools']
handler.command = ['hdr']
handler.limit = true

module.exports = handler
