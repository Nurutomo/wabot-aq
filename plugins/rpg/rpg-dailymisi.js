// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 15 Batch D 2026-11-29] rpg-dailymisi — RTXZY-MD plugins/rpg-dailymisi.js (MIT).
// Adaptasi dari sumber:
// - EKONOMI: hadiah sumber 10.000–1.000.000 money + 100–1.000 exp + 10–20 limit/hari
//   jauh di atas skala harian target (plugins/game/dailyrpg.js: 5.000 money/1.000 exp)
//   -> diseragamkan: money 3.000–8.000, exp 500–1.500, limit 3–7. Cooldown 24 jam
//   (field 'kerjalima') dipertahankan.
// - 'throw' untuk user belum terdaftar / misi berjalan diganti 'm.reply' (deterministik;
//   dispatcher memang membalas throw, tapi reply langsung lebih jelas di log).
let handler = async (m, { conn }) => {
  let user = global.db && global.db.data && global.db.data.users
    ? global.db.data.users[m.sender]
    : null
  if (!user) return m.reply('Anda belum terdaftar di database')

  if (user.kerjalima && user.kerjalima > Date.now()) {
    let remainingTime = (user.kerjalima - Date.now()) / 1000
    let hours = Math.floor(remainingTime / 3600)
    remainingTime %= 3600
    let minutes = Math.floor(remainingTime / 60)
    let seconds = Math.floor(remainingTime % 60)
    let remainingTimeString = `${hours} jam ${minutes} menit ${seconds} detik`
    return m.reply(`Anda masih memiliki misi yang sedang berlangsung. Silakan coba lagi dalam *${remainingTimeString}.*`)
  }

  m.reply('Anda sedang mengerjakan misi..')
  await delay(2000)

  let randomMoney = Math.floor(Math.random() * (8000 - 3000 + 1) + 3000)
  let randomExp = Math.floor(Math.random() * (1500 - 500 + 1) + 500)
  let randomLimit = Math.floor(Math.random() * (7 - 3 + 1) + 3)

  user.money = (user.money || 0) + randomMoney
  user.exp = (user.exp || 0) + randomExp
  user.limit = (user.limit || 0) + randomLimit

  let replyMsg = `*Selamat Anda Telah Mengerjakan Misi Hari Ini*

◦ *Money:* ${randomMoney}
◦ *Exp:* ${randomExp}
◦ *Limit:* ${randomLimit}`

  global.db.data.users[m.sender] = user
  m.reply(replyMsg)

  user.kerjalima = Date.now() + 86400000
  global.db.data.users[m.sender] = user
}

handler.help = ['dailymisi']
handler.tags = ['rpg']
handler.limit = true
handler.command = /^dailymisi$|^dlym$/i
handler.rpg = true

module.exports = handler

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
