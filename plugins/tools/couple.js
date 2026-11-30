// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-couple.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-couple.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-couple.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: pacaran (plugins/couple/dating.js) — lamar seseorang,
// target menjawab lewat .terima/.tolak (plugin lama bot, sudah ada di target);
// terimanikah/tolaknikah (acceptmarriage/rejectmarriage) — jawab lamaran nikah
// dari .nikah (plugin lama); soulmate (couple/soulmate.js) — kecocokan 2 nama;
// shipname (smart/shipname.js) — gabung 2 nama jadi nama kapal.
// Implementasi ditulis dari nol. Sesi lamaran memakai kunci global yang sama
// dengan plugin lama (global.jadianSessions / global.nikahSessions, kunci
// `${chat}_${targetJid}`) agar .terima/.tolak/.nikah lama tetap bisa menjawab.
const MEM = (globalThis.__raraOtherTools || (globalThis.__raraOtherTools = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherTools || typeof d.raraOtherTools !== 'object') d.raraOtherTools = {}
      return d.raraOtherTools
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
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const phone = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')
const nameOf = (m, jid) => (jid === m.sender ? (m.pushName || phone(jid)) : '@' + phone(jid))
function hashStr(s) {
  let h = 2166136261
  for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) }
  return Math.abs(h)
}
function pickTarget(m, ctx) {
  const men = Array.isArray(m.mentionedJid) ? m.mentionedJid : []
  if (men.length) return men[0]
  const q = m.quoted
  if (q && q.sender) return q.sender
  const mm = String(ctx.text || '').match(/@?(\d{8,16})/)
  if (mm) return mm[1] + '@s.whatsapp.net'
  return null
}

const config = {
  name: 'pacaran',
  alias: ['pacaran', 'terimanikah', 'tolaknikah', 'soulmate', 'shipname', 'pac', 'teri', 'tola', 'slmt', 'shi'],
  category: 'other',
  description: 'Pacaran & nikah (lamaran), soulmate, shipname',
  usage: '.pacaran @tag | .terimanikah @tag | .tolaknikah @tag | .soulmate nama1|nama2 | .shipname @a @b'
}

const SOULMATE_LINES = [
  'Kalian saling melengkapi — yang satu tenang, yang satu semangat.',
  'Ada chemistry yang kuat, tapi butuh komunikasi biar awet.',
  'Cocok banget! Sama-sama keras kepala, jadi saling ngertiin ya.',
  'Potensi besar, asal jangan gengsi buat minta maaf duluan.',
  'Hubungan ini butuh usaha ekstra, tapi hasilnya sepadan.'
]
const SHIP_TEMPLATES = [
  (a, b) => a.slice(0, Math.ceil(a.length / 2)) + b.slice(Math.floor(b.length / 2)),
  (a, b) => a.slice(0, 2) + b.slice(-3),
  (a, b) => b.slice(0, Math.ceil(b.length / 2)) + a.slice(Math.floor(a.length / 2))
]

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'pac': 'pacaran', 'shi': 'shipname', 'slmt': 'soulmate', 'teri': 'terimanikah', 'tola': 'tolaknikah' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')
  const s = store()
  if (!s.couples) s.couples = {}

  if (cmd === 'pacaran') {
    const target = pickTarget(m, ctx)
    if (!target) return m.reply('💘 *Pacaran*\n\nTag orang yang mau kamu tembak.\n\nContoh: ' + p + 'pacaran @teman')
    if (target === m.sender) return m.reply('💘 Tidak bisa menembak diri sendiri! 😅')
    if (String(target).includes('bot') || target === '0@s.whatsapp.net') return m.reply('💘 Bot tidak bisa pacaran! 🤖')
    if (!global.jadianSessions) global.jadianSessions = {}
    const key = `${m.chat}_${target}`
    if (global.jadianSessions[key]) return m.reply('💘 Sudah ada lamaran yang menunggu jawaban untuk orang ini.')
    if (s.couples[m.chat + '_' + m.sender] || s.couples[m.chat + '_' + target]) return m.reply('💘 Salah satu dari kalian sudah punya pasangan di chat ini.')
    global.jadianSessions[key] = { from: m.sender, to: target, chat: m.chat, createdAt: Date.now() }
    return m.reply('💘 *LAMARAN PACARAN*\n\n@' + phone(m.sender) + ' menyatakan perasaan ke @' + phone(target) + '!\n\n@' + phone(target) + ', jawab dengan:\n• ' + p + 'terima @' + phone(m.sender) + ' — menerima\n• ' + p + 'tolak @' + phone(m.sender) + ' — menolak', { mentions: [m.sender, target] })
  }

  if (cmd === 'terimanikah' || cmd === 'tolaknikah') {
    const from = pickTarget(m, ctx)
    if (!from) return m.reply('💍 *' + (cmd === 'terimanikah' ? 'Terima Nikah' : 'Tolak Nikah') + '*\n\nTag orang yang melamarmu.\n\nContoh: ' + p + cmd + ' @pelamar')
    if (!global.nikahSessions) global.nikahSessions = {}
    const key = `${m.chat}_${m.sender}`
    const sess = global.nikahSessions[key]
    if (!sess || sess.from !== from) return m.reply('💍 Tidak ada lamaran nikah dari @' + phone(from) + ' untukmu.')
    delete global.nikahSessions[key]
    if (cmd === 'terimanikah') {
      s.couples[m.chat + '_' + from] = { a: from, b: m.sender, marriedAt: Date.now() }
      s.couples[m.chat + '_' + m.sender] = { a: from, b: m.sender, marriedAt: Date.now() }
      saveDb()
      return m.reply('💍🎉 *SAH! MEREKA MENIKAH!*\n\n@' + phone(from) + ' ❤️ @' + phone(m.sender) + '\n\nSelamat menempuh hidup baru! Semoga langgeng sampai kakek-nenek. 🥂', { mentions: [from, m.sender] })
    }
    return m.reply('💔 @' + phone(m.sender) + ' menolak lamaran nikah dari @' + phone(from) + '.\n\nTetap semangat, jodoh pasti bertemu. 💪', { mentions: [from, m.sender] })
  }

  if (cmd === 'soulmate') {
    const parts = text.split('|').map((x) => esc(x)).filter(Boolean)
    if (parts.length < 2) return m.reply('💞 *Soulmate*\n\nFormat: ' + p + 'soulmate nama1 | nama2\n\nContoh: ' + p + 'soulmate Budi | Ani')
    const [n1, n2] = parts
    const pct = 35 + (hashStr(n1.toLowerCase() + '|' + n2.toLowerCase()) % 64)
    const label = pct >= 85 ? 'JODOH SEJATI 💖' : pct >= 65 ? 'Sangat Cocok 💕' : pct >= 50 ? 'Lumayan Cocok 💗' : 'Butuh Perjuangan 💛'
    const line = SOULMATE_LINES[hashStr(n1 + n2) % SOULMATE_LINES.length]
    return m.reply('💞 *Soulmate: ' + n1 + ' ❤️ ' + n2 + '*\n\nKecocokan: *' + pct + '%* — ' + label + '\n' + line + '\n\n_Hanya untuk hiburan._')
  }

  if (cmd === 'shipname') {
    const men = Array.isArray(m.mentionedJid) ? m.mentionedJid : []
    let a, b
    if (men.length >= 2) { a = nameOf(m, men[0]).replace('@', ''); b = nameOf(m, men[1]).replace('@', '') }
    else {
      const parts = text.split(/[\s|,]+/).filter(Boolean)
      if (parts.length < 2) return m.reply('🚢 *Ship Name*\n\nTag 2 orang atau tulis 2 nama.\n\nContoh: ' + p + 'shipname @user1 @user2\natau: ' + p + 'shipname Budi Ani')
      ;[a, b] = parts
    }
    const fn = SHIP_TEMPLATES[hashStr(a + b) % SHIP_TEMPLATES.length]
    const ship = fn(a, b)
    const pct = 40 + (hashStr(a.toLowerCase() + b.toLowerCase()) % 58)
    return m.reply('🚢 *Ship Name*\n\n' + a + ' + ' + b + ' = *' + ship + '*\nKecocokan kapal: ' + pct + '%\n\n_Hanya untuk hiburan._')
  }

  return m.reply('💘 *Couple*\n\n' + p + 'pacaran @tag — lamar seseorang\n' + p + 'terimanikah @tag — terima lamaran nikah\n' + p + 'tolaknikah @tag — tolak lamaran nikah\n' + p + 'soulmate nama1 | nama2 — cek kecocokan\n' + p + 'shipname @a @b — gabung 2 nama')
}

handler.command = ['pacaran', 'terimanikah', 'tolaknikah', 'soulmate', 'shipname', 'pac', 'shi', 'slmt', 'teri', 'tola']
handler.help = ['pacaran @tag', 'terimanikah @tag', 'tolaknikah @tag', 'soulmate nama1|nama2', 'shipname @a @b']
handler.tags = ['other']
module.exports = handler