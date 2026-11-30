'use strict'
/**
 * Kick member grup (reply / tag).
 * Diadaptasi dari RTXZY-MD (MIT) plugins/group-kick.js
 * — Stage 9 Batch C (G063), 2026-11-29.
 *
 * Perubahan dari sumber:
 * - Command `kick` dan `-` DIBUANG dari regex sumber `/^(kic?k|remove|tendang|\-)$/i`:
 *   `kick` sudah dipakai plugins/group/kick.js dan `-` sudah dipakai
 *   plugins/game/idolku.js; memasang regex sumber apa adanya akan membuat
 *   `.kick` dieksekusi DUA kali (plugin ini + kick.js). Yang dipasang:
 *   `kik` / `remove` / `tendang`.
 * - `conn.groupParticipantsUpdate` diganti sock mentah `(conn.sock || conn)`
 *   (LegacyClient tidak punya method itu; pola plugins/group/kickall.js).
 * - `global.dfail('admin', ...)` diganti gate dispatcher (`handler.admin` +
 *   `handler.botAdmin`); `m.isZapo` (RTXZY) dibuang.
 * - `m.reply` bentuk target.
 * Gate: admin grup + bot admin (dipaksakan dispatcher). Destruktif: kick
 * member dari grup. Guard: tidak bisa kick pembuat grup (heuristik
 * `chat.split('-')[0]`) dan tidak bisa kick bot sendiri.
 */
let handler = async (m, { conn }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.groupParticipantsUpdate !== 'function') throw 'Socket WhatsApp belum siap.'
  const botJid = (conn.user && conn.user.jid) || (sock.user && sock.user.id) || ''
  let ownerGroup = m.chat.split`-`[0] + '@s.whatsapp.net'
  if (m.quoted) {
    if (m.quoted.sender === ownerGroup || m.quoted.sender === botJid) return
    let usr = m.quoted.sender
    await sock.groupParticipantsUpdate(m.chat, [usr], 'remove')
    return
  }
  if (!m.mentionedJid[0]) throw 'Tag yang mau dikick'
  let users = m.mentionedJid.filter((u) => !(u == ownerGroup || u.includes(botJid)))
  for (let user of users) {
    if (user.endsWith('@s.whatsapp.net')) await sock.groupParticipantsUpdate(m.chat, [user], 'remove')
  }
}
handler.help = ['kik @user', 'remove @user', 'tendang @user']
handler.tags = ['group']
handler.command = /^(kik|remove|tendang|tend)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true
handler.cooldown = 5000

module.exports = handler
