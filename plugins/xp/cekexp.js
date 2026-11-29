// [Stage 14 Batch A 2026-11-29] Tulis ulang (CJS) dari richbot
// plugins/user/exp.js. Perbedaan dari sumber: TIDAK memakai database dan
// lib level richbot; membaca exp/level dari global.db.data.users target dan
// level dari lib/levelling.js target.
// Perintah: .cekexp / .myexp / .exp / .xp
let levelling = require('../../lib/levelling')
function formatNumber(num) {
  if (num >= 1000000000) return (num / 1000000000).toFixed(1) + 'B'
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M'
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K'
  return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}
let handler = async (m, { usedPrefix }) => {
  let target = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender) || m.sender
  let user = global.db.data.users[target]
  if (!user) return m.reply('❌ Data user tidak ditemukan.')
  let exp = Number(user.exp) || 0
  let level = Number(user.level) || 0
  // Sinkronkan tampilan level dengan EXP bila tertinggal (findLevel murni).
  try {
    let lv = levelling.findLevel(exp, global.multiplier)
    if (lv > level) level = lv
  } catch {}
  let name = user.name || (target === m.sender ? (m.pushName || 'Kamu') : target.split('@')[0])
  let text = `*〔 ⭐ EXP INFO 〕*\n\n`
  text += `*〔 👤 User 〕* ${name}\n`
  text += `*〔 ⭐ Exp 〕* ${formatNumber(exp)}\n`
  text += `*〔 🏆 Level 〕* ${level}\n`
  text += `\n_Lihat progres lengkap: ${usedPrefix}ceklevel_`
  await m.reply(text, m.chat, { mentions: [target] })
}
handler.help = ['cekexp [@user]']
handler.tags = ['xp']
handler.command = /^(cekexp|myexp)$/i  // [Stage 14 coord] exp/xp dipangkas — milik rpg/inv.js lokal
module.exports = handler
