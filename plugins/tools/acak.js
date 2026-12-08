// Diadaptasi dari xorizn-bot src/plugins/tools/acak.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; crypto.randomInt/randomUUID dipertahankan verbatim.
// Command dipertahankan: acak, random, uuid.
const crypto = require('crypto')

let handler = async (m, { command, args, usedPrefix }) => {
  if (command === 'uuid') return m.reply(`🆔 ${crypto.randomUUID()}`)
  const a = args.length >= 2 ? Number(args[0]) : 1
  const b = args.length >= 2 ? Number(args[1]) : Number(args[0] !== undefined ? args[0] : 100)
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a > b) return m.reply(`Format: ${usedPrefix}acak <min> <max>\nContoh: ${usedPrefix}acak 1 100`)
  await m.reply(`🎲 Angka acak (${a}–${b}): *${crypto.randomInt(a, b + 1)}*`)
}
handler.help = ['acak [min] [max]', 'uuid']
handler.tags = ['tools']
handler.command = /^(acak|random|uuid)$/i

module.exports = handler
