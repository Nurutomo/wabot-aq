// Migrated from plugins-foreign/rara-rewrite/rara-otherB-blinddate.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-blinddate.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-blinddate.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/blinddate.js): Blind date grup: join (min. 4 orang), start (acak pasangkan peserta, beri ice breaker), status, reveal/bukaidentitas (ungkap pasangan), leave, stop.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Ice breaker ditulis sendiri; pasangan disimpan per grup.

// Penyimpanan di global.db bot (lowdb, ditulis berkala oleh main.js); bila
// tidak ada (mis. smoke test), jatuh ke memori proses.
const MEM = (globalThis.__raraOtherB || (globalThis.__raraOtherB = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherB || typeof d.raraOtherB !== 'object') d.raraOtherB = {}
      return d.raraOtherB
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const config = {
  name: 'blinddate',
  alias: ['blinddate', 'bli'],
  category: 'smart',
  description: 'Blind date: match anonim di grup',
  usage: '.blinddate <join|start|status|reveal>'
}

const ICE = [
  'Coba sebutin 3 hal yang bikin kamu senyum hari ini',
  'Kalau bisa jadi karakter film, kamu mau jadi siapa?',
  'Apa hal paling random yang kamu suka?',
  'Kopi atau teh? Kenapa?',
  'Kalau dikasih libur 1 minggu, kamu mau ngapain?',
  'Lagu apa yang lagi nempel di kepala kamu sekarang?',
  'Kalau punya superpower, kamu mau apa?',
  'Makanan apa yang paling bikin kamu kangen rumah?',
  'Ceritain momen paling lucu minggu ini',
  'Kalau bisa makan malam dengan siapa saja, siapa yang kamu pilih?'
]
function pick(a) { return a[Math.floor(Math.random() * a.length)] }

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'status').toLowerCase()
  const s = store()
  if (!s.blinddate) s.blinddate = {}
  const gid = m.chat
  const g = s.blinddate[gid] || null
  const help = '💘 *Blind Date*\n\n' + p + 'blinddate join — masuk waiting list (min. 4 orang)\n' + p + 'blinddate start — mulai matching (admin)\n' + p + 'blinddate status — lihat sesi\n' + p + 'blinddate reveal — ungkap pasanganmu\n' + p + 'blinddate leave — keluar\n' + p + 'blinddate stop — akhiri sesi (admin)'
  if (sub === 'join' || sub === 'daftar') {
    if (!g || g.status !== 'open') {
      s.blinddate[gid] = { status: 'open', participants: [m.sender], matches: [], revealed: [], startedAt: Date.now() }
      saveDb()
      return m.reply('💘 Kamu masuk waiting list!\nPeserta: 1\nMin. 4 orang untuk mulai. ' + p + 'blinddate start (admin)')
    }
    if (g.phase === 'matched') return m.reply('❌ Matching sudah berjalan. Tunggu sesi berikutnya.')
    if (g.participants.includes(m.sender)) return m.reply('💘 Kamu sudah join! Peserta: ' + g.participants.length)
    g.participants.push(m.sender)
    saveDb()
    return m.reply('💘 Kamu masuk waiting list!\nPeserta: ' + g.participants.length + '\nMin. 4 orang untuk mulai. ' + p + 'blinddate start (admin)')
  }
  if (sub === 'leave' || sub === 'keluar' || sub === 'batal') {
    if (!g) return m.reply('❌ Tidak ada sesi blind date.')
    g.participants = g.participants.filter((x) => x !== m.sender)
    g.matches = g.matches.filter(([a, b]) => a !== m.sender && b !== m.sender)
    saveDb()
    return m.reply('👋 Kamu keluar dari blind date.')
  }
  if (sub === 'start' || sub === 'mulai') {
    if (!ctx.isAdmin && !ctx.isOwner) return m.reply('❌ Khusus admin grup atau owner.')
    if (!g || g.participants.length < 4) return m.reply('❌ Butuh minimal 4 peserta untuk mulai. Saat ini: ' + (g ? g.participants.length : 0))
    const shuffled = [...g.participants].sort(() => Math.random() - 0.5)
    const matches = []
    for (let i = 0; i + 1 < shuffled.length; i += 2) matches.push([shuffled[i], shuffled[i + 1]])
    g.matches = matches
    g.phase = 'matched'
    g.status = 'matched'
    saveDb()
    let t = '💘 *Blind Date dimulai!*\n\n' + matches.length + ' pasangan terbentuk (identitas dirahasiakan).\n\nTiap peserta: cek pasanganmu dengan ' + p + 'blinddate reveal\n\nIce breaker untuk memulai obrolan:\n"' + pick(ICE) + '"'
    if (shuffled.length % 2 === 1) t += '\n\n@' + shuffled[shuffled.length - 1].split('@')[0] + ' menunggu giliran berikutnya.'
    return m.reply(t)
  }
  if (sub === 'reveal' || sub === 'bukaidentitas') {
    if (!g || g.phase !== 'matched') return m.reply('❌ Belum ada pasangan. Join dulu lalu tunggu ' + p + 'blinddate start')
    const pair = g.matches.find(([a, b]) => a === m.sender || b === m.sender)
    if (!pair) return m.reply('❌ Kamu tidak punya pasangan di sesi ini.')
    const other = pair[0] === m.sender ? pair[1] : pair[0]
    if (!g.revealed.includes(m.sender)) { g.revealed.push(m.sender); saveDb() }
    return m.reply('💘 *Pasanganmu adalah @' + other.split('@')[0] + '!*\n\nMulai obrolan dengan ice breaker:\n"' + pick(ICE) + '"')
  }
  if (sub === 'stop') {
    if (!ctx.isAdmin && !ctx.isOwner) return m.reply('❌ Khusus admin grup atau owner.')
    delete s.blinddate[gid]
    saveDb()
    return m.reply('💘 Sesi blind date diakhiri.')
  }
  if (sub === 'status' || sub === 'cek') {
    if (!g) return m.reply('💘 Belum ada sesi blind date.\n\n' + help)
    return m.reply('💘 *Blind Date*\n\nStatus: ' + g.status + '\nPeserta: ' + g.participants.length + '\nPasangan: ' + g.matches.length + '\nTerungkap: ' + g.revealed.length)
  }
  return m.reply(help)
}

handler.command = ['blinddate', 'bli']
handler.help = ['.blinddate <join|start|status|reveal>']
handler.tags = ['smart']
module.exports = handler