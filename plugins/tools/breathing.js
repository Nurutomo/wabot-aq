// Migrated from plugins-foreign/rara-rewrite/rara-otherB-breathing.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-breathing.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-breathing.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/breathing.js): Latihan napas terpandu: start [teknik] menampilkan seluruh langkah siklus (4-7-8, box, 444, coherent), techniques daftar teknik, stats statistik per pengguna + streak.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// 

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
  name: 'breathing',
  alias: ['breathing', 'brth'],
  category: 'smart',
  description: 'Latihan napas terpandu 4-7-8 dll',
  usage: '.breathing <start|techniques|stats>'
}

const TECHNIQUES = {
  '478': { name: '4-7-8 Relaxing', inhale: 4, hold: 7, exhale: 8, cycles: 4, desc: 'Relaksasi mendalam, membantu tidur & menenangkan cemas' },
  box: { name: 'Box Breathing', inhale: 4, hold: 4, exhale: 4, hold2: 4, cycles: 4, desc: 'Teknik pernapasan kotak ala Navy SEAL, untuk fokus dan tenang' },
  '444': { name: 'Equal Breathing', inhale: 4, exhale: 4, cycles: 6, desc: 'Tarik dan buang sama panjang, sederhana untuk pemula' },
  coherent: { name: 'Coherent Breathing', inhale: 5, exhale: 5, cycles: 6, desc: 'Irama 5-5 yang menenangkan detak jantung' }
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const s = store()
  if (!s.breathing) s.breathing = {}
  if (!s.breathing[m.sender]) s.breathing[m.sender] = { totalSessions: 0, totalMinutes: 0, lastSession: '', streak: 0 }
  const u = s.breathing[m.sender]
  const help = '🫁 *Breathing Exercise*\n\n'
    + p + 'breathing start [teknik] — mulai sesi\n'
    + p + 'breathing techniques — lihat teknik\n'
    + p + 'breathing stats — statistik kamu\n\nTeknik: 478, box, 444, coherent'
  if (sub === 'techniques' || sub === 'teknik' || sub === 'list') {
    let text = '🫁 *Teknik Pernapasan*\n\n'
    for (const [k, t] of Object.entries(TECHNIQUES)) {
      text += k + ' — ' + t.name + '\n   ' + t.desc + '\n   Tarik ' + t.inhale + ' dtk • Tahan ' + (t.hold || 0) + ' dtk • Buang ' + t.exhale + ' dtk' + (t.hold2 ? ' • Tahan ' + t.hold2 + ' dtk' : '') + ' • ' + t.cycles + ' siklus\n\n'
    }
    text += 'Mulai: ' + p + 'breathing start <teknik>'
    return m.reply(text)
  }
  if (sub === 'stats' || sub === 'cek' || sub === 'statistik') {
    return m.reply('🫁 *Statistik Pernapasan*\n\nTotal sesi: ' + u.totalSessions + '\nTotal menit: ' + u.totalMinutes + '\nStreak: ' + u.streak + ' hari\nSesi terakhir: ' + (u.lastSession || 'belum pernah'))
  }
  if (sub === 'start' || sub === 'mulai' || !sub) {
    const key = (args[1] || '478').toLowerCase()
    const t = TECHNIQUES[key] || TECHNIQUES['478']
    const perCycle = t.inhale + (t.hold || 0) + t.exhale + (t.hold2 || 0)
    const mins = Math.max(1, Math.ceil((perCycle * t.cycles) / 60))
    u.totalSessions++
    u.totalMinutes += mins
    const today = todayWIB()
    const yesterday = new Date(Date.now() - 86400000 + 7 * 3600 * 1000).toISOString().slice(0, 10)
    if (u.lastSession !== today) { u.streak = u.lastSession === yesterday ? u.streak + 1 : 1; u.lastSession = today }
    saveDb()
    const steps = []
    for (let c = 1; c <= t.cycles; c++) {
      steps.push('— Siklus ' + c + ' —')
      steps.push('Tarik napas ' + t.inhale + ' detik...')
      if (t.hold) steps.push('Tahan ' + t.hold + ' detik...')
      steps.push('Buang napas ' + t.exhale + ' detik...')
      if (t.hold2) steps.push('Tahan ' + t.hold2 + ' detik...')
      steps.push('')
    }
    return m.reply('🫁 *' + t.name + '*\n\n' + t.desc + '\nSiklus: ' + t.cycles + ' • Total: ~' + mins + ' menit\n\nIkuti langkah ini:\n\n' + steps.join('\n') + '\nSesi selesai! Total sesi: ' + u.totalSessions + ' • Streak: ' + u.streak + ' hari\n\nTips: tarik napas lewat hidung, buang lewat mulut.')
  }
  return m.reply(help)
}

handler.command = ['breathing', 'brth']
handler.help = ['.breathing <start|techniques|stats>']
handler.tags = ['smart']
module.exports = handler