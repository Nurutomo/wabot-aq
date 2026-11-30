// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aimentor.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aimentor.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aimentor.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aimentor.js): Mentor-mentee di grup: daftar mentor/mentee <skill>, cari (cocokkan mentor dengan skill mentee), list, keluar/undur.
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
  name: 'aimentor',
  alias: ['aimentor', 'mnt'],
  category: 'smart',
  description: 'Sistem mentor-mentee di grup',
  usage: '.aimentor <daftar|cari|list|keluar>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const s = store()
  if (!s.aimentor) s.aimentor = {}
  const gid = m.chat
  if (!s.aimentor[gid]) s.aimentor[gid] = { mentors: {}, mentees: {} }
  const data = s.aimentor[gid]
  const help = '🎓 *Mentor Match*\n\n' + p + 'aimentor daftar mentor <skill>\n' + p + 'aimentor daftar mentee <skill>\n' + p + 'aimentor cari — carikan mentor untukmu\n' + p + 'aimentor list — daftar mentor & mentee\n' + p + 'aimentor keluar'
  if (sub === 'daftar' || sub === 'register') {
    const role = (args[1] || '').toLowerCase()
    const skill = args.slice(2).join(' ').trim()
    if (!['mentor', 'mentee'].includes(role)) return m.reply('❌ Format: ' + p + 'aimentor daftar <mentor|mentee> <skill>\nContoh: ' + p + 'aimentor daftar mentor javascript')
    if (!skill) return m.reply('❌ Tulis skill-nya. Contoh: ' + p + 'aimentor daftar mentor python')
    if (role === 'mentor') data.mentors[m.sender] = { skill, name: (m.pushName || '').trim(), joinedAt: Date.now() }
    else data.mentees[m.sender] = { skill, name: (m.pushName || '').trim(), joinedAt: Date.now() }
    saveDb()
    return m.reply('✅ Terdaftar sebagai ' + role + '!\nSkill: ' + skill + '\n\nCari match: ' + p + 'aimentor cari')
  }
  if (sub === 'cari' || sub === 'match') {
    const me = data.mentees[m.sender]
    if (!me) return m.reply('❌ Daftar dulu sebagai mentee: ' + p + 'aimentor daftar mentee <skill>')
    const skill = me.skill.toLowerCase()
    const cands = Object.entries(data.mentors).filter(([jid, v]) => jid !== m.sender && (v.skill.toLowerCase().includes(skill) || skill.includes(v.skill.toLowerCase())))
    if (!cands.length) return m.reply('😔 Belum ada mentor untuk skill "' + me.skill + '".\nCoba lagi nanti atau ubah skillmu.')
    const [jid, v] = cands[Math.floor(Math.random() * cands.length)]
    return m.reply('🎓 *Mentor ditemukan!*\n\nMentor: @' + jid.split('@')[0] + ' (' + (v.name || 'mentor') + ')\nSkill: ' + v.skill + '\nKamu butuh: ' + me.skill + '\n\nSilakan sapa mentornya!')
  }
  if (sub === 'list') {
    let t = '🎓 *Mentor Match — Grup*\n\n*Mentor (' + Object.keys(data.mentors).length + '):*\n'
    t += Object.keys(data.mentors).length ? Object.entries(data.mentors).map(([jid, v]) => '• @' + jid.split('@')[0] + ' — ' + v.skill).join('\n') : '(kosong)'
    t += '\n\n*Mentee (' + Object.keys(data.mentees).length + '):*\n'
    t += Object.keys(data.mentees).length ? Object.entries(data.mentees).map(([jid, v]) => '• @' + jid.split('@')[0] + ' — ' + v.skill).join('\n') : '(kosong)'
    return m.reply(t)
  }
  if (sub === 'keluar' || sub === 'undur') {
    delete data.mentors[m.sender]
    delete data.mentees[m.sender]
    saveDb()
    return m.reply('👋 Kamu keluar dari Mentor Match.')
  }
  return m.reply(help)
}

handler.command = ['aimentor', 'mnt']
handler.help = ['.aimentor <daftar|cari|list|keluar>']
handler.tags = ['smart']
module.exports = handler