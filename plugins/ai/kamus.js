// Migrated from plugins-foreign/rara-rewrite/rara-aiB-kamus.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-kamus.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-kamus.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/kamusai.js): kamus: kata + kode bahasa opsional (arg terakhir) -> arti, kelas kata, contoh, sinonim, terjemahan, varian regional. Referensi memakai provider ikyy_gemini dengan key bot (tidak disalin) — di sini AI umum.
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
  name: 'kamusai',
  alias: ['aikamus', 'kamusaif', 'kamu', 'aika', 'km'],
  category: 'ai',
  description: 'Kamus AI: arti kata, contoh, sinonim & terjemahan',
  usage: '.kamusai <kata> [bahasa]'
}

const LANGS = new Set('en id jv su ar ja ko zh fr de es pt it nl ru hi th vi ms tl'.split(' '))

async function handler(m, { text, usedPrefix }) {
  const prefix = usedPrefix || '.'
  const raw = queryOf(m, text)
  if (!raw || raw.length < 2) {
    return m.reply('📖 *Kamus AI*\n\nArti kata, contoh, sinonim & terjemahan.\n\nCara pakai: ' + prefix + 'kamusai <kata> [bahasa]\nContoh: ' + prefix + 'kamusai rumah en\n\nBahasa opsional: en, jv, ar, ja, ko, dll.')
  }
  const parts = raw.split(/\s+/)
  let word = raw, target = 'en'
  const last = (parts[parts.length - 1] || '').toLowerCase()
  if (parts.length >= 2 && LANGS.has(last)) { target = last; word = parts.slice(0, -1).join(' ') }
  try {
    const system = 'Kamu kamus Bahasa Indonesia yang akurat. Jawab HANYA dalam format berikut, tanpa tambahan lain:\nArti: <definisi singkat, Bahasa Indonesia>\nKelas: <kelas kata>\nContoh: <1 contoh kalimat>\nSinonim: <sinonim dipisah koma, atau ->\nTerjemahan: <terjemahan ke bahasa kode "' + target + '" + 1 contoh kalimat terjemahan>\nVarian: <varian regional atau ->'
    const ans = await askAI(system, 'Kata: ' + word)
    const lines = ans.split('\n').slice(0, 12).join('\n')
    return m.reply('🔍 *' + word + '*\n\n' + lines + '\n\nKetik ' + prefix + 'kamusai <kata> untuk kata lain.')
  } catch (e) {
    return m.reply(aiFailText(e))
  }
}

handler.command = ['kamusai', 'aikamus', 'kamusaif', 'aika', 'kamu', 'km']
handler.help = ['kamusai <kata> [bahasa]']
handler.tags = ['ai']

module.exports = handler