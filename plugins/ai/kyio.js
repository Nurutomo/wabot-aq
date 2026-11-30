// Migrated from plugins-foreign/rara-rewrite/rara-aiA-kyio.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA-kyio.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA-kyio.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: 70 command .kyio* -> satu agregator publik api.kyio.web.id (free tier
// tanpa key, 10 RPM). Setiap command dites live dari VPS: 48 dipertahankan (42 HTTP 200 +
// 6 hidup dgn nama param berbeda + .kyioai payung), 22 di-DROP (18 endpoint 404, 2 premium
// 403: kyio deepseek/gemini, 1 butuh cookie: kyioyou, 1 TTS upstream rusak: geminitts). Fallback chat: free.ai bila 429.
// Implementasi ditulis dari nol: tabel endpoint + parser hasil generik.
const axios = require('axios')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const FREEAI_CHAT = 'https://api.free.ai/v1/chat/'
const FREEAI_HEADERS = { 'content-type': 'application/json', origin: 'https://free.ai', 'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Mobile Safari/537.36', accept: '*/*' }
const POLL_IMG = 'https://image.pollinations.ai/prompt/'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function aiChat(system, user, maxTokens = 900) {
  const prompt = String(user || '').trim()
  if (!prompt) throw new Error('teks kosong')
  let lastErr = null
  try {
    const r = await axios.post(FREEAI_CHAT, { model: 'qwen7b', stream: false, max_tokens: maxTokens, lang: 'id', messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }, { headers: FREEAI_HEADERS, timeout: 60000, validateStatus: () => true })
    const c = r.data?.choices?.[0]?.message?.content?.trim()
    if (r.status === 200 && c) return c
    lastErr = new Error('free.ai HTTP ' + r.status)
  } catch (e) { lastErr = e }
  await sleep(1200)
  try {
    const r = await axios.get('https://api.kyio.web.id/api/v2/ai/ai', { params: { q: system + '\n\n' + prompt }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const d = r.data?.result?.data ?? r.data?.result
    const t = typeof d === 'string' ? d.trim() : ''
    if (r.status === 200 && t) return t
    lastErr = new Error('kyio HTTP ' + r.status)
  } catch (e) { lastErr = e }
  await sleep(1200)
  try {
    const r = await axios.post('https://text.pollinations.ai/openai', { model: 'openai', messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 60000, validateStatus: () => true })
    const c = r.data?.choices?.[0]?.message?.content?.trim()
    if (r.status === 200 && c) return c
    lastErr = new Error('pollinations HTTP ' + r.status)
  } catch (e) { lastErr = e }
  await sleep(1200)
  const r = await axios.get('https://text.pollinations.ai/' + encodeURIComponent(system + '\n\nPertanyaan: ' + prompt), { params: { model: 'openai' }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const t = typeof r.data === 'string' ? r.data.trim() : ''
  if (r.status === 200 && t) return t
  throw new Error('AI sedang tidak bisa dihubungi (' + String(lastErr?.message || 'error').slice(0, 120) + ')')
}
async function fetchImage(url, timeoutMs = 90000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout: timeoutMs, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const ct = String(r.headers?.['content-type'] || '')
  if (r.status !== 200 || !ct.startsWith('image/')) throw new Error('server balas bukan gambar (HTTP ' + r.status + ', ' + ct + ')')
  const buf = Buffer.from(r.data)
  if (buf.length < 2048) throw new Error('gambar terlalu kecil, kemungkinan gagal')
  return buf
}
async function genImage(prompt, { image = '', width = 1024, height = 1024 } = {}) {
  let lastErr = null
  for (const model of ['flux', 'turbo']) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const q = new URLSearchParams({ model, width: String(width), height: String(height), nologo: 'true', seed: String(Math.floor(Math.random() * 100000)) })
        if (image) q.set('image', image)
        return await fetchImage(POLL_IMG + encodeURIComponent(prompt) + '?' + q.toString())
      } catch (e) { lastErr = e; await sleep(8000) }
    }
  }
  throw lastErr || new Error('gagal generate gambar')
}
async function uploadUguu(buffer, filename = 'image.jpg') {
  const fd = new FormData()
  fd.append('files[]', new Blob([buffer]), filename)
  const r = await axios.post('https://uguu.se/upload.php', fd, { timeout: 60000, validateStatus: () => true })
  const url = r.data?.files?.[0]?.url
  if (r.status !== 200 || !url) throw new Error('upload gambar gagal (HTTP ' + r.status + ')')
  return url
}
async function quotedImageUrl(m, text) {
  const urlMatch = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/i)
  if (urlMatch) return urlMatch[0]
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const buf = await q.download()
    if (buf && buf.length > 1000) return uploadUguu(buf, 'foto.jpg')
  }
  return null
}
async function describeImage(imageUrl) {
  const buf = await fetchImage(imageUrl, 60000)
  const mime = 'image/jpeg'
  const r = await axios.post('https://imageprompt.org/api/ai/prompts/image', { base64Url: `data:${mime};base64,${buf.toString('base64')}`, imageModelId: 0, language: 'en' }, { headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 (Linux; Android 10)', Origin: 'https://imageprompt.org', Referer: 'https://imageprompt.org/image-to-prompt' }, timeout: 60000, validateStatus: () => true })
  const d = r.data?.data?.prompt || r.data?.prompt || (typeof r.data === 'string' ? r.data : '')
  if (!d) throw new Error('imageprompt HTTP ' + r.status)
  return String(d).trim()
}
const isUrl = (s) => /^https?:\/\/\S+$/i.test(s || '')

const BASE = 'https://api.kyio.web.id'
const TABLE = [
  { cmd: 'kyioai', path: '/api/v2/ai/ai', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyioaibanana', path: '/api/v2/aibanana', method: 'GET', param: 'prompt', kind: 'image' },
  { cmd: 'kyioaichat', path: '/api/v2/ai/ai', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiochat', path: '/api/v2/ai/ch-at', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiochatai', path: '/api/v2/ai/chatai', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiochatgptanon', path: '/api/v2/chatgpt', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiodeepimage', path: '/api/v2/ai/deep-image', method: 'GET', param: 'prompt', kind: 'image' },
  { cmd: 'kyiodeepseekflash', path: '/api/v2/ai/deepseek-v4-flash', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiodeepseekv4', path: '/api/v2/ai/deepseek-v4', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiodeepsynth', path: '/api/v2/ai/deep-synthesizer', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiodotsai', path: '/api/v2/ai/dots-ai', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiodreemy', path: '/api/v2/ai/dreemy', method: 'POST', param: 'prompt', kind: 'image' },
  { cmd: 'kyioedubrain', path: '/api/v2/ai/edubrain', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiofelosearch', path: '/api/v2/felo', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiofelov2', path: '/api/v2/ai/felo-v2', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiofluxai', path: '/api/v2/ai/fluxai', method: 'GET', param: 'prompt', kind: 'image' },
  { cmd: 'kyiogeminichat', path: '/api/v2/ai/geminichat', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiogemma', path: '/api/v2/ai/google-gemma', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiogpt3', path: '/api/v2/ai/gpt3', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiogpt35', path: '/api/v2/ai/gpt35', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiogpt5', path: '/api/v2/ai/gpt-5', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiogpt5terra', path: '/api/v2/ai/gpt-5-6-terra', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiohalodoc', path: '/api/v2/ai/halodoc', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiokimi', path: '/api/v2/ai/kimi', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiolaguna', path: '/api/v2/ai/laguna', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiollmproxy', path: '/api/v2/ai/llmproxy', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiomagicstudio', path: '/api/v2/ai/magic-studio', method: 'GET', param: 'prompt', kind: 'image' },
  { cmd: 'kyiomimo', path: '/api/v2/ai/mimo', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiomimo25', path: '/api/v2/ai/mimo-v2-5', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiomimo25pro', path: '/api/v2/ai/mimo-v2-5-pro', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiominimax', path: '/api/v2/ai/minimax-m3', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiomuslimai', path: '/api/v2/muslimai', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyionanobanana', path: '/api/v2/ai/nanobanana', method: 'GET', param: 'prompt', kind: 'image' },
  { cmd: 'kyionemotron', path: '/api/v2/ai/nemotron-super', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyionvidia', path: '/api/v2/ai/nvidia', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyionvidiatranslate', path: '/api/v2/ai/nvidia-translate', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyionvidiavision', path: '/api/v2/ai/nvidia-vision', method: 'GET', param: 'url', kind: 'vision' },
  { cmd: 'kyioperplexity', path: '/api/v2/ai/perplexity-v2', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyioqwen', path: '/api/v2/ai/qwen-36', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyioqwenhermes', path: '/api/v2/ai/qwen-hermes', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyioremovebg', path: '/api/v2/removebg', method: 'POST', param: 'url', kind: 'removebg' },
  { cmd: 'kyioremovebg2', path: '/api/v2/removebg-v2', method: 'GET', param: 'url', kind: 'removebg' },
  { cmd: 'kyiosentiment', path: '/api/v2/ai/sentiment', method: 'GET', param: 'text', kind: 'text' },
  { cmd: 'kyiotalkai', path: '/api/v2/talkai', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyioturboseek', path: '/api/v2/ai/turboseek', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiotwentyfirst', path: '/api/v2/ai/twenty-first', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiouiprompt', path: '/api/v2/ai/ui-prompt', method: 'GET', param: 'q', kind: 'text' },
  { cmd: 'kyiovision', path: '/api/v2/ai/vision', method: 'GET', param: 'url', kind: 'vision' }
]
const ROW = Object.fromEntries(TABLE.map((r) => [r.cmd, r]))
const TEXT_KEYS = ['content', 'answer', 'response', 'text', 'result', 'output', 'message', 'translation', 'description', 'data']
function pickText(obj) {
  if (typeof obj === 'string') return obj.trim()
  if (!obj || typeof obj !== 'object') return ''
  for (const k of TEXT_KEYS) {
    const v = obj[k]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  for (const v of Object.values(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const t = pickText(v)
      if (t) return t
    }
  }
  return ''
}
function pickUrl(obj, keys) {
  if (typeof obj === 'string' && /^https?:\/\/\S+\.(?:png|jpe?g|webp)(?:\?\S*)?$/i.test(obj)) return obj
  if (typeof obj === 'string' && /^https?:\/\/\S+$/i.test(obj) && /pollinations/i.test(obj)) return obj
  if (!obj || typeof obj !== 'object') return ''
  for (const k of keys) {
    const v = obj[k]
    if (typeof v === 'string' && /^https?:\/\/\S+\.(?:png|jpe?g|webp|mp3|wav|ogg|m4a)(?:\?\S*)?$/i.test(v)) return v
    if (typeof v === 'string' && /^https?:\/\/\S+$/i.test(v) && /pollinations|image|audio|media|cdn|static/i.test(v)) return v
  }
  for (const v of Object.values(obj)) {
    if (v && typeof v === 'object') {
      const u = pickUrl(v, keys)
      if (u) return u
    }
  }
  return ''
}
async function callKyio(row, arg) {
  const params = { [row.param]: arg }
  const cfg = { timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true }
  let res
  if (row.method === 'POST') res = await axios.post(BASE + row.path, params, { ...cfg, responseType: 'arraybuffer' })
  else res = await axios.get(BASE + row.path, { ...cfg, params, responseType: 'arraybuffer' })
  const ct = String(res.headers?.['content-type'] || '')
  if (ct.startsWith('image/') || ct.startsWith('audio/')) return { binary: Buffer.from(res.data), ct }
  let body = null
  try { body = JSON.parse(Buffer.from(res.data).toString('utf-8')) } catch { body = null }
  if (res.status === 429) throw new Error('KYIO_RATE_LIMIT')
  if (res.status !== 200) {
    const msg = body?.error?.message || body?.message || ('Kyio HTTP ' + res.status)
    throw new Error(String(msg).slice(0, 160))
  }
  if (body?.status === false) throw new Error(String(body?.message || body?.error?.message || 'Kyio menolak permintaan').slice(0, 160))
  return { body: body?.result ?? body?.data ?? body }
}
async function handler(m, { sock: _sock, conn, text, command, usedPrefix }) {
  const sock = _sock || conn
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'k25': 'kyiomimo25', 'kai': 'kyiofluxai', 'kt5': 'kyiogpt5', 'ky': 'kyioaibanana', 'ky4': 'kyiodeepseekv4', 'ky5': 'kyiogpt35', 'kya': 'kyiogpt5terra', 'kyc': 'kyiochat', 'kych': 'kyiochatai', 'kyd': 'kyiodeepimage', 'kydb': 'kyioedubrain', 'kydp': 'kyiodeepseekflash', 'kydr': 'kyiodreemy', 'kydt': 'kyiodotsai', 'kye': 'kyionvidiatranslate', 'kyf': 'kyiofelosearch', 'kyfl': 'kyiofelov2', 'kyg': 'kyiogeminichat', 'kygm': 'kyiogemma', 'kygp': 'kyiogpt3', 'kyh': 'kyiodeepsynth', 'kyhl': 'kyiohalodoc', 'kyi': 'kyioaichat', 'kyin': 'kyionvidiavision', 'kyk': 'kyiokimi', 'kyl': 'kyiolaguna', 'kyll': 'kyiollmproxy', 'kym': 'kyiomagicstudio', 'kymm': 'kyiomimo', 'kymn': 'kyiominimax', 'kyms': 'kyiomuslimai', 'kyn': 'kyiochatgptanon', 'kynm': 'kyionemotron', 'kynn': 'kyionanobanana', 'kynv': 'kyionvidia', 'kyo': 'kyiomimo25pro', 'kyp': 'kyioperplexity', 'kypr': 'kyiouiprompt', 'kyq': 'kyioqwen', 'kyqw': 'kyioqwenhermes', 'kyr': 'kyioremovebg', 'kyrm': 'kyioremovebg2', 'kys': 'kyiosentiment', 'kyt': 'kyiotalkai', 'kytr': 'kyioturboseek', 'kytw': 'kyiotwentyfirst', 'kyv': 'kyiovision' };
  command = _ALIASMAP[command] || command;
  const row = ROW[command]
  if (!row) return m.reply('Command Kyio tidak dikenal.')
  const arg = (text || '').trim()
  try {
    if (row.kind === 'vision' || row.kind === 'removebg') {
      const img = await quotedImageUrl(m, text)
      if (!img) return m.reply(`Reply ke foto lalu ketik ${usedPrefix}${command}, atau sertakan link foto.`)
      const r = await callKyio(row, img)
      if (r.binary) {
        if (row.kind === 'removebg') return sock.sendMessage(m.chat, { image: r.binary, caption: '✂️ Background dihapus' }, { quoted: m })
        return m.reply('Gambar diterima tapi tidak ada deskripsi dari Kyio.')
      }
      const txt = pickText(r.body)
      if (!txt) throw new Error('Kyio tidak mengembalikan hasil')
      return m.reply(txt)
    }
    if (!arg) return m.reply(`Contoh: ${usedPrefix}${command} ${row.kind === 'image' ? '<prompt gambar>' : row.kind === 'audio' ? '[suara]|<teks>' : '<pertanyaan>'}`)
    const r = await callKyio(row, arg)
    if (r.binary) {
      if (row.kind === 'audio') return sock.sendMessage(m.chat, { audio: r.binary, mimetype: 'audio/mpeg', fileName: 'tts.mp3' }, { quoted: m })
      return sock.sendMessage(m.chat, { image: r.binary, caption: arg.slice(0, 200) }, { quoted: m })
    }
    if (row.kind === 'image') {
      const url = typeof r.body === 'string' ? r.body : pickUrl(r.body, ['imageUrl', 'image_url', 'url'])
      if (!url) throw new Error('Kyio tidak mengembalikan link gambar')
      const buf = await fetchImage(url)
      return sock.sendMessage(m.chat, { image: buf, caption: '🖼️ ' + arg.slice(0, 200) }, { quoted: m })
    }
    if (row.kind === 'audio') {
      const url = pickUrl(r.body, ['audioUrl', 'audio_url', 'url'])
      if (url) {
        const rr = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
        if (rr.status === 200) return sock.sendMessage(m.chat, { audio: Buffer.from(rr.data), mimetype: 'audio/mpeg', fileName: 'tts.mp3' }, { quoted: m })
      }
      const b64 = r.body?.audio || r.body?.data
      if (typeof b64 === 'string' && b64.length > 1000) {
        return sock.sendMessage(m.chat, { audio: Buffer.from(b64, 'base64'), mimetype: 'audio/mpeg', fileName: 'tts.mp3' }, { quoted: m })
      }
      const txt = pickText(r.body)
      if (txt) return m.reply(txt)
      throw new Error('Kyio TTS tidak mengembalikan audio')
    }
    if (command === 'kyiosentiment' && r.body && typeof r.body === 'object') {
      const b = r.body
      const prob = b.probability || {}
      return m.reply(`📊 Sentimen: *${b.sentiment || '-'}* (skor ${b.score ?? '-'})\n👍 Positif: ${prob.positive || '-'}\n👎 Negatif: ${prob.negative || '-'}`)
    }
    const txt = pickText(r.body)
    if (!txt) throw new Error('Kyio tidak mengembalikan jawaban')
    await m.reply(txt)
  } catch (e) {
    if (String(e?.message) === 'KYIO_RATE_LIMIT' && row.kind === 'text') {
      try {
        const ans = await aiChat('Kamu asisten AI. Jawab dalam bahasa Indonesia, singkat dan jelas.', arg)
        return m.reply(ans + '\n\n_(via cadangan — Kyio rate-limit 10/menit)_')
      } catch {}
      return m.reply('⏳ Kyio rate-limit (10/menit). Coba lagi sebentar.')
    }
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'kyioai',
  alias: ["kyioai", "kyioaibanana", "kyioaichat", "kyiochat", "kyiochatai", "kyiochatgptanon", "kyiodeepimage", "kyiodeepseekflash", "kyiodeepseekv4", "kyiodeepsynth", "kyiodotsai", "kyiodreemy", "kyioedubrain", "kyiofelosearch", "kyiofelov2", "kyiofluxai", "kyiogeminichat", "kyiogemma", "kyiogpt3", "kyiogpt35", "kyiogpt5", "kyiogpt5terra", "kyiohalodoc", "kyiokimi", "kyiolaguna", "kyiollmproxy", "kyiomagicstudio", "kyiomimo", "kyiomimo25", "kyiomimo25pro", "kyiominimax", "kyiomuslimai", "kyionanobanana", "kyionemotron", "kyionvidia", "kyionvidiatranslate", "kyionvidiavision", "kyioperplexity", "kyioqwen", "kyioqwenhermes", "kyioremovebg", "kyioremovebg2", "kyiosentiment", "kyiotalkai", "kyioturboseek", "kyiotwentyfirst", "kyiouiprompt", "kyiovision", "ky", "kyi", "kyc", "kych", "kyn", "kyd", "kydp", "ky4", "kyh", "kydt", "kydr", "kydb", "kyf", "kyfl", "kai", "kyg", "kygm", "kygp", "ky5", "kt5", "kya", "kyhl", "kyk", "kyl", "kyll", "kym", "kymm", "k25", "kyo", "kymn", "kyms", "kynn", "kynm", "kynv", "kye", "kyin", "kyp", "kyq", "kyqw", "kyr", "kyrm", "kys", "kyt", "kytr", "kytw", "kypr", "kyv"].filter((c) => c !== 'kyioai'),
  category: 'ai',
  description: 'Kyio AI — 48 command chat/gambar/vision/removebg (api.kyio.web.id, tanpa key)',
  usage: '.kyioai <pertanyaan> | .kyiofluxai <prompt gambar> | .kyioremovebg (reply foto)'
}
handler.command = ["kyioai", "kyioaibanana", "kyioaichat", "kyiochat", "kyiochatai", "kyiochatgptanon", "kyiodeepimage", "kyiodeepseekflash", "kyiodeepseekv4", "kyiodeepsynth", "kyiodotsai", "kyiodreemy", "kyioedubrain", "kyiofelosearch", "kyiofelov2", "kyiofluxai", "kyiogeminichat", "kyiogemma", "kyiogpt3", "kyiogpt35", "kyiogpt5", "kyiogpt5terra", "kyiohalodoc", "kyiokimi", "kyiolaguna", "kyiollmproxy", "kyiomagicstudio", "kyiomimo", "kyiomimo25", "kyiomimo25pro", "kyiominimax", "kyiomuslimai", "kyionanobanana", "kyionemotron", "kyionvidia", "kyionvidiatranslate", "kyionvidiavision", "kyioperplexity", "kyioqwen", "kyioqwenhermes", "kyioremovebg", "kyioremovebg2", "kyiosentiment", "kyiotalkai", "kyioturboseek", "kyiotwentyfirst", "kyiouiprompt", "kyiovision", "k25", "kai", "kt5", "ky", "ky4", "ky5", "kya", "kyc", "kych", "kyd", "kydb", "kydp", "kydr", "kydt", "kye", "kyf", "kyfl", "kyg", "kygm", "kygp", "kyh", "kyhl", "kyi", "kyin", "kyk", "kyl", "kyll", "kym", "kymm", "kymn", "kyms", "kyn", "kynm", "kynn", "kynv", "kyo", "kyp", "kypr", "kyq", "kyqw", "kyr", "kyrm", "kys", "kyt", "kytr", "kytw", "kyv"]
handler.help = ['kyioai <pertanyaan>', 'kyiofluxai <prompt gambar>', 'kyioremovebg (reply foto)', 'kyiovision (reply foto)']
handler.tags = ['ai']
module.exports = handler