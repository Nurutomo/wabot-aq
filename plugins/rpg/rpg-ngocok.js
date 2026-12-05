// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/rpg/rpg-ngocok.js -> plugins/rpg/rpg-ngocok.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/lumen/plugins/rpg/rpg-ngocok.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
let toM = a => '@' + a.split('@')[0]

let handler = async (m,{conn,participants,groupMetadata}) => {

let user = global.db.data.users[m.sender]
  // PATCH Stage 10 Batch C: user target tak punya field lumen ini; tanpa
  // init, `user.stamina -= 20` / `user.diamond += n` menghasilkan NaN.
  for (const [k, v] of [['stamina', 100], ['diamond', 0], ['iron', 0], ['gold', 0], ['emerald', 0], ['rock', 0], ['coal', 0], ['exp', 0], ['lastngocok', 0]]) if (typeof user[k] !== 'number') user[k] = v
let now = Date.now()

let cooldown = 10800000
let timers = cooldown - (now - user.lastngocok)

if(user.stamina < 20)
return m.reply('Stamina tidak cukup\nGunakan *.warteg* atau *.makan*')

if(now - user.lastngocok < cooldown)
return m.reply(`Kamu masih kelelahan\nTunggu ${clockString(timers)} lagi`)

let pengocok = await conn.getName(m.sender)

let ps = (groupMetadata && Array.isArray(groupMetadata.participants)) ? groupMetadata.participants.map(v => v.id) : []
if (!ps.length) return m.reply('Perintah ini hanya bisa dipakai di dalam grup.')
let target = ps[Math.floor(Math.random()*ps.length)]

let diamond = Math.floor(Math.random()*5)
let iron = Math.floor(Math.random()*10)
let gold = Math.floor(Math.random()*7)
let emerald = Math.floor(Math.random()*4)
let rock = Math.floor(Math.random()*200)
let coal = Math.floor(Math.random()*20)
let exp = Math.floor(Math.random()*100)

let jln = `
⬛⬛⬛⬛⬛⬛⬛⬛🚶⬛
⬛⬜⬜⬜⬛⬜⬜⬜⬛⬛
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
🏘️🏘️🏘️🏘️🌳🌳🏘️🌳🌳🌳

✔️ ${pengocok} mencari target...
`

let jln2 = `
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
⬛⬜⬜⬜⬛⬜⬜⬜⬛🚶
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
🏘️🏘️🏘️🏘️🌳🌳🏘️🌳🌳🌳

➕ ${pengocok} menemukan target...
`

let jln3 = `
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
⬛⬜⬜⬛⬛⬜⬜⬜⬛⬛
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
🏘️🏘️🏘️🏘️🌳🌳🏘️🌳🌳🚶

➕ ${pengocok} mulai bekerja...
`

let jln4 = `
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
⬛⬜⬜⬛⬛⬜⬜⬜⬛⬛
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
🏘️🏘️🏘️🏘️🌳🌳🏘️🚶

➕ ${pengocok} menerima hasil...
`

let hasil = `
🌸 *wabot-aq NGOCOK* ❀

💎 Diamond : ${diamond}
⛓ Iron : ${iron}
🪙 Gold : ${gold}
💚 Emerald : ${emerald}
🪨 Rock : ${rock}
🕳 Coal : ${coal}
✨ Exp : ${exp}

Stamina -20

Target : ${toM(target)}
`

setTimeout(()=>conn.reply(m.chat,hasil,m,{mentions:[target]}),27000)
setTimeout(()=>conn.reply(m.chat,jln4,m),23000)
setTimeout(()=>conn.reply(m.chat,jln3,m),18000)
setTimeout(()=>conn.reply(m.chat,jln2,m),13000)
setTimeout(()=>conn.reply(m.chat,jln,m),8000)
setTimeout(()=>conn.reply(m.chat,`🔍 ${pengocok} mencari area...`,m),0)

user.diamond += diamond
user.iron += iron
user.gold += gold
user.emerald += emerald
user.rock += rock
user.coal += coal
user.exp += exp
user.stamina -= 20

user.lastngocok = now

}

handler.help = ['ngocok']
handler.tags = ['rpg']
handler.command = /^(ngocok|mengocok|mngc)$/i
handler.group = true


function clockString(ms){
let h = Math.floor(ms/3600000)
let m = Math.floor(ms/60000)%60
let s = Math.floor(ms/1000)%60
return [h,m,s].map(v=>v.toString().padStart(2,0)).join(':')
}

module.exports = handler;
