// [Migrasi RTXZY-MD 2026-11-30] GABUNG: plugins-foreign/RTXZY-MD/plugins/tools-cekresolusi.js
// (cekreso/cekresolution/ckrs/ceo) digabung ke file ini — fungsinya SAMA PERSIS
// dengan .cekpixel: menampilkan resolusi gambar yang di-reply/dikirim.
// Dipertahankan dari cekresolusi: perintah cekreso/cekresolution/ckrs/ceo +
// link upload gambar (telegra.ph via lib/uploadImage.js, best-effort).
// Dari cekpixel lokal dipertahankan: metadata sharp (lebar, tinggi, total pixel,
// aspect ratio, format, ukuran file, color space) + tolak non-gambar.
// File duplikat foreign dihapus setelah backup; file ini yang dimuat.
// plugins/tools/cekpixel.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: richbot plugins/tools/cekpixel.js
// Lisensi sumber: ISC (richbot) — disalin dengan atribusi, hormati lisensi.
// Perintah: cekpixel, pixel
// Adaptasi: import ElysiaRuntime (bridge richbot, tidak ada di target) dihapus;
// sharp di-require biasa; handler (m, {reply}) -> handler CJS target (m.reply).
'use strict'

const sharp = require('sharp')
const uploadImage = require('../../lib/uploadImage.js')
const formatBytes = (bytes, decimals = 2) => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

const handler = async (m, { usedPrefix, command }) => {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/image/.test(mime)) return m.reply('Kirim atau reply gambar dengan caption *' + (usedPrefix || '.') + (command || 'cekpixel') + '*')
  try {
    let media = null
    if (typeof q.download === 'function') media = await q.download().catch(() => null)
    if (!media && q !== m && typeof m.download === 'function') media = await m.download().catch(() => null)
    if (!media || !Buffer.isBuffer(media)) return m.reply('Gagal mendownload media gambar.')
    const metadata = await sharp(media).metadata()
    const width = metadata.width || 0
    const height = metadata.height || 0
    const totalPixels = (width * height).toLocaleString('id-ID')
    const aspect = width && height ? (width / height).toFixed(2) : '-'
    const format = (metadata.format || 'unknown').toUpperCase()
    const size = media.length ? formatBytes(media.length) : '-'
    const space = metadata.space || 'sRGB'
    const channels = metadata.channels || 3
    // [cekresolusi] Link upload gambar (best-effort; gagal upload tidak menggagalkan hasil).
    let link = '-'
    try {
      link = await uploadImage(media) || '-'
    } catch (e) {
      console.error('[cekpixel upload link failed]:', e?.message)
    }
    return m.reply('🖼️ *IMAGE PIXEL IDENTIFIER*\n\n' +
      '• 📐 *Lebar (Width):* ' + width + ' px\n' +
      '• 📏 *Tinggi (Height):* ' + height + ' px\n' +
      '• 🔍 *Total Pixel:* ' + totalPixels + ' Pixels\n' +
      '• 🖼️ *Aspect Ratio:* ' + aspect + ' (' + width + ':' + height + ')\n' +
      '• 📦 *Format Gambar:* ' + format + '\n' +
      '• 💾 *Ukuran File:* ' + size + '\n' +
      '• 🎨 *Color Space:* ' + space + ' (' + channels + ' Channels)\n' +
      '• 🔗 *Link Upload:* ' + link + '\n\n' +
      '_Identifikasi resolusi gambar berhasil!_')
  } catch (err) {
    console.error('[cekpixel error]:', err)
    return m.reply('Gagal membaca metadata pixel gambar: ' + (err.message || err))
  }
}
handler.help = ['cekpixel (reply gambar)', 'cekreso <foto>']
handler.tags = ['tools']
handler.command = ['cekpixel', 'pixel', 'ckpx', 'cekreso', 'cekresolution', 'ckrs', 'ceo']
handler.limit = true
module.exports = handler
