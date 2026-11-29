// Stage 5 Batch C #123 — ganti prefix bot (adaptasi games-wabot setprefixbot.js, GPL-3.0-or-later)
// Perubahan dari sumber: sumber memakai bare `global.opts` tanpa cek; target
// memakai global.opts (main.js). Ditambah validasi: teks wajib ada, tanpa
// spasi, maks 32 karakter. Gate: handler.rowner (sumber sudah rowner).
let handler = async (m, { text }) => {
  if (!text) throw `No Prefix detected...`
  if (/\s/.test(text)) throw `Prefix tidak boleh mengandung spasi`
  if (text.length > 32) throw `Prefix terlalu panjang (maks 32 karakter)`
  global.prefix = new RegExp('^[' + (text || (global.opts && global.opts['prefix']) || '‎xzXZ/i!#$%+£¢€¥^°=¶∆×÷π√✓©®:;?&.\\-').replace(/[|\\{}()[\]^$+*?.\-\^]/g, '\\$&') + ']')
  await m.reply(`Prefix telah ditukar ke *${text}*`)
}
handler.help = ['setprefix [prefix]']
handler.tags = ['owner']
handler.command = /^(setprefix|setp)$/i
handler.rowner = true

module.exports = handler
