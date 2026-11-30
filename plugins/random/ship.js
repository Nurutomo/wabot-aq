// Diadaptasi dari xorizn-bot src/plugins/fun/jodoh.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; helper getTargets/userOf di-inline
// (lib/utils sumber, dipetakan ke m.mentionedJid / m.quoted.sender / nomor di argumen);
// hasil deterministik per pasangan (md5) dipertahankan.
// NAMA FILE & COMMAND DIPANGKAS: command `jodoh` sudah dipakai plugins/random/jodoh.js target
// (primbon API zeks, nama1|nama2) — jadi hanya `cocok` dan `ship` yang dipasang, file dinamai
// ship.js agar tidak bentrok dengan jodoh.js.
const crypto = require('crypto')
const userOf = (jid) => String(jid || '').split('@')[0].split(':')[0]
function getTargets(m, args = []) {
  const set = new Set(m.mentionedJid || [])
  if (m.quoted && m.quoted.sender) set.add(m.quoted.sender)
  for (const a of args) {
    if (a.startsWith('@')) continue
    const n = a.replace(/[^0-9]/g, '')
    if (n.length >= 8 && n.length <= 15) set.add(`${n}@s.whatsapp.net`)
  }
  return [...set]
}
const verdict = (p) =>
  p >= 90 ? 'Jodoh banget! 💍' : p >= 70 ? 'Cocok nih, gas! 💕' : p >= 50 ? 'Lumayan, perlu usaha 😊' : p >= 30 ? 'Hmm, agak berat 😅' : 'Mending temenan aja 😬'

let handler = async (m, { args, usedPrefix }) => {
  const t = getTargets(m, args)
  const [a, b] = t.length >= 2 ? t : [m.sender, t[0]]
  if (!b) return m.reply(`Tag orangnya.\nContoh: ${usedPrefix}cocok @user atau ${usedPrefix}ship @user1 @user2`)
  const key = [userOf(a), userOf(b)].sort().join(':')
  const p = crypto.createHash('md5').update(key).digest().readUInt16BE(0) % 101
  const bar = '❤️'.repeat(Math.round(p / 10)) + '🖤'.repeat(10 - Math.round(p / 10))
  return m.reply(`💘 *KECOCOKAN*\n\n@${userOf(a)} ❤ @${userOf(b)}\n\n${bar}\n*${p}%* — ${verdict(p)}`, m.chat, { contextInfo: { mentionedJid: [a, b] } })
}
handler.help = ['cocok @user [@user2]', 'ship @user1 @user2']
handler.tags = ['fun']
handler.command = /^(cocok|ship)$/i
handler.limit = true

module.exports = handler
