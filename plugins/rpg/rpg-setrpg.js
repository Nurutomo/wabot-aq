// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/rpg/rpg-setrpg.js -> plugins/rpg/rpg-setrpg.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/lumen/plugins/rpg/rpg-setrpg.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
let handler = async (m,{conn,args})=>{

let user = global.db.data.users[m.sender]

let type = (args[0]||'').toLowerCase()

if(type !== 'lumen')
return conn.reply(m.chat,'Gunakan:\n.setrpg lumen',m)

if(user.lumen)
return conn.reply(m.chat,'Kamu sudah menjadi Adventurer wabot-aq',m)

user.lumen = true

conn.reply(m.chat,`
🌸 *wabot-aq RPG* ❀

Selamat datang Adventurer!

Sekarang kamu bisa berburu monster dengan:
.huntanya
`,m)

}

handler.help = ['setrpg']
handler.tags = ['rpg']
handler.command = /^(setrpg)$/i
handler.group = true

module.exports = handler;
