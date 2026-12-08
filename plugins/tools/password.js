// Diadaptasi dari xorizn-bot src/plugins/tools/password.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; generator crypto.randomInt dipertahankan verbatim.
// Command dipertahankan: password, pass, genpass.
const crypto = require('crypto')

let handler = async (m, { args }) => {
  const len = Math.min(Math.max(parseInt(args[0], 10) || 16, 8), 64)
  const sets = ['abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '0123456789', '!@#$%^&*()-_=+?']
  const all = sets.join('')
  const chars = sets.map((s) => s[crypto.randomInt(s.length)])
  while (chars.length < len) chars.push(all[crypto.randomInt(all.length)])
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  await m.reply(`*PASSWORD (${len} karakter)*\n\n\`\`\`${chars.join('')}\`\`\`${m.isGroup ? '\n\n_Sebaiknya pakai fitur ini di chat pribadi._' : ''}`)
}
handler.help = ['password [panjang 8-64]']
handler.tags = ['tools']
handler.command = /^(password|pass|genpass|pss|gen)$/i

module.exports = handler
