// [Stage 14 Batch A 2026-11-29] Tulis ulang (CJS) dari richbot
// plugins/main/bot.js. Perbedaan dari sumber: TIDAK memakai database,
// menu-loading, dan daily-limit richbot, dan TIDAK memakai nama/branding
// 'Elysia Assistant'; semua angka di bawah adalah data NYATA target
// (uptime proses, jumlah plugin termuat, jumlah user terdaftar, limit pengirim).
// Perintah: .bot / .statusbot
let handler = async (m, { conn }) => {
  let now = new Date()
  let waktu = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long',
    year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).format(now)
  let up = Math.floor(process.uptime())
  let upH = Math.floor(up / 3600)
  let upM = Math.floor((up % 3600) / 60)
  let upS = up % 60
  let totalPlugin = global.plugins ? Object.keys(global.plugins).length : 0
  let users = global.db && global.db.data && global.db.data.users ? global.db.data.users : {}
  let totalUser = Object.keys(users).length
  let registered = Object.values(users).filter(u => u && u.registered).length
  let me = users[m.sender] || {}
  let role = m.isGroup ? 'Member grup' : 'Chat pribadi'
  let limitText = (me.limit === undefined || me.limit === null) ? '-' : String(me.limit)
  let text = `🤖 *STATUS BOT*\n\n` +
    `╭─〔 *WAKTU* 〕\n` +
    `│ 🕒 *${waktu} WIB*\n` +
    `│ ⏱️ Uptime: *${upH} jam ${upM} mnt ${upS} dtk*\n` +
    `╰───────────────\n\n` +
    `╭─〔 *BOT* 〕\n` +
    `│ 📦 Plugin termuat: *${totalPlugin}*\n` +
    `│ 👥 User tercatat: *${totalUser}* (terdaftar: *${registered}*)\n` +
    `│ 👤 Kamu: @${String(m.sender || '').split('@')[0]} (${role})\n` +
    `│ 📊 Limit kamu: *${limitText}*\n` +
    `╰───────────────\n\n` +
    `✅ Bot siap digunakan.`
  await m.reply(text, m.chat, { mentions: [m.sender] })
}
handler.help = ['bot']
handler.tags = ['main']
handler.command = /^(bot|statusbot)$/i
module.exports = handler
