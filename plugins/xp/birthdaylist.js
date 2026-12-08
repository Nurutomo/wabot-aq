// [Stage 14 Batch A 2026-11-29] Tulis ulang (CJS) dari xorizn-bot
// src/engine/nimbus/plugins/user/birthdaylist.js. Perbedaan dari sumber:
// TIDAK memakai database xorizn; membaca global.db.data.users[].birthday
// (format 'DD-MM', diisi lewat .setbirthday). Daftar peserta diambil dari
// groupMetadata dispatcher (ctx), bukan m.groupMetadata (tak ada di m).
// Perintah: .birthdaylist / .bdaylist / .listultah / .ultahlist (grup saja)
let handler = async (m, { groupMetadata }) => {
  if (!m.isGroup) return m.reply('❌ Perintah ini hanya bisa dipakai di grup.')
  let meta = groupMetadata
  if (!meta || !Array.isArray(meta.participants)) return m.reply('❌ Metadata grup tidak tersedia.')
  let participants = meta.participants.map(p => p.id || p.jid).filter(Boolean)
  let now = new Date()
  let currentMonth = now.getMonth() + 1
  let currentDay = now.getDate()
  let birthdays = []
  for (let jid of participants) {
    let user = global.db.data.users[jid]
    if (user && user.birthday) {
      let [day, month] = String(user.birthday).split('-').map(Number)
      if (day && month) birthdays.push({ jid, day, month })
    }
  }
  if (birthdays.length === 0) {
    return m.reply(
      `❌ *ᴛɪᴅᴀᴋ ᴀᴅᴀ ᴅᴀᴛᴀ*\n\n` +
      `> Belum ada member yang set birthday\n\n` +
      `> Gunakan: .setbirthday DD-MM`
    )
  }
  birthdays.sort((a, b) => {
    let aNext = a.month > currentMonth || (a.month === currentMonth && a.day >= currentDay)
    let bNext = b.month > currentMonth || (b.month === currentMonth && b.day >= currentDay)
    if (aNext && !bNext) return -1
    if (!aNext && bNext) return 1
    if (a.month !== b.month) return a.month - b.month
    return a.day - b.day
  })
  let months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  let text = `╭━━━━━━━━━━━━━━━━━╮\n`
  text += `┃  🎂 *ᴅᴀꜰᴛᴀʀ ᴜʟᴛᴀʜ*\n`
  text += `╰━━━━━━━━━━━━━━━━━╯\n\n`
  text += `╭┈┈⬡「 📋 *${birthdays.length} ᴍᴇᴍʙᴇʀ* 」\n`
  let mentions = []
  for (let b of birthdays.slice(0, 15)) {
    let isToday = b.day === currentDay && b.month === currentMonth
    let emoji = isToday ? '🎉' : '🎂'
    text += `┃ ${emoji} ${b.day} ${months[b.month - 1]} - @${b.jid.split('@')[0]}${isToday ? ' *HARI INI!*' : ''}\n`
    mentions.push(b.jid)
  }
  if (birthdays.length > 15) text += `┃ ... dan ${birthdays.length - 15} lainnya\n`
  text += `╰┈┈┈┈┈┈┈┈⬡\n\n`
  text += `> Set birthday: .setbirthday DD-MM`
  await m.reply(text, m.chat, { mentions })
}
handler.help = ['birthdaylist']
handler.tags = ['xp']
handler.group = true
handler.command = /^(birthdaylist|bdaylist|listultah|ultahlist|birt|bd|lstl|ult)$/i
module.exports = handler
