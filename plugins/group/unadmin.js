'use strict'
/**
 * Turunkan admin menjadi member biasa (tag / reply / nomor).
 * Diadaptasi dari xorizn-bot (ISC) src/plugins/extra/group/demote.js
 * — Stage 9 Batch C (G104), 2026-11-29.
 *
 * Perubahan dari sumber:
 * - Command `demote` DIBUANG (sudah dipakai plugins/group/demote.js);
 *   yang dipasang hanya alias `unadmin`.
 * - `conn.groupParticipantsUpdate` diganti sock mentah `(conn.sock || conn)`
 *   (LegacyClient tidak punya method itu; pola plugins/group/kickall.js).
 * - `m.reply(teks, {mentions})` diganti `sock.sendMessage` mentah (bentuk
 *   `m.reply` target: argumen ke-2 adalah chatId, bukan opsi).
 * Gate: admin grup + bot admin (dipaksakan dispatcher).
 * CATATAN: perintah `.demote` bawaan target (plugins/group/demote.js)
 * memakai `conn.groupDemoteAdmin` yang TIDAK ADA di LegacyClient/Baileys 7
 * — temuan untuk koordinator, tidak diperbaiki di batch ini.
 */
let handler = async (m, { conn, text }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.groupParticipantsUpdate !== 'function') throw 'Socket WhatsApp belum siap.'
  let target = m.mentionedJid && m.mentionedJid.length > 0
    ? m.mentionedJid[0]
    : m.quoted
      ? m.quoted.sender
      : text
        ? text.replace(/[^0-9]/g, '') + '@s.whatsapp.net'
        : null

  if (!target || !target.includes('@s.whatsapp.net')) {
    return m.reply('Tag, reply pesan, atau masukkan nomor admin yang ingin diturunkan!')
  }

  try {
    await sock.groupParticipantsUpdate(m.chat, [target], 'demote')
    await sock.sendMessage(m.chat, {
      text: `Berhasil menurunkan jabatan @${target.split('@')[0]} menjadi Member biasa.`,
      mentions: [target],
    }, { quoted: m })
  } catch (err) {
    await m.reply(`Gagal menurunkan jabatan: ${(err && err.message) || err}`)
  }
}
handler.help = ['unadmin @user']
handler.tags = ['group']
handler.command = /^unadmin$|^una$/i
handler.group = true
handler.admin = true
handler.botAdmin = true
handler.cooldown = 5000

module.exports = handler
