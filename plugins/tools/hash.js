// Diadaptasi dari xorizn-bot src/plugins/tools/hash.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn ({name, command, run}) -> handler wabot-aq; getQuotedText sumber di-inline
// (target: m.quoted.text). Logika hash crypto dipertahankan verbatim.
// Command dipertahankan: hash, checksum.
const crypto = require('crypto')

const ALGO = { md5: 'md5', sha1: 'sha1', sha256: 'sha256', sha512: 'sha512' }

let handler = async (m, { args, usedPrefix }) => {
  const algo = ALGO[(args[0] || '').toLowerCase()]
  const text = args.slice(1).join(' ') || (m.quoted ? (m.quoted.text || m.quoted.caption || '') : '')
  if (!algo || !text) return m.reply(`Format: ${usedPrefix}hash <md5|sha1|sha256|sha512> <teks>\nContoh: ${usedPrefix}hash sha256 halo`)
  await m.reply(`🔐 *${algo.toUpperCase()}*\n\n${crypto.createHash(algo).update(text).digest('hex')}`)
}
handler.help = ['hash <algoritma> <teks>']
handler.tags = ['tools']
handler.command = /^(hash|checksum|chm)$/i

module.exports = handler
