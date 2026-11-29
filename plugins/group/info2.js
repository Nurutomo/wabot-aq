// Adaptasi dari xorizn-bot (ISC) — src/plugins/group/pengumuman.js — 2026-11-28.
// Perubahan: command 'pengumuman' dan 'announce' TIDAK dibawa karena sudah
// dipakai plugins/group/pengumuman.js target (fitur yang sama: pengumuman
// + tag semua secara tersembunyi); file ini hanya membawa alias baru
// 'info2' supaya tidak menimpa file target. Nama file disesuaikan menjadi
// info2.js. Perilaku sama seperti sumber: kirim pengumuman + mention semua
// peserta grup (hidden tag). Format modul sumber -> kontrak target.
const numOf = (jid) => String(jid || '').split('@')[0].split(':')[0]

let handler = async (m, { conn, text, groupMetadata, usedPrefix }) => {
  if (!text) throw `Contoh: ${usedPrefix}info2 Besok kerja bakti jam 07.00 ya!`
  let meta = groupMetadata
  if (!meta) meta = await conn.groupMetadata(m.chat)
  const body = `📢 *PENGUMUMAN*\n\n${text}\n\n— _dari admin @${numOf(m.sender)}_`
  m.reply(body, m.chat, { mentions: [...(meta.participants || []).map((p) => p.jid || p.id), m.sender] })
}
handler.help = ['info2 <isi pengumuman>']
handler.tags = ['group']
handler.command = /^(info2)$/i
handler.group = true
handler.admin = true

module.exports = handler
