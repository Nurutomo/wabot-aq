// Migrated from plugins-foreign/rara-rewrite/rara-aiB-kalori.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-kalori.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-kalori.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/calories.js): minta nama makanan (teks) -> AI estimasi kalori per item + total (JSON) lalu masuk log harian; sub log/laporan/target/hapus/reset. Foto makanan: referensi memakai vision — tidak ada model vision keyless terverifikasi, jadi foto dijawab dengan penjelasan.
// Backend: Pollinations text (openai); penyimpanan global.db/fallback memori.
// Alias 'kalori' DIBUANG (bentrok: plugins/tools/kalori.js kalkulator BMR). Perintah akhir: caloriecounter, kkal.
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
  name: 'caloriecounter',
  alias: ['kkal', 'clr'],
  category: 'ai',
  description: 'Hitung kalori makanan + log harian',
  usage: '.caloriecounter <makanan> | log | laporan | target 2000 | hapus | reset'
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

const STORE_KEY = 'raraAiB_kalori'
function freshStore() { return { target: 2000, entries: [] } }
function guide(prefix) {
  return [
    '🔥 *Calorie Counter* — estimasi kalori makanan.', '',
    '▪ `' + prefix + 'caloriecounter nasi goreng` — estimasi + catat',
    '▪ `' + prefix + 'caloriecounter log` — catatan hari ini',
    '▪ `' + prefix + 'caloriecounter laporan` — rekap 7 hari',
    '▪ `' + prefix + 'caloriecounter target 2000` — set target harian',
    '▪ `' + prefix + 'caloriecounter hapus` — hapus entri terakhir',
    '▪ `' + prefix + 'caloriecounter reset` — hapus semua log', '',
    '_Foto makanan belum didukung (butuh model vision)._'
  ].join('\n')
}
function todayEntries(store) {
  const today = new Date().toDateString()
  return store.entries.filter((e) => new Date(e.ts).toDateString() === today)
}

async function handler(m, { text, usedPrefix }) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  const __raraMt = (x) => String((x && x.mtype) || (x && x.type) || '')
  const __raraMm = (x) => String((x && x.msg && x.msg.mimetype) || (x && x.mimetype) || '')
  if (m.isImage === undefined) m.isImage = __raraMt(m).includes('image') || /^image\//.test(__raraMm(m))
  const prefix = usedPrefix || '.'
  if (isPhotoMsg(m)) return m.reply(VISION_NOTE + '\n\nKetik saja nama makanannya, contoh: ' + prefix + 'caloriecounter nasi goreng telur')
  const raw = queryOf(m, text)
  const store = loadStore(m.sender, STORE_KEY, freshStore)
  const args = raw.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  if (!raw) return m.reply(guide(prefix))
  if (sub === 'log' || sub === 'hari') {
    const list = todayEntries(store)
    const total = list.reduce((a, e) => a + e.total, 0)
    if (!list.length) return m.reply('Belum ada catatan makan hari ini.\nKetik `' + prefix + 'caloriecounter <makanan>` untuk mencatat.')
    const remaining = store.target - total
    let msg = '📋 *Log hari ini (target ' + store.target + ' kkal)*\n\n'
    msg += list.map((e, i) => (i + 1) + '. ' + e.name + ' — ' + e.total + ' kkal').join('\n')
    msg += '\n\n🔥 Total: *' + total + ' kkal* — sisa ' + Math.max(0, remaining) + ' kkal'
    if (remaining < 0) msg += '\n⚠️ Melebihi target ' + Math.abs(remaining) + ' kkal'
    return m.reply(msg)
  }
  if (sub === 'laporan' || sub === 'rekap') {
    const since = Date.now() - 7 * 86400000
    const list = store.entries.filter((e) => e.ts >= since)
    if (!list.length) return m.reply('Belum ada catatan 7 hari terakhir.')
    const byDay = {}
    for (const e of list) { const d = new Date(e.ts).toDateString(); byDay[d] = (byDay[d] || 0) + e.total }
    const total = list.reduce((a, e) => a + e.total, 0)
    let msg = '📊 *Laporan 7 hari*\n\nRata-rata: *' + Math.round(total / 7) + ' kkal/hari*\nTarget: ' + store.target + ' kkal/hari\n\n'
    msg += Object.entries(byDay).map(([d, v]) => '• ' + d + ': ' + v + ' kkal').join('\n')
    return m.reply(msg)
  }
  if (sub === 'target') {
    const n = parseInt(args[1] || '', 10)
    if (!Number.isFinite(n) || n < 500 || n > 10000) return m.reply('Format: ' + prefix + 'caloriecounter target 2000\n(target 500–10000 kkal)')
    store.target = n
    saveStore(m.sender, STORE_KEY, store)
    return m.reply('🎯 Target kalori harian diset: *' + n + ' kkal*')
  }
  if (sub === 'hapus' || sub === 'undo') {
    const last = store.entries.pop()
    if (!last) return m.reply('Tidak ada entri untuk dihapus.')
    saveStore(m.sender, STORE_KEY, store)
    return m.reply('🗑 Entri terakhir dihapus: *' + last.name + '* (' + last.total + ' kkal)')
  }
  if (sub === 'reset' || sub === 'bersih') {
    saveStore(m.sender, STORE_KEY, freshStore())
    return m.reply('🧹 Semua log kalori dihapus.')
  }
  // ── default: estimasi makanan dari teks ──
  try {
    const prompt = 'Estimasi kalori makanan berikut (porsi INDONESIA: nasi 200 kkal, ayam goreng 250 kkal, es teh manis 90 kkal, dst). Balas HANYA JSON valid:\n{"menu":[{"nama":"nama item","kalori":angka}],"total":angka,"catatan":"catatan singkat Bahasa Indonesia, maksimal 1 kalimat"}\n\nMakanan: "' + raw + '"'
    const rawAns = await askAI('Kamu ahli gizi Indonesia. Estimasi kalori realistis per porsi Indonesia. Jawab HANYA JSON valid sesuai skema.', prompt, { maxTokens: 800 })
    const est = extractJson(rawAns)
    if (!est || !Array.isArray(est.menu) || !est.menu.length || !est.total) throw new Error('AI menjawab di luar format. Coba lagi.')
    const total = Math.round(Number(est.total) || est.menu.reduce((a, x) => a + (Number(x.kalori) || 0), 0))
    const name = est.menu.map((x) => x.nama).join(', ').slice(0, 120) || raw
    store.entries.push({ name, total, ts: Date.now() })
    if (store.entries.length > 300) store.entries = store.entries.slice(-300)
    saveStore(m.sender, STORE_KEY, store)
    const todayTotal = todayEntries(store).reduce((a, e) => a + e.total, 0)
    const remaining = store.target - todayTotal
    let msg = '🍽️ *' + raw + '*\n\n'
    msg += est.menu.map((x) => '• ' + x.nama + ' — ' + Math.round(Number(x.kalori) || 0) + ' kkal').join('\n')
    msg += '\n\n🔥 *Total: ' + total + ' kkal*'
    if (est.catatan) msg += '\n💡 ' + String(est.catatan).slice(0, 200)
    msg += '\n\n📊 *Log hari ini:* sisa ' + Math.max(0, remaining) + ' kkal dari target ' + store.target + ' kkal'
    if (remaining < 0) msg += '\n⚠️ Melebihi target ' + Math.abs(remaining) + ' kkal'
    return m.reply(msg)
  } catch (e) {
    return m.reply(aiFailText(e))
  }
}

handler.command = ['caloriecounter', 'kkal', 'clr']
handler.help = ['caloriecounter <makanan>', 'caloriecounter log', 'caloriecounter target <angka>']
handler.tags = ['ai']

module.exports = handler