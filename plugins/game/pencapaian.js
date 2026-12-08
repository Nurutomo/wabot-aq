// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/plugins/game/pencapaian.js
// (kontrak orbit: module.exports = { name, command, run({sender, reply}) }
// + getUser dari lib/game sumber + topUsers dari lib/db sumber).
// Perubahan:
// - Kontrak orbit dipetakan ke handler target: handler(m) -> run({sender:
//   m.sender, reply:(t)=>m.reply(t)}).
// - getUser sumber diganti inline: global.db.data.users[jid] (handler target
//   sudah memastikan user ada); topUsers sumber TIDAK dipakai di run, jadi
//   tidak di-port. Angka dijaga dengan || 0 supaya field yang belum ada di
//   user target (bank) tidak jadi NaN. 'Rajin Harian' memakai
//   lastDaily || lastclaim (target memakai lastclaim).
// - Daftar badge (A) VERBATIM dari sumber.
// Command: pencapaian, achievement, badge.
const A = [
  ['🌱 Pemula', 'Mulai bermain', (u) => true],
  ['💵 Jutawan', 'Uang+Bank ≥ Rp1.000.000', (u) => (u.money || 0) + (u.bank || 0) >= 1e6],
  ['💎 Miliarder', 'Uang+Bank ≥ Rp1.000.000.000', (u) => (u.money || 0) + (u.bank || 0) >= 1e9],
  ['🏦 Penabung', 'Saldo bank ≥ Rp500.000', (u) => (u.bank || 0) >= 5e5],
  ['⭐ Level 5', 'Capai level 5', (u) => (u.level || 0) >= 5],
  ['🔥 Level 10', 'Capai level 10', (u) => (u.level || 0) >= 10],
  ['👑 Level 25', 'Capai level 25', (u) => (u.level || 0) >= 25],
  ['🎟️ Penimbun Limit', 'Limit ≥ 100', (u) => (u.limit || 0) >= 100],
  ['🗓️ Rajin Harian', 'Pernah klaim daily', (u) => !!(u.lastDaily || u.lastclaim)],
  ['🎣 Pemancing', 'Pernah memancing', (u) => !!u.lastFish || !!u.lastMancing],
  ['💼 Pekerja Keras', 'Pernah bekerja', (u) => !!u.lastWork],
]
let handler = async (m) => {
  const u = global.db.data.users[m.sender] || {}
  const rows = A.map(([n, d, f]) => ({ n, d, ok: !!f(u) }))
  const done = rows.filter((r) => r.ok).length
  await m.reply([`🏅 *PENCAPAIAN*`, '', `▬ *Terbuka:* ${done}/${rows.length}`, `${'▰'.repeat(Math.round((done / rows.length) * 12))}${'▱'.repeat(12 - Math.round((done / rows.length) * 12))} ${Math.round((done / rows.length) * 100)}%`, '', ...rows.map((r) => `${r.ok ? '✅' : '🔒'} ${r.n} — _${r.d}_`)].join('\n'))
}
handler.help = ['pencapaian', 'achievement', 'badge']
handler.tags = ['game']
handler.command = /^(pencapaian|achievement|badge|pen|ach)$/i
module.exports = handler
