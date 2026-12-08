// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/speed.js
// Perubahan: HANYA alias bebas yang dipasang — command 'speed' SUDAH dipakai target
// (plugins/tools/speed.js, ping|speed|info) sehingga dibuang; file ini memakai nama
// videospeed.js dengan command kecepatan|slowmo. lib/ffm + getMedia sumber diganti
// lib/converter target (ffmpeg, sudah ada) + q.download() pola plugins/tools/tomp3.js.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const { ffmpeg } = require('../../lib/converter')

let handler = async (m, { conn, args, command, usedPrefix }) => {
  const x = Number(String((args || [])[0] || (command === 'slowmo' ? '0.5' : '')).replace(',', '.'))
  if (!(x >= 0.5 && x <= 3)) return m.reply(`Reply video dengan caption ${usedPrefix}kecepatan 2  (0.5 = lambat, 2 = cepat, maks 3)\nAtau: ${usedPrefix}slowmo (reply video, 0.5x)`)
  const q = m.quoted ? m.quoted : m
  const mime = (m.quoted ? m.quoted : m.msg || {}).mimetype || ''
  if (!/video/.test(mime)) return m.reply('Kirim atau reply sebuah video.')
  let media
  try {
    media = await q.download()
  } catch (e) {
    return m.reply('Gagal mengunduh video.')
  }
  if (!media || media.length > 30 * 1024 * 1024) return m.reply('Video terlalu besar (maks 30 MB).')
  try {
    // audio: atempo hanya mendukung 0.5-2 per filter, jadi dirangkai bila perlu
    const atempo = x > 2 ? `atempo=2,atempo=${(x / 2).toFixed(3)}` : `atempo=${x}`
    let out
    try {
      out = await ffmpeg(media, ['-filter_complex', `[0:v]setpts=${(1 / x).toFixed(4)}*PTS[v];[0:a]${atempo}[a]`, '-map', '[v]', '-map', '[a]', '-pix_fmt', 'yuv420p'], 'mp4', 'mp4')
    } catch {
      out = await ffmpeg(media, ['-vf', `setpts=${(1 / x).toFixed(4)}*PTS`, '-an', '-pix_fmt', 'yuv420p'], 'mp4', 'mp4')
    }
    await conn.sendMessage(m.chat, { video: out, mimetype: 'video/mp4', caption: `Kecepatan ${x}x` }, { quoted: m })
  } catch (e) {
    m.reply(`Gagal mengubah kecepatan video: ${e.message || e}`)
  }
}
handler.help = ['kecepatan <0.5-3> (reply video)', 'slowmo (reply video)']
handler.tags = ['tools']
handler.command = /^(kecepatan|slowmo|kc)$/i

module.exports = handler
