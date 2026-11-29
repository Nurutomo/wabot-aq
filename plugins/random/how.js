// Diadaptasi dari games-wabot (GPL-3.0-or-later) — plugins/how.js
// 12 command: howbucin, howcantik, howgabut, howganteng, howgay, howgila,
// howjones, howlesbi, howpintar, howsadboy, howstres, howstress.
// Perbedaan dari sumber: regex dijangkar `$` (sumber tanpa `$`, bisa cocok
// prefix berlebih) dan pesan pemakaian dilempar sebagai string (ditangani
// handler.js: dibalas ke user).
let handler = async (m, { conn, command, text }) => {
  const _ALIASMAP = { 'ho': 'howpintar', 'howc': 'howcantik', 'howg': 'howganteng', 'hw': 'howgabut', 'hwg': 'howgila', 'howl': 'howlesbi', 'howb': 'howbucin', 'howj': 'howjones', 'hows': 'howsadboy' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  let kata = command.replace(/^how/i, '').toUpperCase()
  if (!text) throw `Siapa yang *${kata}*?\nContoh: .${command} Budi`
  await conn.reply(m.chat, `\n${command} *${text}*\n*${text}* is *${Math.floor(Math.random() * 101)}*% ${kata}\n`.trim(), m, m.mentionedJid && m.mentionedJid.length ? { contextInfo: { mentionedJid: m.mentionedJid } } : {})
}
handler.help = ['howgay', 'howpintar', 'howcantik', 'howganteng', 'howgabut', 'howgila', 'howlesbi', 'howstres', 'howstress', 'howbucin', 'howjones', 'howsadboy'].map(v => v + ' <nama>')
handler.tags = ['kerang']
handler.command = /^how(gay|pintar|cantik|ganteng|gabut|gila|lesbi|stress?|bucin|jones|sadboy)$|^ho$|^howc$|^howg$|^hw$|^hwg$|^howl$|^howb$|^howj$|^hows$/i

module.exports = handler
