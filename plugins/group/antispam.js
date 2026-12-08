// Diadaptasi untuk wabot-aq dari xorizn-bot (src/plugins/group/antispam.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: hanya command on/off + status. Penegakan sudah ada di target
// (plugins/group/_antispam.js, fitur 'antispam' di lib/group-settings.js); command
// ini mengubah saklar fitur itu lewat updateSettings, bukan memakai lib antispam
// sumber. Perilaku penegakan target dipertahankan (10 pesan/10 detik, satu
// peringatan per jendela); ambang sumber (6 pesan/8 detik + hapus pesan spam)
// tidak dibawa.
let { createSettings, updateSettings, isFeatureEnabled } = require('../../lib/group-settings')

let handler = async (m, { args, usedPrefix }) => {
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}
  chat.settings = createSettings(chat.settings)
  let v = (args[0] || '').toLowerCase()
  if (v === 'on' || v === 'off') {
    let result = updateSettings(chat.settings, { feature: 'antispam', enabled: v === 'on' })
    chat.settings = result.settings
    return m.reply(v === 'on'
      ? '✅ Anti-spam aktif. Member (non-admin) yang mengirim pesan beruntun akan diperingatkan.'
      : '❎ Anti-spam dimatikan.')
  }
  return m.reply(`Anti-spam: *${isFeatureEnabled(chat.settings, 'antispam') ? 'AKTIF' : 'MATI'}*\nGunakan: ${usedPrefix}antispam on / off`)
}
handler.help = ['antispam on/off', 'antiflood on/off']
handler.tags = ['group']
handler.command = /^(antispam|antiflood|ant|anti)$/i
handler.group = true
handler.admin = true

module.exports = handler
