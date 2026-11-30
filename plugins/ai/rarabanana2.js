// Migrated from plugins-foreign/rara-rewrite/rara-aiB-rarabanana2.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-rarabanana2.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-rarabanana2.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai-image/rarabanana2.js): teks -> gambar gaya Flux; referensi memakai api.yuulabs.web.id flux-img (404 nginx — host mati) — di sini pollinations image dengan model flux.
// Backend: image.pollinations.ai (keyless, terverifikasi live dari VPS).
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
  name: 'rarabanana2',
  alias: ['novabanana2', 'rr', 'nova'],
  category: 'ai',
  description: 'AI Image gaya Flux — teks jadi gambar',
  usage: '.rarabanana2 <deskripsi gambar> [rasio]'
}

async function fetchImage(prompt, ratio) {
  const dims = { '1:1': [1024, 1024], '16:9': [1280, 720], '9:16': [720, 1280], '4:3': [1024, 768] }[ratio || '1:1'] || [1024, 1024]
  const url = POLL_IMG + '/' + encodeURIComponent(prompt) + '?width=' + dims[0] + '&height=' + dims[1] + '&nologo=true&seed=' + Math.floor(Math.random() * 1000000)
  let res
  try {
    res = await axios.get(url, { responseType: 'arraybuffer', timeout: 120000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  } catch (e) {
    throw new Error('Server gambar tidak bisa dihubungi (' + String(e?.message || e).slice(0, 100) + ')')
  }
  if (res.status >= 400) throw new Error('Server gambar menolak (HTTP ' + res.status + ')')
  const type = String(res.headers?.['content-type'] || '').toLowerCase()
  const buf = Buffer.from(res.data || [])
  const head = buf.subarray(0, 200).toString('utf8').trimStart().toLowerCase()
  if (/text\/html/.test(type) || head.startsWith('<!doctype html') || head.startsWith('<html')) {
    throw new Error('server mengembalikan halaman web, bukan gambar')
  }
  if (buf.length < 2000) throw new Error('gambar yang diterima terlalu kecil/tidak valid')
  return buf
}
function parseRatio(raw) {
  const m = String(raw || '').match(/\b(1:1|16:9|9:16|4:3)\b/)
  const ratio = m ? m[1] : '1:1'
  return { ratio, prompt: String(raw || '').replace(/\b(1:1|16:9|9:16|4:3)\b/g, ' ').replace(/\s+/g, ' ').trim() }
}

async function handler(m, { sock: _sock, conn, text, usedPrefix }) {
  const sock = _sock || conn
  const prefix = usedPrefix || '.'
  const raw = queryOf(m, text)
  if (!raw) {
    return m.reply('🎨 *' + "Rara Banana 2" + '*\n\n' + "Tulis deskripsi gambar yang mau dibuat. Rasio opsional: 1:1, 16:9, 9:16, 4:3." + '\n\nContoh: ' + prefix + "rarabanana2 kucing memakai kacamata hitam di pantai")
  }
  const { ratio, prompt } = parseRatio(raw)
  if (!prompt) return m.reply('Tulis deskripsi gambarnya dulu. Contoh: ' + prefix + "rarabanana2 kucing memakai kacamata hitam di pantai")
  try {
    const buf = await fetchImage(prompt, ratio)
    await sock.sendMessage(m.chat, { image: buf, caption: '🎨 Prompt: *' + prompt.slice(0, 200) + '*' }, { quoted: m })
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['rarabanana2', 'novabanana2', 'nova', 'rr']
handler.help = ['rarabanana2 <deskripsi gambar>']
handler.tags = ['ai']

module.exports = handler