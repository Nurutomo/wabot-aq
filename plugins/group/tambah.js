'use strict'
/**
 * Tambah member ke grup (reply pesan / nomor), dengan fallback invite.
 * Diadaptasi dari xorizn-bot (ISC) src/plugins/extra/group/add.js
 * — Stage 9 Batch C (G103), 2026-11-29.
 *
 * Perubahan dari sumber:
 * - Command `add` dan `+` DIBUANG (sudah dipakai plugins/group/add.js);
 *   yang dipasang hanya alias `tambah`.
 * - `conn.groupParticipantsUpdate` / `conn.groupInviteCode` /
 *   `conn.sendMessage` diganti sock mentah `(conn.sock || conn)`
 *   (LegacyClient tidak punya method-method itu; pola plugins/group/kickall.js).
 * - `m.reply(teks, {mentions})` diganti `sock.sendMessage` mentah (bentuk
 *   `m.reply` target: argumen ke-2 adalah chatId, bukan opsi).
 * Gate: admin grup + bot admin (dipaksakan dispatcher).
 * CATATAN: perintah `.add` bawaan target (plugins/group/add.js) memakai
 * `conn.isOnWhatsApp` / `conn.groupAdd` / `conn.sendGroupV4Invite` /
 * `conn.parseMention` yang TIDAK ADA di LegacyClient/Baileys 7 — temuan
 * untuk koordinator, tidak diperbaiki di batch ini.
 */
let handler = async (m, { conn, text }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.groupParticipantsUpdate !== 'function') throw 'Socket WhatsApp belum siap.'
  let target = m.quoted
    ? m.quoted.sender
    : text
      ? text.replace(/[^0-9]/g, '') + '@s.whatsapp.net'
      : null

  if (!target || !target.includes('@s.whatsapp.net') || target.length < 15) {
    return m.reply('Masukkan nomor yang valid atau reply pesan orang yang ingin ditambahkan!')
  }

  try {
    let res = await sock.groupParticipantsUpdate(m.chat, [target], 'add')
    let status = res && res[0] && res[0].status

    if (status === '200') {
      await sock.sendMessage(m.chat, {
        text: `Berhasil menambahkan @${target.split('@')[0]} ke dalam grup.`,
        mentions: [target],
      }, { quoted: m })
    } else if (status === '403' || status === '408' || status === '409') {
      let code = await sock.groupInviteCode(m.chat)
      let inviteLink = `https://chat.whatsapp.com/${code}`
      await m.reply('Tidak dapat menambahkan langsung karena privasi target. Mengirimkan link undangan grup ke nomor tersebut...')
      await sock.sendMessage(target, {
        text: `Halo! Kamu diundang untuk bergabung ke grup via link undangan berikut:\n${inviteLink}`,
      })
    } else {
      await m.reply(`Status penambahan: ${status || 'Diproses'}`)
    }
  } catch (err) {
    await m.reply(`Gagal menambahkan nomor: ${(err && err.message) || err}`)
  }
}
handler.help = ['tambah <nomor>']
handler.tags = ['group']
handler.command = /^tambah$/i
handler.group = true
handler.admin = true
handler.botAdmin = true
handler.cooldown = 5000

module.exports = handler
