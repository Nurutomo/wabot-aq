// [Stage 14 Batch A 2026-11-29] Tulis ulang (CJS) dari xorizn-bot
// src/engine/nimbus/plugins/user/setbirthday.js + richbot plugins/user/birthday.js.
// Perbedaan dari sumber: TIDAK memakai database xorizn/richbot; ulang tahun
// disimpan di global.db.data.users[m.sender].birthday (format 'DD-MM').
// Perintah: .setbirthday / .setbday / .setultah / .settgl
let handler = async (m, { args, usedPrefix, command }) => {
  let user = global.db.data.users[m.sender]
  if (!user) return m.reply('❌ Data user tidak ditemukan.')
  let input = (args && args[0] ? String(args[0]).trim() : '')
  if (!input) {
    let txt = `🎂 *sᴇᴛ ʙɪʀᴛʜᴅᴀʏ*\n\n`
    if (user.birthday) txt += `> Birthday kamu: *${user.birthday}*\n\n`
    txt += `╭┈┈⬡「 📋 *ғᴏʀᴍᴀᴛ* 」\n┃ ${usedPrefix}setbirthday DD-MM\n╰┈┈┈┈┈┈┈┈⬡\n\n*Contoh:*\n> ${usedPrefix}setbirthday 25-12\n> ${usedPrefix}setbirthday 01-01`
    return m.reply(txt)
  }
  let match = input.match(/^(\d{1,2})[-\/](\d{1,2})$/)
  if (!match) return m.reply(`❌ Format salah! Gunakan: DD-MM\n\n> Contoh: ${usedPrefix}setbirthday 25-12`)
  let day = parseInt(match[1])
  let month = parseInt(match[2])
  if (month < 1 || month > 12) return m.reply('❌ Bulan tidak valid! (1-12)')
  let daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (day < 1 || day > daysInMonth[month - 1]) return m.reply(`❌ Tanggal tidak valid untuk bulan ${month}!`)
  let formatted = `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}`
  user.birthday = formatted
  let months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
  await m.reply(
    `✅ *ʙɪʀᴛʜᴅᴀʏ ᴅɪsɪᴍᴘᴀɴ!*\n\n` +
    `╭┈┈⬡「 🎂 *ᴅᴇᴛᴀɪʟ* 」\n` +
    `┃ 📅 Tanggal: *${day} ${months[month - 1]}*\n` +
    `┃ 👤 User: @${m.sender.split('@')[0]}\n` +
    `╰┈┈┈┈┈┈┈┈⬡`,
    m.chat, { mentions: [m.sender] }
  )
}
handler.help = ['setbirthday <DD-MM>']
handler.tags = ['xp']
handler.command = /^(setbirthday|setbday|setultah|settgl|stbr|stbd|setu)$/i
module.exports = handler
