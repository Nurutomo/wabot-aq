// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aihabit.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aihabit.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aihabit.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aihabit.js): Pelacak kebiasaan per pengguna: add <nama>, done <nomor> (check-in harian, streak naik bila kemarin juga check-in), list.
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
  name: 'aihabit',
  alias: ['aihabit', 'aiha'],
  category: 'smart',
  description: 'Pelacak kebiasaan & streak harian',
  usage: '.aihabit <add|done|list>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const action = (args[0] || 'list').toLowerCase()
  const s = store()
  if (!s.aihabit) s.aihabit = {}
  if (!s.aihabit[m.sender]) s.aihabit[m.sender] = []
  const list = s.aihabit[m.sender]
  const today = todayWIB()
  const yesterday = new Date(Date.now() - 86400000 + 7 * 3600 * 1000).toISOString().slice(0, 10)
  if (action === 'add') {
    const name = args.slice(1).join(' ').trim()
    if (!name) return m.reply('❌ Format: ' + p + 'aihabit add <nama kebiasaan>\nContoh: ' + p + 'aihabit add olahraga')
    list.push({ name, streak: 0, lastCheck: '' })
    saveDb()
    return m.reply('🎯 *Habit ditambah*\n\nKebiasaan: ' + name + '\nCheck-in tiap hari: ' + p + 'aihabit done ' + list.length)
  }
  if (action === 'done') {
    const idx = (parseInt(args[1] || '1', 10) || 1) - 1
    const h = list[idx]
    if (!h) return m.reply('❌ Habit nomor itu tidak ada. Lihat daftar: ' + p + 'aihabit list')
    if (h.lastCheck === today) return m.reply('✅ Sudah check-in hari ini untuk *' + h.name + '*.')
    h.streak = h.lastCheck === yesterday ? h.streak + 1 : 1
    h.lastCheck = today
    saveDb()
    return m.reply('🔥 *Check-in berhasil!*\n\nKebiasaan: ' + h.name + '\nStreak: ' + h.streak + ' hari')
  }
  if (!list.length) return m.reply('🎯 *Habit Tracker*\n\nBelum ada habit.\nTambah: ' + p + 'aihabit add <nama>')
  let text = '🎯 *Habit Tracker*\n\n'
  list.forEach((h, i) => { text += (i + 1) + '. ' + h.name + ' — 🔥 ' + h.streak + ' hari' + (h.lastCheck === today ? ' ✅' : '') + '\n' })
  text += '\nCheck-in: ' + p + 'aihabit done <nomor>'
  return m.reply(text)
}

handler.command = ['aihabit', 'aiha']
handler.help = ['.aihabit <add|done|list>']
handler.tags = ['smart']
module.exports = handler