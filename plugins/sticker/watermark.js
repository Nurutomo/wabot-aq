// Adaptasi dari ShiraoriBOT-V3 plugins/watermark.js untuk wabot-aq v2.7.0
// (Baileys 7) — Stage 8 Batch C (2026-11-29).
// Ubah watermark (packname | author) stiker yang di-reply.
// Perubahan:
// - Penulisan EXIF memakai helper target `lib/sticker-exif.js` (`addExif`,
//   membungkus node-webpmux; header + JSON sama dengan sumber) sehingga
//   tidak perlu file sementara di /tmp seperti sumber. Perbedaan: sumber
//   menulis `sticker-pack-id` berupa URL repo Shiraori; helper target
//   memakai id acak bila tidak diisi (perilaku normal stiker target).
// - `global.wait` tidak ada di target → pesan proses memakai teks literal.
// - Alias `wm` dari sumber DIBUANG: `wm` sudah dipakai plugins/sticker/wm.js
//   (command /^wm$/i). Command yang dipasang: `watermark` + `setwm`.
// - Flag premium sumber dipertahankan (`handler.premium = true`; gate peran
//   terpusat di handler.js). Target sudah punya `.wm` gratis dengan fungsi
//   sama; plugin ini adalah jalur premium-nya (tanpa re-encode, byte webp
//   asli dipertahankan).
// - Tanpa API, tanpa API key; `node-webpmux` sudah ada di package.json.
// Cek konflik 2026-11-29: `watermark` dan `setwm` BEBAS; `wm` dipakai
// plugins/sticker/wm.js (alias itu tidak dipasang).
const { addExif } = require('../../lib/sticker-exif')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  // Cek apakah reply ke stiker
  const quoted = m.quoted
  if (!quoted) throw `❌ Reply ke stiker dulu!\n\nContoh:\n*${usedPrefix}${command} NamaBot | NamaKamu*`

  const mime = (quoted.msg || quoted).mimetype || ''
  if (!mime.includes('webp')) throw `❌ Yang di-reply bukan stiker!\n\nReply ke stiker lalu ketik:\n*${usedPrefix}${command} NamaBot | NamaKamu*`

  if (!text) throw (
    `❌ Masukkan nama watermark!\n\n` +
    `Format: *${usedPrefix}${command} PackName | Author*\n\n` +
    `Contoh:\n` +
    `*${usedPrefix}${command} wabot-aq | Muhammad*\n` +
    `*${usedPrefix}${command} My Sticker | Nama Kamu*`
  )

  // Parse packname dan author
  let packname, author
  if (text.includes('|')) {
    const parts = text.split('|')
    packname = parts[0].trim()
    author = parts[1].trim()
  } else {
    packname = text.trim()
    author = m.pushName || 'wabot-aq'
  }

  if (!packname) throw '❌ PackName tidak boleh kosong!'

  await m.reply('_Sedang memproses..._')

  try {
    // Download stiker yang di-reply
    const stickerBuffer = await quoted.download()

    // Set watermark baru (tanpa re-encode, byte webp asli dipertahankan)
    const result = await addExif(stickerBuffer, packname, author || '')

    // Kirim stiker dengan watermark baru
    const sock = (conn && conn.sock) || conn
    await sock.sendMessage(m.chat, { sticker: result }, { quoted: m })
  } catch (e) {
    console.log('[WATERMARK] error:', e.message)
    throw '❌ Gagal mengubah watermark: ' + e.message
  }
}

handler.help = ['watermark <packname> | <author>']
handler.tags = ['sticker']
handler.command = /^(watermark|setwm|wat)$/i
handler.premium = true

module.exports = handler
