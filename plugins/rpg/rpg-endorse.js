// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/rpg/rpg-endorse.js -> plugins/rpg/rpg-endorse.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/lumen/plugins/rpg/rpg-endorse.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
let handler = async (m, { conn, command }) => {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'end': 'endorse', 'veri': 'verified' };
  command = _ALIASMAP[command] || command;

let user = global.db.data.users[m.sender]

if (command == 'endorse') {

let income = Math.floor(Math.random() * 500000) + 100000
let exp = Math.floor(Math.random() * 300) + 50

let brand = [
'Nike',
'Adidas',
'Samsung',
'Xiaomi',
'Tokopedia',
'Shopee',
'Gojek',
'Grab',
'Indomie',
'Teh Botol'
]

let chosen = brand[Math.floor(Math.random() * brand.length)]

user.money += income
user.exp += exp

conn.reply(m.chat, `❀ ENDORSEMENT DEAL ❀

📢 Kamu mendapat sponsor dari ${chosen}

💰 Bayaran : +${income}
✨ Exp : +${exp}

Brand sangat puas dengan promosi kamu!`, global.fstatus)
}

if (command == 'fyp') {

let followers = Math.floor(Math.random() * 2000) + 500
let money = Math.floor(Math.random() * 300000) + 100000
let exp = Math.floor(Math.random() * 200) + 50

user.money += money
user.exp += exp

conn.reply(m.chat, `❀ KONTEN MASUK FYP ❀

🔥 Konten kamu viral!

👥 Followers baru : +${followers}

💰 Money : +${money}
✨ Exp : +${exp}`, global.fstatus)
}

if (command == 'verified') {

if (user.money < 500000) {
return conn.reply(m.chat, `Untuk membeli centang biru kamu butuh 500000 money`, global.fstatus)
}

user.money -= 500000
user.verified = true

conn.reply(m.chat, `❀ VERIFIED ACCOUNT ❀

Akun kamu sekarang memiliki centang biru ✔️

Sekarang kamu terlihat lebih profesional!`, global.fstatus)
}

}

handler.help = ['endorse','fyp','verified']
handler.tags = ['rpg']
handler.command = /^(endorse|fyp|verified|end|veri)$/i
handler.limit = true

module.exports = handler;
