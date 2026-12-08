// Adaptasi dari xorizn-bot (ISC) src/plugins/info/podium.js — Stage 7 Batch C (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({ sock, msg, from, config, reply }, lib/ui, lib/richui,
//   lib/uiflow, lib/interactive, lib/db topUsers) -> kontrak target wabot-aq:
//   (m, { conn }), baca langsung global.db.data.users, kirim via conn.reply.
// - Kartu gambar/podium HTML DIBUANG: butuh lib/richui + render canvas xorizn
//   yang tidak ada di target; W1 tanpa dependency baru. Diganti daftar teks
//   dengan medali 🥇🥈🥉 (peringkat 4-8 bernomor).
// - Peringkat dihitung dari field target yang memang ada: level (lalu exp).
// - Tumpang tindih sebagian dengan .leaderboard (bagian Level), tapi podium
//   adalah tampilan khusus top-8 level saja dengan medali; command berbeda.
// - Tanpa API, tanpa API key.
let handler = async (m, { conn }) => {
  let users = Object.entries(global.db.data.users || {}).map(([jid, value]) => ({ jid, ...(value || {}) }))
  if (!users.length) return m.reply('Belum ada data peringkat.')
  let sorted = users
    .map(u => ({ jid: u.jid, name: u.name || '', level: Number(u.level) || 0, exp: Number(u.exp) || 0 }))
    .sort((a, b) => (b.level - a.level) || (b.exp - a.exp))
  let top = sorted.slice(0, 8)
  let myPos = sorted.findIndex(u => u.jid === m.sender) + 1
  let medals = ['🥇', '🥈', '🥉']
  let lines = top.map((u, i) => {
    let name = (u.name && !/^\+?\d+$/.test(u.name)) ? u.name : '@' + u.jid.split('@')[0]
    let medal = medals[i] || ('#' + (i + 1))
    return `${medal} ${name} • Level ${u.level} (${u.exp} XP)`
  })
  let text = `🏆 *PODIUM — PERINGKAT LEVEL TERTINGGI*\n\n${lines.join('\n')}\n\nKamu: *#${myPos || '-'}* dari *${sorted.length}* user`
  let mentionedJid = top.map(u => u.jid)
  conn.reply(m.chat, text, m, { contextInfo: { mentionedJid } })
}
handler.help = ['podium', 'juara', 'toplevel']
handler.tags = ['info']
handler.command = /^(podium|juara|toplevel|topl)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botAdmin = false
handler.fail = null
handler.exp = 0
handler.limit = false

module.exports = handler
