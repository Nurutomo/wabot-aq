// Adaptasi dari xorizn-bot src/plugins/fun/roast.js (ISC) — Stage 3 Batch B, 2026-11-29.
// Perubahan: kontrak xorizn -> handler wabot-aq; targetOf/userOf dari lib/fx diganti
// m.mentionedJid / m.quoted.sender / m.sender (pola plugins/random/hug.js).
// Daftar roast verbatim (12 baris, hiburan ringan tanpa kata kasar).
const R = [
  'wifi di rumah kamu aja lebih stabil daripada keputusan hidupmu 📶',
  'kamu itu kayak update Windows: dateng pas lagi gak dibutuhin 🪟',
  'rencana kamu banyak, eksekusinya kayak sinyal di lift 📉',
  'katanya mau rajin, tapi kasur selalu menang 🛏️',
  'chat kamu centang dua biru tapi gak dibalas, tega banget 😭',
  'baterai kamu 1% tapi masih sempet main HP, mental baja 🔋',
  'janji "bentar lagi" kamu itu setara satu semester ⏳',
  'otak kamu kayak tab Chrome: kebanyakan kebuka, semuanya lemot 🧠',
  'kamu tuh tipe orang yang cek kulkas tiap 5 menit berharap ada isi baru 🧊',
  'alarm kamu bunyi 7 kali, kamu cuma bangun di yang ke-8 ⏰',
  'semangat kamu naik pas gajian, turun pas tanggal 20 📆',
  'kamu bilang diet, tapi gorengan selalu jadi pengecualian 🍤'
]

let handler = async (m, { conn }) => {
  const target = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender) || m.sender
  await conn.sendMessage(m.chat, { text: `🔥 *ROASTING TIME*\n\n@${target.split('@')[0]}, ${pickRandom(R)}\n\n_Cuma bercanda ya, jangan baper 😆_`, mentions: [target] }, { quoted: m })
}
handler.help = ['roast [@user]', 'ejek [@user]']
handler.tags = ['fun']
handler.command = /^(roast|ejek)$/i

module.exports = handler

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}
