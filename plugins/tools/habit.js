// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/habit.js
// Perubahan: lib/store sumber diganti global.db.data.habit (lowdb target); helper userOf/today/bar
// sumber (lib/fx, lib/utils) di-port inline; kontrak engine dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
const yest = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(Date.now() - 864e5))
const bar = (pct, n = 10) => {
  const f = Math.max(0, Math.min(n, Math.round((pct / 100) * n)))
  return '▰'.repeat(f) + '▱'.repeat(n - f)
}
function dbHabit() {
  if (!global.db) global.db = { data: {} }
  if (!global.db.data) global.db.data = {}
  if (!global.db.data.habit) global.db.data.habit = { users: {} }
  if (!global.db.data.habit.users) global.db.data.habit.users = {}
  return global.db.data.habit.users
}

let handler = async (m, { args, usedPrefix }) => {
  const users = dbHabit()
  const list = (users[m.sender] = users[m.sender] || [])
  const sub = (((args || [])[0] || 'list')).toLowerCase()
  if (sub === 'add') {
    const name = (args || []).slice(1).join(' ').trim()
    if (!name || name.length > 40) return m.reply(`Contoh: ${usedPrefix}habit add Olahraga pagi`)
    if (list.length >= 12) return m.reply('Maksimal 12 kebiasaan.')
    list.push({ name, last: '', streak: 0, best: 0, total: 0 })
    return m.reply(`✅ Kebiasaan *${name}* ditambahkan.\nCentang tiap hari: ${usedPrefix}habit done ${list.length}`)
  }
  if (sub === 'done' || sub === 'cek') {
    const h = list[parseInt((args || [])[1], 10) - 1]
    if (!h) return m.reply(`Nomor tidak ada. Lihat ${usedPrefix}habit list`)
    if (h.last === today()) return m.reply(`Sudah dicentang hari ini. Streak: 🔥 ${h.streak}`)
    h.streak = h.last === yest() ? h.streak + 1 : 1
    h.best = Math.max(h.best, h.streak)
    h.total++
    h.last = today()
    return m.reply(`🔥 *${h.name}* selesai hari ini!\n▬ *Streak:* ${h.streak} hari\n▬ *Rekor:* ${h.best} hari\n▬ *Total:* ${h.total}x${h.streak % 7 === 0 ? '\n🎉 Streak 7 hari berlipat — keren!' : ''}`)
  }
  if (sub === 'del' || sub === 'hapus') {
    const i = parseInt((args || [])[1], 10) - 1
    if (!list[i]) return m.reply('Nomor tidak ada.')
    const [g] = list.splice(i, 1)
    return m.reply(`🗑️ Dihapus: ${g.name}`)
  }
  if (!list.length) return m.reply(`🔥 *HABIT TRACKER*\n\nBelum ada kebiasaan.\n➥ ${usedPrefix}habit add Minum air 8 gelas\n➥ ${usedPrefix}habit done 1`)
  const doneToday = list.filter((h) => h.last === today()).length
  m.reply(`🔥 *HABIT TRACKER*\n\n▬ *Hari ini:* ${doneToday}/${list.length}\n${bar((doneToday / list.length) * 100, 12)} ${Math.round((doneToday / list.length) * 100)}%\n\n${list.map((h, i) => { const alive = h.last === today() || h.last === yest(); return `${h.last === today() ? '✅' : '⬜'} ${i + 1}. ${h.name} — 🔥 ${alive ? h.streak : 0} (rekor ${h.best})` }).join('\n')}\n\n💡 ${usedPrefix}habit done <no>`)
}
handler.help = ['habit add <nama> | done <no> | list | del <no>', 'kebiasaan add <nama> | done <no> | list | del <no>', 'streak add <nama> | done <no> | list | del <no>']
handler.tags = ['tools']
handler.command = /^(habit|kebiasaan|streak|keb)$/i

module.exports = handler
