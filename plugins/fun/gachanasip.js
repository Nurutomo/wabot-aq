// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/fun/gachanasip.js -> plugins/fun/gachanasip.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
const pluginConfig = {
    name: "gachanasip",
    alias: ["gchn"],
    category: "fun",
    description: "Random nasip / hoki / keberuntungan buat user",
    usage: ".gachanasip",
    isEnabled: true
}

// List nasip / hoki / sial lucu
const nasipList = [
"Hari ini hoki banget, rezeki nyangkut di jalan 😎",
"Sedikit sial, hati-hati dengan benda tajam 🗡️",
"Nasip biasa aja, tapi senyummu manis ❤️",
"Rejeki datang tak terduga, siap-siap senyum 😏",
"Hari ini banyak godaan, tapi kamu kuat 💪",
"Nasip baik, kemungkinan dapat hadiah kecil 🎁",
"Sedikit sial, jangan lupa bawa payung ☂️",
"Nasip gokil! Orang jatuh cinta sama kamu hari ini 🥰",
"Peruntungan naik, tapi jangan sombong ya 😉",
"Nasip netral, santai aja dan nikmati hari 😎"
]

async function handler(m){
    const name = m.pushName || "Darling"
    const nasip = nasipList[Math.floor(Math.random()*nasipList.length)]

    const responses = [
`╭─〔 💖 WABOT-AQ GACHA NASIP 💖 〕─╮
│ Darling, nih nasipmu hari ini 😋
│
│ 👤 Player : *${name}*
│ 🍀 Nasip : *${nasip}*
│
│ Ara ara~ semoga harimu menyenangkan ❤️
╰────────────`,

`╔═══『 💞 NASIP GACHA 』═══╗
┃ Darling, yuk cek nasipmu!
┃
┃ 👤 Player : *${name}*
┃ 🌟 Nasip : *${nasip}*
┃
┃ Ara ara~ semoga hoki terus 😏
╚════════════════════╝`,

`┏━━━〔 💫 NASIPMU 〕━━━┓
┃
┃ 👤 Player : *${name}*
┃ 🎲 Nasip : *${nasip}*
┃
┃ Ara ara~ semoga rezeki & hoki selalu menyertaimu 🗿
┗━━━━━━━━━━━━━━━━━━┛`
    ]

    const reply = responses[Math.floor(Math.random()*responses.length)]
    await m.reply(reply)
}

module.exports = wrapRichbot(pluginConfig, handler);
