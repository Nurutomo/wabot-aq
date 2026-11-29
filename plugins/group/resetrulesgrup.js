'use strict'
/**
 * Reset rules grup ke default (admin only).
 * Diadaptasi dari xorizn-bot (ISC)
 * src/engine/nimbus/plugins/group/resetrulesgrup.js
 * — Stage 9 Batch C (G071), 2026-11-29.
 *
 * Perubahan dari sumber: `getDatabase()` xorizn diganti
 * `global.db.data.chats[].groupRules` (lowdb target; pasangan
 * rulesgrup.js / setrulesgrup.js); `m.prefix` diganti `usedPrefix`.
 * Gate: admin grup (dipaksakan dispatcher).
 */
let handler = async (m, { usedPrefix }) => {
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}
  delete chat.groupRules
  return m.reply(
    '✅ *ɢʀᴜᴘ ʀᴜʟᴇs ᴅɪʀᴇsᴇᴛ*\n' +
    'Rules grup berhasil direset ke default!\n' +
    `Ketik \`${usedPrefix}rulesgrup\` untuk melihat.`
  )
}
handler.help = ['resetrulesgrup', 'resetgrouprules']
handler.tags = ['group']
handler.command = /^(resetrulesgrup|resetgrouprules|res|rese)$/i
handler.group = true
handler.admin = true
handler.cooldown = 5000

module.exports = handler
