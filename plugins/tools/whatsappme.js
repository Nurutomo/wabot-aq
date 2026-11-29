// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/whatsappme.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. DIPANGKAS: kirim interactive message (generateWAMessageFromContent /
// proto + tombol cta_copy/cta_url + forwardedNewsletterMessageInfo) — target tidak memakai pola itu; diganti balasan
// teks biasa berisi link wa.me. Logika pilih nomor (mention / angka argumen / nomor sendiri, 0 -> 62) dipertahankan.
// Command dipertahankan: wame, whatsappme, pesanme, messageme, chatme, wme.
let handler = async (m, { text, usedPrefix, args }) => {
  const prefix = usedPrefix || '.'
  const help = `✨ *WhatsApp Link Generator* ✨\n\n*Format:*\n› \`${prefix}wame 621234567890 pesan\`\n› \`${prefix}wame pesan\` _(nomor kamu sendiri)_\n› \`${prefix}wame @tag pesan\`\n\n*Contoh:*\n› \`${prefix}wame 621234567890 halo\`\n› \`${prefix}wame Yuk gabung!\``
  if (!args || args.length === 0) return m.reply(help)
  const senderNumber = String(m.sender || '').replace(/@s\.whatsapp\.net$/, '')
  const mentioned = m.mentionedJid || (m.msg && m.msg.contextInfo && m.msg.contextInfo.mentionedJid) || []
  let targetNumber = null
  let messageText = ''
  if (mentioned.length > 0) {
    targetNumber = String(mentioned[0]).replace(/@s\.whatsapp\.net$/, '')
    messageText = args.filter((a) => !a.startsWith('@')).join(' ').trim()
  } else if (/^\+?\d{7,15}$/.test(args[0])) {
    targetNumber = args[0].replace(/^\+/, '')
    messageText = args.slice(1).join(' ').trim()
  } else {
    targetNumber = senderNumber
    messageText = args.join(' ').trim()
  }
  targetNumber = targetNumber.replace(/^\+/, '')
  if (targetNumber.startsWith('0')) targetNumber = '62' + targetNumber.slice(1)
  if (!/^\d{7,15}$/.test(targetNumber)) return m.reply(`Nomornya nggak valid.\n\n${help}`)
  if (!messageText) return m.reply(`Pesanmu mana? Jangan dikosongkan.\n\n${help}`)
  const waLink = `https://wa.me/${targetNumber}?text=${encodeURIComponent(messageText)}`
  await m.reply(
    `✨ *WhatsApp Link* ✨\n\n` +
    `📱 Nomor: \`+${targetNumber}\`\n` +
    `💬 Pesan: \`${messageText}\`\n` +
    `🔗 Link: ${waLink}\n\n` +
    `_Klik linknya dan langsung chat deh~_`
  )
}
handler.help = ['wame <nomor> <pesan>']
handler.tags = ['tools']
handler.command = /^(wame|whatsappme|pesanme|messageme|chatme|wme|wha|psn|mes)$/i

module.exports = handler
