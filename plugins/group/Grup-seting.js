let { Presence, GroupSettingChange } = require('../../lib/wa/message-type')
let handler  = async (m, { conn, args, usedPrefix, command }) => {
	let isClose = { // Switch Case Like :v
		'open': false,
		'close': true,
	}[(args[0] || '')]
	// [Audit 2026-12-05] LegacyClient tidak punya updatePresence/groupSettingChange.
	const raw = conn.sock || conn
	if (typeof raw.sendPresenceUpdate === 'function') await raw.sendPresenceUpdate(Presence.composing, m.chat).catch(() => {})
	if (isClose === undefined)
		throw `
*Format salah! Contoh :*

  *○ ${usedPrefix + command} close*
  *○ ${usedPrefix + command} open*
`.trim()
	if (typeof raw.groupSettingUpdate !== 'function') throw 'Fitur ini butuh klien Baileys 7 (groupSettingUpdate tidak tersedia).'
	await raw.groupSettingUpdate(m.chat, isClose ? 'announcement' : 'not_announcement')
}
handler.help = ['group *open / close*']
handler.tags = ['group']
handler.command = /^(group)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = true
handler.botAdmin = true
handler.fail = null
handler.exp = 0
module.exports = handler
