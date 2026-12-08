// Migrated from plugins-foreign/rara-rewrite/rara-aiB-coach.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-coach.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-coach.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/coach.js): pelatih fitness: mulai <goal> -> AI susun program mingguan (kardio/HIIT untuk turun berat, push-pull-legs untuk otot, campuran + mobility untuk sehat, 1-2 hari rest wajib); jadwal, done/check-in harian, progress (streak), reset. Foto badan: referensi memakai vision — tidak ada model vision keyless terverifikasi, jadi foto dijawab dengan penjelasan.
// Backend: Pollinations text (openai); penyimpanan global.db/fallback memori.
// 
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
  name: 'coach',
  alias: ['coachai', 'fitnes', 'coa'],
  category: 'ai',
  description: 'Pelatih fitness AI — program mingguan + check-in',
  usage: '.coach mulai <goal> | jadwal | done | progress | reset'
}

// Penyimpanan per-pengirim: pakai global.db (punya bot) bila tersedia, fallback memori proses.
const __memStores = new Map()
function loadStore(sender, key, fresh) {
  try {
    const u = globalThis.db?.data?.users?.[sender]
    if (u) {
      if (!u[key] || typeof u[key] !== 'object') u[key] = fresh()
      return u[key]
    }
  } catch {}
  if (!__memStores.has(sender + '|' + key)) __memStores.set(sender + '|' + key, fresh())
  return __memStores.get(sender + '|' + key)
}
function saveStore(sender, key, val) {
  try {
    const u = globalThis.db?.data?.users?.[sender]
    if (u) { u[key] = val; return }
  } catch {}
  __memStores.set(sender + '|' + key, val)
}
function isPhotoMsg(m) {
  if (m.isImage) return true
  const t = m.mtype || m.quoted?.mtype || ''
  if (/imageMessage/i.test(t)) return true
  const mt = m.quoted?.mimetype || m.msg?.mimetype || ''
  return /^image\//.test(mt)
}
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID')
const VISION_NOTE = '📷 Analisis foto belum tersedia di bot ini (butuh model vision tanpa key — belum ada yang terverifikasi). Untuk saat ini pakai teks saja ya.'

const STORE_KEY = 'raraAiB_coach'
function freshStore() { return { goal: '', program: '', done: [], startedAt: 0 } }
function dayStr(ts) { return new Date(ts).toISOString().slice(0, 10) }
function guide(prefix, store) {
  const lines = [
    '🏋️ *Coach AI* — pelatih fitness pribadimu.', '',
    '▪ `' + prefix + 'coach mulai turun berat badan`',
    '▪ `' + prefix + 'coach mulai naik otot`',
    '▪ `' + prefix + 'coach jadwal` — program mingguanmu',
    '▪ `' + prefix + 'coach done` — check-in latihan hari ini',
    '▪ `' + prefix + 'coach progress` — streak & konsistensi',
    '▪ `' + prefix + 'coach reset` — mulai dari awal'
  ]
  if (store?.program) lines.push('', 'Sesi aktif: ' + store.goal + ' — ketik `' + prefix + 'coach done` kalau sudah latihan hari ini.')
  else lines.push('', '_Kirim foto badan dulu biar programnya makin pas — fitur foto belum tersedia (butuh model vision), jadi mulai dari goal saja._')
  return lines.join('\n')
}

async function handler(m, { text, usedPrefix }) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  const __raraMt = (x) => String((x && x.mtype) || (x && x.type) || '')
  const __raraMm = (x) => String((x && x.msg && x.msg.mimetype) || (x && x.mimetype) || '')
  if (m.isImage === undefined) m.isImage = __raraMt(m).includes('image') || /^image\//.test(__raraMm(m))
  const prefix = usedPrefix || '.'
  if (isPhotoMsg(m)) return m.reply(VISION_NOTE + '\n\nMulai saja dari goal, contoh: ' + prefix + 'coach mulai turun berat badan')
  const raw = queryOf(m, text)
  const store = loadStore(m.sender, STORE_KEY, freshStore)
  const args = raw.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  if (!raw) return m.reply(guide(prefix, store))
  if (sub === 'mulai' || sub === 'start') {
    const goal = args.slice(1).join(' ').trim()
    if (!goal) return m.reply('Goal-nya apa?\n\nContoh: ' + prefix + 'coach mulai turun berat badan / naik otot / badan sehat')
    try {
      const prompt = 'Susun program fitness mingguan untuk goal: "' + goal + '". Aturan: sesuaikan dengan goal (turun berat = dominan kardio+HIIT; naik otot = split push/pull/legs; badan sehat = campuran + mobility). 1-2 hari rest/active recovery WAJIB ada. Format: Senin-Minggu, tiap hari 2-4 baris (latihan + durasi/set). Bahasa Indonesia, ringkas.'
      const program = await askAI('Kamu pelatih fitness bersertifikat. Susun program yang aman, realistis, dan progresif untuk pemula sampai menengah.', prompt, { maxTokens: 1500 })
      store.goal = goal
      store.program = program
      store.startedAt = Date.now()
      store.done = []
      saveStore(m.sender, STORE_KEY, store)
      return m.reply('🏋️ *Program: ' + goal + '*\n\n' + program + '\n\nKetik `' + prefix + 'coach done` tiap selesai latihan.')
    } catch (e) { return m.reply(aiFailText(e)) }
  }
  if (sub === 'jadwal') {
    if (!store.program) return m.reply('Belum ada program. Mulai dulu: ' + prefix + 'coach mulai <goal>')
    return m.reply('📅 *Jadwal — ' + store.goal + '*\n\n' + store.program)
  }
  if (sub === 'done' || sub === 'selesai' || sub === 'checkin') {
    if (!store.program) return m.reply('Belum ada program. Mulai dulu: ' + prefix + 'coach mulai <goal>')
    const today = dayStr(Date.now())
    if (store.done.includes(today)) return m.reply('✅ Hari ini sudah check-in. Istirahat cukup, besok lanjut lagi!')
    store.done.push(today)
    saveStore(m.sender, STORE_KEY, store)
    return m.reply('✅ *Check-in tersimpan!* Latihan hari ini selesai.\n\nTotal hari latihan: ' + store.done.length + ' hari. Pertahankan streak-nya!')
  }
  if (sub === 'progress') {
    if (!store.program) return m.reply('Belum ada program. Mulai dulu: ' + prefix + 'coach mulai <goal>')
    let streak = 0
    const d = new Date()
    const doneSet = new Set(store.done)
    while (doneSet.has(dayStr(d.getTime()))) { streak++; d.setDate(d.getDate() - 1) }
    const since = store.startedAt ? Math.floor((Date.now() - store.startedAt) / 86400000) + 1 : 0
    return m.reply('📈 *Progress — ' + store.goal + '*\n\nHari ke-' + since + ' program\nTotal latihan: ' + store.done.length + ' hari\nStreak: ' + streak + ' hari berturut-turut\n\n' + (streak >= 3 ? '🔥 Streak bagus, pertahankan!' : 'Semangat — check-in tiap habis latihan dengan `' + prefix + 'coach done`.'))
  }
  if (sub === 'reset') {
    saveStore(m.sender, STORE_KEY, freshStore())
    return m.reply('🧹 Program coach direset. Mulai lagi: ' + prefix + 'coach mulai <goal>')
  }
  // ── default: tanya seputar program/goal ──
  try {
    const ctx = store.program ? 'Program aktif user (' + store.goal + '):\n' + store.program.slice(0, 1500) + '\n\n' : ''
    const ans = await askAI('Kamu pelatih fitness yang suportif. Jawab singkat, praktis, dan aman (ingatkan pemanasan & jangan memaksakan diri bila ada nyeri). Bahasa Indonesia.', ctx + 'Pertanyaan: ' + raw)
    return m.reply(ans)
  } catch (e) { return m.reply(aiFailText(e)) }
}

handler.command = ['coach', 'coachai', 'fitnes', 'coa']
handler.help = ['coach mulai <goal>', 'coach jadwal', 'coach done', 'coach progress']
handler.tags = ['ai']

module.exports = handler