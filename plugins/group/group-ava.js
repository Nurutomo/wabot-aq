// Batch D Stage 9 (2026-11-29): adaptasi dari sumber; lihat implementation-stage9-batchD.md
const fetch = require('node-fetch');
let handler = async(m, { conn, command }) => {
  try {
  let who
  if (m.isGroup) who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted.sender
  else who = m.quoted.sender ? m.quoted.sender : m.sender
  // [Audit 2026-12-05] LegacyClient memakai getProfilePicture, bukan profilePictureUrl.
  let pp = await conn.getProfilePicture(who).catch((_) => "https://telegra.ph/file/24fa902ead26340f3df2c.png")
  let thumb = false
  try { thumb = await (await fetch(pp)).buffer() } catch {}
  conn.sendFile(m.chat, pp, "nih bang.png", 'Selesai....', m, thumb ? { jpegThumbnail: thumb } : {})
  } catch {
    let sender = m.sender
    let pp = await conn.getProfilePicture(sender).catch((_) => "https://telegra.ph/file/24fa902ead26340f3df2c.png")
    let thumb = false
    try { thumb = await (await fetch(pp)).buffer() } catch {}
    conn.sendFile(m.chat, pp, 'pp.png', 'Selesai....', m, thumb ? { jpegThumbnail: thumb } : {})
  }
}
handler.help = ['ava <@tag/reply>']
handler.tags = ['group']
handler.command = /^(avatar|ava)$/i
handler.group = true
handler.limit = true
module.exports = handler
