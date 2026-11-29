// [Stage 14 Batch A 2026-11-29] Tulis ulang (CJS) dari richbot
// plugins/user/birthday.js. Perbedaan dari sumber: TIDAK memakai database
// richbot; membaca global.db.data.users[target].birthday (format 'DD-MM',
// diisi lewat .setbirthday). Perintah: .birthday / .bday / .ultah / .ulangtahun
let handler = async (m, { usedPrefix }) => {
  let target = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender) || m.sender
  let cleanJid = String(target).replace(/@.+/, '')
  let user = global.db.data.users[target]
  if (!user || !user.birthday) {
    if (target === m.sender) {
      return m.reply(
        `❌ Kamu belum set birthday!\n\n` +
        `> Gunakan: ${usedPrefix}setbirthday DD-MM\n` +
        `> Contoh: ${usedPrefix}setbirthday 25-12`
      )
    }
    return m.reply('❌ User belum set birthday!')
  }
  let [day, month] = String(user.birthday).split('-').map(Number)
  if (!day || !month || month < 1 || month > 12) return m.reply('❌ Data birthday tersimpan rusak. Setel ulang dengan .setbirthday DD-MM')
  let months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
  let now = new Date()
  let currentYear = now.getFullYear()
  let nextBday = new Date(currentYear, month - 1, day)
  if (nextBday < now) nextBday = new Date(currentYear + 1, month - 1, day)
  let diffDays = Math.ceil((nextBday.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  let isToday = now.getDate() === day && now.getMonth() === month - 1
  let text = `🎂 *ʙɪʀᴛʜᴅᴀʏ ɪɴғᴏ*\n\n`
  text += `╭┈┈⬡「 👤 *ᴜsᴇʀ* 」\n`
  text += `┃ 🏷️ @${cleanJid}\n`
  text += `┃ 📅 ${day} ${months[month - 1]}\n`
  if (isToday) text += `┃ 🎉 *HARI INI ULTAH!*\n`
  else text += `┃ 🕕 ${diffDays} hari lagi\n`
  text += `╰┈┈┈┈┈┈┈┈⬡`
  if (isToday) {
    text += `\n\n🎊 *HAPPY BIRTHDAY!* 🎊\n`
    text += `> Semoga panjang umur dan\n> sukses selalu! 🎉🎂`
  }
  await m.reply(text, m.chat, { mentions: [target] })
}
handler.help = ['birthday [@user]']
handler.tags = ['xp']
handler.command = /^(birthday|bday|ultah|ulangtahun|bir|ulan)$/i
module.exports = handler
