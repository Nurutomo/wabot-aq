// Diadaptasi untuk wabot-aq dari xorizn-bot (src/plugins/tools/getpp.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: ditulis ulang ke kontrak target (handler + module.exports); target
// diambil dari mention / reply / pengirim; foto diambil lewat conn.profilePictureUrl
// (lib/wa/legacy.js) dan dikirim lewat conn.sendFile.
let handler = async (m, { conn }) => {
  let target = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender) || m.sender
  try {
    let url = await conn.profilePictureUrl(target, 'image')
    await conn.sendFile(m.chat, url, 'pp.jpg', 'Foto profil', m)
  } catch (e) {
    throw 'Foto profil tidak ada atau disembunyikan.'
  }
}
handler.help = ['getpp [@user]', 'pp [@user]', 'fotoprofil [@user]']
handler.tags = ['tools']
handler.command = /^(getpp|pp|fotoprofil|fo)$/i

module.exports = handler
