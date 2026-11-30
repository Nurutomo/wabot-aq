// Stage 5 Batch C #122 — reset prefix ke default (adaptasi games-wabot resetprefix.js, GPL-3.0-or-later)
// Perubahan dari sumber: sumber memakai bare `opts` (global di repo asal);
// target memakai global.opts (main.js). Default diambil dari opts['prefix']
// bila ada, jika tidak dari string default yang sama dengan main.js
// (token ‎xzXZ/i!#$%+£¢€¥^°=¶∆×÷π√✓©®:;?&.\\- diganti saat deploy dengan isi persis main.js).
// Gate: handler.rowner (sumber sudah rowner).
let handler = async (m) => {
  const defChars = (global.opts && global.opts['prefix']) || '‎xzXZ/i!#$%+£¢€¥^°=¶∆×÷π√✓©®:;?&.\\-'
  global.prefix = new RegExp('^[' + String(defChars).replace(/[|\\{}()[\]^$+*?.\-\^]/g, '\\$&') + ']')
  await m.reply(`Prefix berhasil direset`)
}
handler.help = ['resetprefix']
handler.tags = ['owner']
handler.command = /^(resetprefix|rstp)$/i
handler.rowner = true

module.exports = handler
