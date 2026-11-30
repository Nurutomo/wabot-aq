// Migrated from plugins-foreign/rara-rewrite/rara-aiB-mbti.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-mbti.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-mbti.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/personalityai.js): minta deskripsi diri -> AI menebak tipe MBTI + kekuatan, kelemahan, karir cocok, partner cocok, saran pengembangan.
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
  name: 'kepribadianai',
  alias: ['mbtiai', 'aikpribadian', 'kepr', 'aikp'],
  category: 'ai',
  description: 'AI analisis kepribadian MBTI dari deskripsi diri',
  usage: '.kepribadianai <deskripsi diri kamu>'
}

async function handler(m, { text, usedPrefix }) {
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)
  if (!q) {
    return m.reply("💡 Ceritain kepribadian kamu, nanti AI tebak MBTI-mu!\n\nContoh: .kepribadianai saya introvert, suka planning, overthinking\n.kepribadianai gampang bergaul, spontan, suka tantangan")
  }
  try {
    const ans = await askAI("Kamu analis kepribadian yang paham framework MBTI (Myers-Briggs). Jawab dalam Bahasa Indonesia, terstruktur dan mudah dibaca.", `Berdasarkan deskripsi ini: "${q}". Analisis kepribadian MBTI dengan format:
TIPE MBTI: [4 huruf]
KEKUATAN: [3 kekuatan utama]
KELEMAHAN: [3 kelemahan]
KARIR COCOK: [3 rekomendasi karir]
PARTNER COCOK: [tipe MBTI yang cocok]
PENGEMBANGAN: [saran pengembangan diri]`)
    return m.reply(`Deskripsi: *${q}*

` + ans + "\n\n_Analisis AI untuk hiburan, bukan diagnosis psikologi._")
  } catch (e) {
    return m.reply(aiFailText(e))
  }
}

handler.command = ['kepribadianai', 'mbtiai', 'aikpribadian', 'aikp', 'kepr']
handler.help = ['kepribadianai <deskripsi diri>']
handler.tags = ['ai']

module.exports = handler