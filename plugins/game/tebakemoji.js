// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/tebakemoji.js
// Perubahan: lib/game.js + lib/utils.js + lib/gamesession.js sumber tidak ada di target; helper di-port inline, storage memakai global.db.data. Tombol tidak ada di target; jawab dengan .tebakemoji <jawaban>.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const rp = (n) => 'Rp' + Math.floor(Number(n) || 0).toLocaleString('id-ID')
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function parseAmount(raw, all) {
  const s = String(raw || '').toLowerCase().replace(/[.,_\s]/g, '')
  if (s === 'all' || s === 'semua') return all
  const m = s.match(/^(\d+)(k|rb|jt)?$/)
  if (!m) return null
  const n = Number(m[1]) * ({ k: 1e3, rb: 1e3, jt: 1e6 }[m[2]] || 1)
  return Number.isSafeInteger(n) ? n : null
}
function duration(ms) {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const d = s % 60
  return [h && `${h} jam`, m && `${m} menit`, (d || (!h && !m)) && `${d} detik`].filter(Boolean).join(' ')
}

const Q = [['🦁👑', 'raja hutan'], ['🌧️☂️', 'payung'], ['🍚🍗', 'nasi ayam'], ['📚🎓', 'sekolah'], ['🌙⭐', 'malam'], ['🐟🎣', 'memancing'], ['🔥🍜', 'mie pedas'], ['🚗⛽', 'bensin'], ['☕📖', 'kopi'], ['🏠❤️', 'rumah'], ['🌊🏄', 'selancar'], ['🎂🎈', 'ulang tahun'], ['🕌🌙', 'ramadan'], ['✈️🌏', 'liburan'], ['🐱🐟', 'kucing'], ['💡🧠', 'ide'], ['🎵🎤', 'karaoke'], ['⚽🥅', 'sepak bola'], ['🌋🔥', 'gunung berapi'], ['🍕🧀', 'pizza']]
const g = new Map()
let handler = async (m, { args, usedPrefix }) => {
  const cur = g.get(m.chat)
  if (cur && Date.now() > cur.exp) g.delete(m.chat)
  if (args.length && g.has(m.chat)) {
    const q = g.get(m.chat)
    const a = args.join(' ').toLowerCase().trim()
    const ok = a === q.a || (q.a.split(' ').includes(a) && a.length > 3)
    if (!ok) return m.reply('❌ Belum tepat. Coba lagi!')
    g.delete(m.chat)
    const u = global.db.data.users[m.sender]
    u.money += 6000; u.exp += 300
    return m.reply(`✅ *Benar!* Jawaban: *${q.a}*\n▬ *Hadiah:* ${rp(6000)}`)
  }
  const [e, a] = pick(Q)
  g.set(m.chat, { a, exp: Date.now() + 90000 })
  await m.reply(`🤔 *TEBAK EMOJI*\n\n『 ${e} 』\n\n▬ *Petunjuk:* ${a.length} huruf, awalan "${a[0]}"\n_Jawab: ${usedPrefix}tebakemoji <jawaban> (90 detik)_`)
}
handler.help = ['tebakemoji']
handler.tags = ['game']
handler.command = /^(emojiquiz|tebakemoji|em|tei)$/i
module.exports = handler
