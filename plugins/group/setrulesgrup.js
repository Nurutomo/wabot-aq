'use strict'
/**
 * Set rules/aturan grup custom (admin only).
 * Diadaptasi dari xorizn-bot (ISC)
 * src/engine/nimbus/plugins/group/setrulesgrup.js
 * — Stage 9 Batch C (G068), 2026-11-29.
 *
 * Perubahan dari sumber: `getDatabase()` xorizn diganti
 * `global.db.data.chats[].groupRules` (lowdb target; dibaca rulesgrup.js,
 * dihapus resetrulesgrup.js); `m.text`/`m.quoted` diganti ctx `text` +
 * `m.quoted.text` target; `m.prefix` diganti `usedPrefix`.
 * Gate: admin grup (dipaksakan dispatcher).
 */
let handler = async (m, { text, usedPrefix }) => {
  const rules = String(text || '').trim() || (m.quoted && m.quoted.text ? String(m.quoted.text).trim() : '')
  if (!rules) {
    return m.reply(
      '📝 *sᴇᴛ ɢʀᴜᴘ ʀᴜʟᴇs*\n\n' +
      '> Masukkan teks rules yang baru\n\n' +
      '`Contoh:`\n' +
      `\`${usedPrefix}setrulesgrup 1. Jangan spam\n2. Hormati sesama\``
    )
  }
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}
  chat.groupRules = rules
  return m.reply(
    '✅ *ɢʀᴜᴘ ʀᴜʟᴇs ᴅɪᴜᴘᴅᴀᴛᴇ*\n\n' +
    'Rules grup berhasil diubah!\n' +
    `Ketik \`${usedPrefix}rulesgrup\` untuk melihat.`
  )
}
handler.help = ['setrulesgrup <teks>', 'setgrouprules', 'setaturangrup']
handler.tags = ['group']
handler.command = /^(setrulesgrup|setgrouprules|setaturangrup|setr|setg|seta)$/i
handler.group = true
handler.admin = true
handler.cooldown = 5000

module.exports = handler
