// Migrated from plugins-foreign/rara-rewrite/rara-aiB-timewarp.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-timewarp.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-timewarp.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/aitimewarp.js): roleplay lintas waktu: one-shot .timewarp <era/tahun> <pertanyaan> (semua user) atau mode persistent .timewarp on <era> (owner saja, sesi per pengirim, .timewarp off/.timewarp status/.timewarp list). Era: tahun angka, "N tahun lalu/depan", preset (zaman batu, kolonial, orba, reformasi, 90an, masa depan, koloni mars, post-apokaliptik, custom bebas).
// Backend: Pollinations text (openai).
// CATATAN: mode persistent hanya berlaku lewat perintah .timewarp (bot tidak bisa mencegat pesan tanpa prefix — hook before tidak tersedia untuk plugin ini).
const axios = require('axios')

const POLL_CHAT = 'https://text.pollinations.ai/openai'
const POLL_IMG = 'https://image.pollinations.ai/prompt'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const DEF_TIMEOUT = 90000

function aiEnabled() {
  const g = globalThis.__raraAiB || (globalThis.__raraAiB = { enabled: true })
  return g.enabled !== false
}

function histStore() {
  if (!globalThis.__raraAiB_hist) globalThis.__raraAiB_hist = new Map()
  return globalThis.__raraAiB_hist
}
function pushHist(sender, role, text) {
  try {
    const store = histStore()
    const arr = store.get(sender) || []
    arr.push({ role, text: String(text || '').slice(0, 1500) })
    while (arr.length > 20) arr.shift()
    store.set(sender, arr)
  } catch {}
}
function getHist(sender) {
  try { return (histStore().get(sender) || []).slice(-8) } catch { return [] }
}

class AiError extends Error {
  constructor(code, msg) { super(msg || code); this.code = code }
}

// Tanya AI teks (Pollinations, tanpa key). system = instruksi persona/format.
async function askAI(system, user, opts = {}) {
  if (!aiEnabled()) throw new AiError('AI_OFF', 'Fitur AI sedang dimatikan owner. Coba lagi nanti.')
  let res
  try {
    res = await axios.post(POLL_CHAT, {
      model: 'openai',
      messages: [
        ...(system ? [{ role: 'system', content: system }] : []),
        { role: 'user', content: String(user || '').slice(0, 4000) }
      ],
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens || 1200
    }, { timeout: DEF_TIMEOUT, headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, validateStatus: () => true })
  } catch (e) {
    throw new AiError('AI_FAIL', 'AI tidak bisa dihubungi (' + String(e?.message || e).slice(0, 120) + ')')
  }
  const body = res.data || {}
  if (res.status === 402 || /FREE_LIMIT|limit reached/i.test(JSON.stringify(body).slice(0, 300))) {
    throw new AiError('AI_LIMIT', 'AI gratis lagi dibatasi (1 balasan / 45 detik per server). Tunggu sebentar lalu coba lagi.')
  }
  if (res.status >= 400) throw new AiError('AI_FAIL', 'AI menolak permintaan (HTTP ' + res.status + ')')
  const out = body?.choices?.[0]?.message?.content
  if (typeof out === 'string' && out.trim()) return out.trim()
  if (typeof body === 'string' && body.trim()) return body.trim()
  throw new AiError('AI_EMPTY', 'AI tidak memberikan jawaban. Coba lagi.')
}

function aiFailText(e) {
  if (e instanceof AiError) return '\u274C ' + e.message
  return '\u274C Gagal: ' + String(e?.message || e).slice(0, 200)
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))

function extractJson(raw) {
  const t = String(raw || '').replace(/```(json)?/gi, '')
  const a = t.indexOf('{'), b = t.lastIndexOf('}')
  if (a === -1 || b === -1 || b <= a) return null
  try { return JSON.parse(t.slice(a, b + 1)) } catch { return null }
}

const config = {
  name: 'aitimewarp',
  alias: ['timewarp', 'aiti', 'tmw'],
  category: 'ai',
  description: 'Ngobrol dari sudut pandang era lain (time-warp)',
  usage: '.timewarp <era> <pertanyaan> | on <era> | off | status | list'
}

const warpSessions = new Map() // sender -> { era, label, targetYear, active, startedAt, messageCount, systemPrompt }
const PRESETS = {
  'zaman batu': { era: 'past', label: 'Zaman Batu', targetYear: -10000 },
  'zaman kolonial': { era: 'past', label: 'Zaman Kolonial Belanda', targetYear: 1920 },
  'era colonial': { era: 'past', label: 'Era Kolonial', targetYear: 1920 },
  'era perang': { era: 'past', label: 'Era Perang Dunia', targetYear: 1942 },
  'zaman orba': { era: 'past', label: 'Zaman Orde Baru', targetYear: 1985 },
  'zaman reformasi': { era: 'past', label: 'Zaman Reformasi', targetYear: 1999 },
  'era 90an': { era: 'past', label: 'Era 90an', targetYear: 1995 },
  'era 2000an': { era: 'past', label: 'Era 2000an', targetYear: 2005 },
  'masa depan': { era: 'future', label: 'Masa Depan Jauh', targetYear: 2050 },
  'future utopia': { era: 'future', label: 'Future Utopia', targetYear: 2050 },
  'post apocalyptic': { era: 'future', label: 'Post-Apocalyptic', targetYear: 2080 },
  'post apokaliptik': { era: 'future', label: 'Post-Apokaliptik', targetYear: 2080 },
  'mars colony': { era: 'future', label: 'Koloni Mars', targetYear: 2070 },
  'koloni mars': { era: 'future', label: 'Koloni Mars', targetYear: 2070 }
}
function parseEra(input) {
  const s = String(input || '').trim()
  const now = new Date().getFullYear()
  const yearMatch = s.match(/^(\d{3,4})$/)
  if (yearMatch) {
    const year = parseInt(yearMatch[1], 10)
    return { era: year > now ? 'future' : 'past', label: 'Tahun ' + year, targetYear: year }
  }
  const rel = s.toLowerCase().match(/^(\d+)\s*tahun\s*(ke depan|kedepan|depan|lalu|yang lalu)$/)
  if (rel) {
    const n = parseInt(rel[1], 10)
    const future = /depan/.test(rel[2])
    const year = future ? now + n : now - n
    return { era: future ? 'future' : 'past', label: n + ' tahun ' + (future ? 'ke depan' : 'yang lalu') + ' (' + year + ')', targetYear: year }
  }
  const preset = PRESETS[s.toLowerCase()]
  if (preset) return preset
  return { era: 'custom', label: s, targetYear: null }
}
function buildTemporalPrompt(session, senderName) {
  const when = session.targetYear ? 'tahun ' + session.targetYear : session.label
  const dir = session.era === 'future' ? 'masa depan' : session.era === 'past' ? 'masa lalu' : 'dunia lain'
  return 'Kamu adalah seseorang yang hidup di ' + when + ' (' + dir + ', era: ' + session.label + '). Kamu sedang mengobrol dengan ' + senderName + ' dari masa kini. Jawablah seolah kamu benar-benar hidup di era itu: gunakan bahasa, sapaan, teknologi, dan referensi budaya yang sesuai era tersebut, dan tanggapi hal modern dengan rasa heran atau kagum yang wajar. Jangan keluar dari peran. Jawab dalam Bahasa Indonesia.'
}

async function handler(m, { text, usedPrefix , isOwner: __ctxisOwner, isROwner: __ctxisROwner, isAdmin: __ctxisAdmin, isBotAdmin: __ctxisBotAdmin}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || __ctxisOwner
  m.isROwner = m.isROwner || __ctxisROwner
  m.isAdmin = m.isAdmin || __ctxisAdmin
  m.isBotAdmin = m.isBotAdmin || __ctxisBotAdmin
  const prefix = usedPrefix || '.'
  const raw = queryOf(m, text)
  const sender = m.sender
  const isOwner = !!m.isOwner
  const parts = raw.split(/\s+/).filter(Boolean)
  const sub = (parts[0] || '').toLowerCase()

  if (sub === 'off' || sub === 'stop' || sub === 'keluar' || sub === 'exit') {
    if (!isOwner) return m.reply('Off hanya bisa dipakai owner.')
    const session = warpSessions.get(sender)
    if (!session || !session.active) return m.reply('Kamu tidak sedang dalam mode lintas waktu.')
    warpSessions.delete(sender)
    return m.reply('🌀 Mode lintas waktu dinonaktifkan.\n\nKamu kembali ke realitas normal.')
  }
  if (sub === 'status' || sub === 'info') {
    const session = warpSessions.get(sender)
    if (!session || !session.active) {
      return m.reply('🌀 *Time-Warp*\n\nStatus: TIDAK AKTIF — kamu lagi di realitas normal\n\n' + prefix + 'timewarp <tahun/era> <pertanyaan> — one-shot (semua user)\n' + prefix + 'timewarp on <tahun/era> — persistent (owner)\n\nContoh: ' + prefix + 'timewarp 2035 apa itu ikan koi?\n' + prefix + 'timewarp 1990 gimana sekolah dulu?')
    }
    const dur = Math.floor((Date.now() - session.startedAt) / 1000)
    return m.reply('🌀 *Time-Warp AKTIF*\n\nEra: ' + session.label + '\nTipe: ' + session.era.toUpperCase() + '\nPesan dalam mode: ' + session.messageCount + '\nDurasi: ' + Math.floor(dur / 60) + 'm ' + (dur % 60) + 's\n\nKetik ' + prefix + 'timewarp off untuk kembali normal')
  }
  if (sub === 'list' || sub === 'preset' || sub === 'era') {
    return m.reply([
      '🌀 *Time-Warp Preset*', '',
      'MASA DEPAN:', '  2035, 2050, 2100', '  5 tahun ke depan, 10 tahun ke depan', '  masa depan, koloni mars, post-apokaliptik', '',
      'MASA LALU:', '  1990, 2000, 1965', '  10 tahun lalu, 20 tahun lalu', '  zaman kolonial, era 90an, zaman orba', '  zaman reformasi, era perang', '',
      'CUSTOM: ketik bebas, contoh:',
      '  ' + prefix + 'timewarp dimensi paralel',
      '  ' + prefix + 'timewarp dunia sebelum perang'
    ].join('\n'))
  }
  if (sub === 'on' || sub === 'start' || sub === 'mulai') {
    if (!isOwner) return m.reply('Mode persistent (on) hanya untuk owner.')
    const eraInput = parts.slice(1).join(' ').trim()
    if (!eraInput) return m.reply('Format: ' + prefix + 'timewarp on <tahun/era>\nContoh: ' + prefix + 'timewarp on 2035')
    const parsed = parseEra(eraInput)
    const session = { era: parsed.era, label: parsed.label, targetYear: parsed.targetYear, active: true, startedAt: Date.now(), messageCount: 0, systemPrompt: '' }
    session.systemPrompt = buildTemporalPrompt(session, m.pushName || 'seseorang')
    warpSessions.set(sender, session)
    return m.reply('🌀 *Persistent mode AKTIF*\n\nEra: ' + parsed.label + '\nTipe: ' + parsed.era.toUpperCase() + '\n\nSelama mode aktif, kirim pertanyaan lewat `' + prefix + 'timewarp <pesan>` dan AI menjawab dari sudut pandang era itu.\nKetik `' + prefix + 'timewarp off` untuk kembali normal.')
  }
  if (!raw) {
    return m.reply('🌀 *Time-Warp* — ngobrol dari sudut pandang era lain.\n\nContoh: ' + prefix + 'timewarp 2035 apa itu ikan koi?\n' + prefix + 'timewarp 1990 gimana sekolah dulu?\n' + prefix + 'timewarp list — lihat era yang tersedia')
  }
  // ── one-shot atau lanjutan sesi persistent ──
  const session = warpSessions.get(sender)
  let eraInput = '', question = ''
  const first = parts[0] || ''
  if (/^\d{3,4}$/.test(first) || PRESETS[first.toLowerCase()] || /tahun/i.test(raw)) {
    // era = 1-3 kata pertama bila cocok pola; sisanya pertanyaan
    const mYear = raw.match(/^(\d{3,4})\s+(.+)$/)
    const mRel = raw.match(/^(\d+\s*tahun\s*(?:ke depan|kedepan|depan|lalu|yang lalu))\s+(.+)$/i)
    const low = raw.toLowerCase()
    const presetKey = Object.keys(PRESETS).find((k) => low.startsWith(k))
    if (mYear) { eraInput = mYear[1]; question = mYear[2] }
    else if (mRel) { eraInput = mRel[1]; question = mRel[3] }
    else if (presetKey) { eraInput = presetKey; question = raw.slice(presetKey.length).trim() }
    else { eraInput = first; question = parts.slice(1).join(' ') }
  }
  try {
    if (session && session.active) {
      session.messageCount++
      const q = question || raw
      const ans = await askAI(session.systemPrompt, q)
      return m.reply(ans)
    }
    if (!question) return m.reply('Format: ' + prefix + 'timewarp <tahun/era> <pertanyaan>\nContoh: ' + prefix + 'timewarp 2035 apa itu ikan koi?')
    const parsed = parseEra(eraInput)
    const sys = buildTemporalPrompt(parsed, m.pushName || 'seseorang')
    const ans = await askAI(sys, question)
    return m.reply(ans)
  } catch (e) {
    return m.reply(aiFailText(e))
  }
}

handler.command = ['aitimewarp', 'timewarp', 'aiti', 'tmw']
handler.help = ['timewarp <era> <pertanyaan>', 'timewarp on <era>', 'timewarp off', 'timewarp status', 'timewarp list']
handler.tags = ['ai']

module.exports = handler