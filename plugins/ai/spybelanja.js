// Migrated from plugins-foreign/rara-rewrite/rara-aiB-spybelanja.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-spybelanja.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-spybelanja.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/spybelanja.js): minta nama produk + harga (opsional) -> AI menilai harga pasar (range, verdict WORTH IT/MURAH/WAJAR/MAHAL/TUNGGU DISKON, analisis, tips, alternatif). Referensi juga bisa dari foto screenshot + pencarian web — foto butuh vision dan pencarian web tidak tersedia, jadi mode teks saja.
// Backend: Pollinations text (openai).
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
  name: 'spybelanja',
  alias: ['belanjaai', 'shopspy', 'spyb', 'blnj', 'shp'],
  category: 'ai',
  description: 'Cek harga pasar produk: worth it atau kemahalan?',
  usage: '.spybelanja <produk> [harga]'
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

// "makan siang 25rb" / "gaji 5jt" / "belanja 250.000" -> { amount, rest }
function parseMoney(raw) {
  const m = String(raw || '').match(/(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k\b)?/i)
  if (!m) return null
  let n = parseFloat(m[1].replace(',', '.'))
  const suf = (m[2] || '').toLowerCase()
  if (suf === 'jt' || suf === 'juta') n *= 1000000
  else if (suf === 'rb' || suf === 'ribu' || suf === 'k') n *= 1000
  else if (/[.,]/.test(m[1])) {
    // "25.000" / "25,000" = ribuan; "2,5" tanpa sufiks = 2.5 (biarkan)
    const parts = m[1].split(/[.,]/)
    if (parts.length === 2 && parts[1].length === 3) n = parseFloat(parts.join(''))
  }
  if (!Number.isFinite(n) || n <= 0) return null
  return { amount: Math.round(n), rest: String(raw || '').replace(m[0], ' ').replace(/\s+/g, ' ').trim() }
}

const VERDICTS = ['WORTH IT', 'MURAH', 'WAJAR', 'MAHAL', 'TUNGGU DISKON']
async function handler(m, { text, usedPrefix }) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  const __raraMt = (x) => String((x && x.mtype) || (x && x.type) || '')
  const __raraMm = (x) => String((x && x.msg && x.msg.mimetype) || (x && x.mimetype) || '')
  if (m.isImage === undefined) m.isImage = __raraMt(m).includes('image') || /^image\//.test(__raraMm(m))
  const prefix = usedPrefix || '.'
  if (isPhotoMsg(m)) return m.reply(VISION_NOTE + '\n\nKetik saja nama produknya, contoh: ' + prefix + 'spybelanja sepatu running 450rb')
  const raw = queryOf(m, text)
  if (!raw) {
    return m.reply('🛍️ *Spy Belanja* — cek harga produk sebelum beli.\n\nContoh: ' + prefix + 'spybelanja sepatu running 450rb\n' + prefix + 'spybelanja iphone 13 second\n\nAI akan menilai: range harga pasar, verdict, dan tips belanja.')
  }
  const money = parseMoney(raw)
  const produk = (money ? money.rest : raw).replace(/\bharga\b/gi, ' ').replace(/\s+/g, ' ').trim()
  if (!produk) return m.reply('Nama produknya apa? Contoh: ' + prefix + 'spybelanja sepatu running 450rb')
  try {
    const prompt = 'Kamu Shopping Spy — analis harga belanja Indonesia. Analisis harga untuk produk: "' + produk + '"\n' + (money ? 'Harga yang ditawarkan: Rp' + money.amount.toLocaleString('id-ID') + '\n' : 'Harga acuan: belum ada (hanya tanya harga pasar).\n') + '\nBalas HANYA JSON valid (tanpa penjelasan, tanpa markdown):\n{"hargaMin":angka,"hargaMax":angka,"verdict":"WORTH IT / MURAH / WAJAR / MAHAL / TUNGGU DISKON","analisis":"maksimal 3 kalimat","tips":"maksimal 2 kalimat","alternatif":"alternatif lebih hemat, 1 frasa singkat"}\n\nAturan: hargaMin & hargaMax = range harga pasar realistis di Indonesia (angka rupiah murni). Verdict: WORTH IT (harga <= pasar), MURAH (jauh di bawah pasar), WAJAR (pas), MAHAL (di atas pasar), TUNGGU DISKON (lebih baik tunggu diskon).'
    const rawAns = await askAI('Kamu analis harga pasar Indonesia. Jawab HANYA JSON valid sesuai skema yang diminta.', prompt, { maxTokens: 800 })
    const v = extractJson(rawAns)
    if (!v) throw new Error('AI menjawab di luar format. Coba lagi.')
    const verdict = VERDICTS.includes(String(v.verdict || '').toUpperCase()) ? String(v.verdict).toUpperCase() : 'WAJAR'
    const emoji = { 'WORTH IT': '✅', MURAH: '🎉', WAJAR: '⚖️', MAHAL: '⚠️', 'TUNGGU DISKON': '🕒' }[verdict]
    let msg = '🛍️ *' + produk + '*\n\n'
    if (money) msg += '💰 Harga ditawar: ' + rp(money.amount) + '\n'
    msg += '📊 Harga pasar: ' + rp(v.hargaMin) + ' – ' + rp(v.hargaMax) + '\n'
    msg += emoji + ' *Verdict: ' + verdict + '*\n\n'
    if (v.analisis) msg += String(v.analisis).slice(0, 400) + '\n\n'
    if (v.tips) msg += '💡 Tips: ' + String(v.tips).slice(0, 240) + '\n'
    if (v.alternatif) msg += '🔁 Alternatif: ' + String(v.alternatif).slice(0, 120)
    return m.reply(msg.trim())
  } catch (e) {
    return m.reply(aiFailText(e))
  }
}

handler.command = ['spybelanja', 'belanjaai', 'shopspy', 'blnj', 'shp', 'spyb']
handler.help = ['spybelanja <produk> [harga]']
handler.tags = ['ai']

module.exports = handler