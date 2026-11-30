// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/channel/convert_idch.js
// Perubahan: shim engine core sumber (S.wrap) dibuang; logika di-port ke kontrak target
// (m, { conn, text, usedPrefix, command }); sock.newsletterMetadata dipakai seperti
// plugins/owner/updatechannel.js (Baileys 7). Ditempatkan di plugins/tools/ sesuai arahan batch.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { conn, text, usedPrefix, command }) => {
  let idch = ''

  if (text) {
    const match = text.match(/\d+@newsletter/)
    if (match) idch = match[0]
  } else if (m.quoted) {
    const q = m.quoted.text || m.quoted.caption || ''
    const match = q.match(/\d+@newsletter/)
    if (match) idch = match[0]
  }

  if (!idch || !idch.match(/^\d+@newsletter$/)) {
    return m.reply(`ex: ${usedPrefix + command} xxxx@newsletter\natau reply pesan yang mengandung newsletter id`)
  }

  try {
    const meta = await conn.newsletterMetadata('jid', idch)
    const invite = meta.thread_metadata.invite
    const name = meta.thread_metadata.name?.text || 'Unknown'
    const subs = meta.thread_metadata.subscribers_count || '0'
    const link = `https://whatsapp.com/channel/${invite}`

    m.reply(`*channel info*\n\n- name: ${name}\n- followers: ${subs}\n- ID: ${idch}\n- link: ${link}`)
  } catch (e) {
    m.reply(`*ERROR!*\n\n${e.message}`)
  }
}
handler.help = ['cvidch <id@newsletter>', 'cidch <id@newsletter>']
handler.tags = ['tools']
handler.command = /^(cvidch|cidch)$/i

module.exports = handler
