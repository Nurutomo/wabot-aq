// Adaptasi dari xorizn-bot (ISC) — src/plugins/group/giveaway.js — 2026-11-28.
// Perubahan: format modul sumber {name, command, run} -> kontrak target;
// helper shuffle/userOf dari lib/fx diganti fungsi lokal; metadata grup
// diambil dari groupMetadata yang disediakan handler.js (fallback
// conn.groupMetadata); bot dikeluarkan dari pool lewat perbandingan nomor.
const shuffle = (a) => {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}
const numOf = (jid) => String(jid || '').split('@')[0].split(':')[0]

let handler = async (m, { conn, args, groupMetadata }) => {
  const n = Math.max(1, Math.min(10, parseInt(args[0], 10) || 1))
  const withAdmin = args.includes('semua')
  const prize = args.slice(1).filter((a) => a !== 'semua').join(' ') || 'Kejutan spesial 🎁'
  let meta = groupMetadata
  if (!meta) meta = await conn.groupMetadata(m.chat)
  const me = numOf(conn && conn.user && conn.user.jid)
  const pool = (meta.participants || [])
    .filter((p) => (withAdmin || !(p.admin || p.isAdmin || p.isSuperAdmin)) && numOf(p.jid || p.id) !== me)
    .map((p) => p.jid || p.id)
  if (pool.length < n) throw 'Member yang memenuhi syarat kurang dari jumlah pemenang.'
  const win = shuffle(pool).slice(0, n)
  const text =
    '🎁 *GIVEAWAY*\n\n' +
    `▬ *Hadiah:* ${prize}\n` +
    `▬ *Peserta:* ${pool.length}\n\n` +
    '🏆 *PEMENANG*\n' +
    `${win.map((j, i) => `${['🥇', '🥈', '🥉'][i] || '🎉'} @${numOf(j)}`).join('\n')}\n\n` +
    'Selamat! 🎊'
  m.reply(text, m.chat, { mentions: win })
}
handler.help = ['giveaway <jumlah> [hadiah] [semua]', 'kocok', 'pemenang']
handler.tags = ['group']
handler.command = /^(giveaway|kocok|pemenang|giv|pem)$/i
handler.group = true
handler.admin = true

module.exports = handler
