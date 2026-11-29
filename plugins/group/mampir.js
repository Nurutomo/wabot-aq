// Diadaptasi untuk wabot-aq dari xorizn-bot (src/engine/aurora/plugins/group/mampir.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: ditulis ulang ke kontrak target; guard admin/botAdmin memakai properti
// handler target (handler.group/admin/botAdmin); mention semua member lewat
// m.reply + contextInfo.mentionedJid (pola tagall.js); import lidHelper sumber
// yang tidak terpakai dibuang; penyebutan merek sumber dihapus.
const messages = [
  `🌸 Hehe~ Senpai & teman-teman! Yuk mampir lihat VT baru ini 😘\n{link}\n💌 dari admin {admin}`,
  `🎀 Oho~ semua! Ada VT fresh nih, jangan sampai ketinggalan 💖\n{link}\n💌 dari admin {admin}`,
  `💫 Hai semuanya~ Ada ajakan mampir VT baru nih 🌟\n{link}\n💌 dari admin {admin}`,
  `🌟 UwU~ VT baru sudah siap! Yuk mampir dan senyum bareng 😝\n{link}\n💌 dari admin {admin}`,
  `💖 Halo halo~ Jangan sampai kelewatan VT seru ini! Hehe 🌸\n{link}\n💌 dari admin {admin}`,
  `✨ Wahai senpai & teman-teman! VT baru sudah tayang, mampir yuk 💕\n{link}\n💌 dari admin {admin}`,
  `🌈 Hehe~ Ada VT baru yang lucu banget nih, jangan sampai kelewatan! 😘\n{link}\n💌 dari admin {admin}`,
  `🎀 Omo~ VT fresh dari admin, siap-siap gemes ya! 🌸\n{link}\n💌 dari admin {admin}`,
  `💫 Yuk semua~ Ada ajakan mampir VT baru! 🌟\n{link}\n💌 dari admin {admin}`,
  `🌟 UwU~ Jangan sampai kelewatan VT baru yang imut ini 💖\n{link}\n💌 dari admin {admin}`,
  `💖 Hai semuanya~ Ada kejutan VT baru nih! Senyum dulu deh 😝\n{link}\n💌 dari admin {admin}`,
  `🌸 Hehe~ Senpai, VT baru sudah hadir! Yuk mampir 💕\n{link}\n💌 dari admin {admin}`,
  `🎀 Oho~ VT baru siap membuat hari kalian lebih ceria! 😘\n{link}\n💌 dari admin {admin}`,
  `💫 Halo semua~ Jangan sampai VT ini terlewat ya 🌟\n{link}\n💌 dari admin {admin}`,
  `🌟 UwU~ Yuk mampir VT baru 💖\n{link}\n💌 dari admin {admin}`,
  `💖 Hai senpai & teman-teman~ Ada VT lucu baru nih! Hehe 🌸\n{link}\n💌 dari admin {admin}`,
  `✨ Yuk mampir! VT baru siap bikin senyum kalian lebar 😝\n{link}\n💌 dari admin {admin}`,
  `🌈 Oho~ Jangan lupa mampir lihat VT terbaru! Hehe 💕\n{link}\n💌 dari admin {admin}`,
  `🎀 Hehe~ VT fresh dari admin sudah online! Yuk cek bareng 🌟\n{link}\n💌 dari admin {admin}`,
  `💫 Halo semua! Ada ajakan mampir VT baru yang gemesin 😘\n{link}\n💌 dari admin {admin}`,
  `🌟 UwU~ Senpai jangan sampai ketinggalan VT lucu ini 💖\n{link}\n💌 dari admin {admin}`,
  `💖 Hehe~ Yuk mampir, ada VT baru yang super imut nih! 🌸\n{link}\n💌 dari admin {admin}`,
  `✨ Hai semua~ Jangan lewatkan VT baru yang seru banget 😝\n{link}\n💌 dari admin {admin}`
]

let handler = async (m, { conn, args, usedPrefix }) => {
  let link = args[0]
  if (!link || !link.includes('vt.tiktok.com')) {
    return m.reply(`💡 Gunakan link VT TikTok yang valid ya~\n✨ Contoh: ${usedPrefix}mampir https://vt.tiktok.com/ZSHPuRJLD/`)
  }
  let meta = await conn.groupMetadata(m.chat)
  let mentions = (meta.participants || []).map(u => u.jid || u.id).filter(Boolean)
  let adminTag = `@${m.sender.split('@')[0].split(':')[0]}`
  let randMsg = messages[Math.floor(Math.random() * messages.length)]
    .split('{link}').join(link)
    .split('{admin}').join(adminTag)
  if (!mentions.includes(m.sender)) mentions.push(m.sender)
  return m.reply(randMsg, m.chat, { contextInfo: { mentionedJid: mentions } })
}
handler.help = ['mampir <link VT TikTok>']
handler.tags = ['group']
handler.command = /^(mampir|dateng|sayhi)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true

module.exports = handler
