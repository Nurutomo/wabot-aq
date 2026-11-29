// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/owner/openvoown.js (ISC)
// untuk wabot-aq — 2026-11-29 (Stage 5 Batch B).
// Adaptasi: kontrak xorizn ({config, handler}, m.reply/m.react, sock.sendMedia,
//  downloadContentFromMessage, config.owner.number) -> handler wabot-aq.
//  Perbedaan penting vs sumber:
//  - Target TIDAK punya conn.loadMessage / sock.sendMedia, dan readviewonce.js
//    target sendiri memanggil conn.loadMessage yang TIDAK ADA di LegacyClient
//    (akan TypeError). Jadi media diunduh via m.quoted.download() (pola target,
//    conn.downloadMedia) lalu dikirim ke PM owner via conn.sendFile.
//  - Deteksi view-once lewat flag inner m.quoted.msg.viewOnce (V2); bila tidak
//    ada flag itu, pesan ditolak sebagai "bukan pesan 1x lihat".
//  - Owner = global.owner[0] (config.js target, 6287761341189); tidak ada
//    config.owner.number ala xorizn.
//  - m.react TIDAK ada di target -> konfirmasi via m.reply saja.
//  Command dipertahankan: openvoown, rvoown, voown. Owner-only (rowner).
'use strict'

let handler = async (m, { conn }) => {
  const quoted = m.quoted

  if (!quoted) {
    return m.reply(
      `👁️ *View Once Opener*\n\n` +
      `Reply pesan 1x lihat dulu, lalu ketik *.openvoown*\n\n` +
      `Media 1x lihat akan dikirim ke PM owner (bukan ke chat ini).`
    )
  }

  const msg = quoted.msg || {}
  const type = (quoted.mtype || '').replace('Message', '')
  const mediaType = type.includes('image') ? 'image'
    : type.includes('video') ? 'video'
    : type.includes('audio') ? 'audio' : null

  if (!msg.viewOnce || !mediaType) {
    return m.reply(
      `👁️ *Ini bukan pesan 1x lihat!*\n\n` +
      `Perintah ini hanya membuka pesan dengan ikon 1x lihat (👁️)\n` +
      `bertipe gambar, video, atau audio.`
    )
  }

  try {
    const buffer = await quoted.download()
    if (!buffer || buffer.length < 100) {
      return m.reply(`💔 *Gagal...*\n\n> Medianya sudah kadaluarsa atau tidak bisa diunduh.`)
    }

    const ownerNumber = (global.owner && global.owner[0]) || ''
    if (!ownerNumber) return m.reply('❌ Nomor owner tidak dikonfigurasi (global.owner kosong).')
    const ownerJid = ownerNumber.replace(/[^0-9]/g, '') + '@s.whatsapp.net'

    const senderJid = m.sender || m.chat
    const senderNumber = String(senderJid).split('@')[0]
    const isGroup = m.chat.endsWith('@g.us')
    const mediaLabel = mediaType === 'image' ? '🖼️ Foto' : mediaType === 'video' ? '🎥 Video' : '🎵 Audio'
    const now = new Date().toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    })

    const caption =
      `👁️ *Laporan View Once*\n\n` +
      `👤 *Pengirim:* @${senderNumber}\n` +
      `💬 *Tipe Chat:* ${isGroup ? 'Grup' : 'Private Chat'}\n` +
      `🆔 *Chat ID:* ${m.chat}\n` +
      `📁 *Tipe Media:* ${mediaLabel}\n` +
      `📝 *Caption:* ${msg.caption ? msg.caption : '_Tidak ada caption_'}\n` +
      `📦 *Ukuran:* ${(buffer.length / 1024).toFixed(1)} KB\n` +
      `🕐 *Waktu:* ${now}`

    if (mediaType === 'image') {
      await conn.sendFile(ownerJid, buffer, 'viewonce.jpg', caption, null, { mentions: [senderJid] })
    } else if (mediaType === 'video') {
      await conn.sendFile(ownerJid, buffer, 'viewonce.mp4', caption, null, { mentions: [senderJid] })
    } else {
      // Audio: kirim sebagai voice note + caption terpisah (sendFile audio ptt).
      await conn.sendFile(ownerJid, buffer, 'viewonce.ogg', '', null, { type: 'audio', mimetype: 'audio/ogg; codecs=opus', ptt: true })
      await conn.reply(ownerJid, caption, null, { mentions: [senderJid] })
    }

    return m.reply(`✨ *Berhasil!*\n\n> Pesan 1x lihat sudah dikirim ke PM owner.`)
  } catch (error) {
    console.error('[OPENVOOWN ERROR]', error)
    return m.reply(`😭 *Gagal...*\n\n> ${error.message}`)
  }
}

handler.help = ['openvoown (reply pesan 1x lihat)', 'rvoown', 'voown']
handler.tags = ['owner']
handler.command = /^(openvoown|rvoown|voown|pnv)$/i
handler.rowner = true

module.exports = handler
