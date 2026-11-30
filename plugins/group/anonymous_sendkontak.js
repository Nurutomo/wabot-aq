// Adapted for wabot-aq — Stage 15 Batch C (2026-11-29). Source: games-wabot (GPL-3.0-or-later).
// Migrated to plugins/group/ as CommonJS — Wave 1 (2026-11-30). Behaviour unchanged.
/*
Made by Aine
Anonymous Chat
wa.me/628xxxxxxxxxx?text=.menu

Bantu ramein iya 🙏
*/

async function handler(m, { command, conn, text }) {
	this.anonymous = this.anonymous ? this.anonymous : {}
	let who = m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : m.fromMe ? conn.user.jid : m.sender
	let room = Object.values(this.anonymous).find(room => room.check(who))
	if (!room) throw 'kamu tidak berada di anonymous chat'
	let other = room.other(who)
  var name
  if (text) name = text
  else name = conn.getName(m.sender)
	var number = who.split('@')[0]
	if (other) this.sendMessage(other, `Partner mengirimkan kontak kepadamu`, 'conversation')
	if (other) {
		const vcard = 'BEGIN:VCARD\nVERSION:3.0\nN:' + name + ';;;\nFN:' + name + '\nTEL;type=CELL;type=VOICE;waid=' + number + ':' + number + '\nEND:VCARD'
		this.sendMessage(other, vcard, 'contactMessage', { name })
	}
}
handler.help = ['sendkontak']
handler.tags = 'anonymous'
handler.command = /^(sendkontak|sen)$/i
handler.private = true
handler.fail = null
module.exports = handler
