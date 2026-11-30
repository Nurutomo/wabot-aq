// Migrated from plugins-foreign/rara-rewrite/rara-aiA2-vision.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA2-vision.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA2-vision.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/ai-ocr.js, aianalyze.js, aicaption.js): analisis
// gambar dengan AI — ai-ocr mengekstrak teks dari gambar, aianalyze menjawab
// pertanyaan tentang gambar, aicaption membuat caption Instagram dari foto.
// Referensi memakai OpenAI vision / Puter dengan apiKey; rewrite ini memakai
// rantai vision keyless terverifikasi (imageprompt.org mendeskripsikan gambar,
// lalu Pollinations/free.ai menjawab dari deskripsi itu).
// Backend: vision via imageprompt.org (keyless) -> fallback Kyio nvidia-vision
// (api.kyio.web.id, keyless, terverifikasi live 2026-11-29) -> teks via free.ai
// (qwen7b) -> Pollinations OpenAI-compatible (openai). imageprompt.org membatasi
// per IP ("Rate limit exceeded" 401) sehingga fallback Kyio dipakai saat itu terjadi.
// Pollinations 'openai' TIDAK mendukung input gambar (400) — bukan fallback vision.
// Keterbatasan jujur: ai-ocr di sini best-effort — deskripsi gambar bukan OCR
// piksel-per-piksel, jadi teks kecil/rapat bisa tidak terbaca sempurna.
// State: tidak ada (stateless).
const axios = require('axios')

const POLL_CHAT = 'https://text.pollinations.ai/openai'
const FREEAI_CHAT = 'https://api.free.ai/v1/chat/'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const DEF_TIMEOUT = 90000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function aiEnabled() {
  const g = globalThis.__raraAiB || (globalThis.__raraAiB = { enabled: true })
  return g.enabled !== false
}

class AiError extends Error {
  constructor(code, msg) { super(msg || code); this.code = code }
}

// Tanya AI teks (keyless): free.ai dulu, lalu Pollinations OpenAI-compatible.
async function askAI(system, user, opts = {}) {
  if (!aiEnabled()) throw new AiError('AI_OFF', 'Fitur AI sedang dimatikan owner. Coba lagi nanti.')
  const prompt = String(user || '').slice(0, 4000)
  let lastErr = null
  try {
    const r = await axios.post(FREEAI_CHAT, { model: 'qwen7b', stream: false, max_tokens: opts.maxTokens || 1200, lang: 'id', messages: [{ role: 'system', content: system || 'Kamu asisten AI yang membantu dalam bahasa Indonesia.' }, { role: 'user', content: prompt }] }, { headers: { 'content-type': 'application/json', origin: 'https://free.ai', 'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Mobile Safari/537.36', accept: '*/*' }, timeout: 60000, validateStatus: () => true })
    const c = r.data?.choices?.[0]?.message?.content?.trim()
    if (r.status === 200 && c) return c
    lastErr = new Error('free.ai HTTP ' + r.status)
  } catch (e) { lastErr = e }
  await sleep(1500)
  try {
    const r = await axios.post(POLL_CHAT, { model: 'openai', messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }], temperature: opts.temperature ?? 0.7, max_tokens: opts.maxTokens || 1200 }, { timeout: DEF_TIMEOUT, headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, validateStatus: () => true })
    const body = r.data || {}
    if (r.status === 402 || /FREE_LIMIT|limit reached/i.test(JSON.stringify(body).slice(0, 300))) throw new AiError('AI_LIMIT', 'AI gratis lagi dibatasi (1 balasan / 45 detik per server). Tunggu sebentar lalu coba lagi.')
    const c = body?.choices?.[0]?.message?.content?.trim()
    if (r.status === 200 && c) return c
    lastErr = new Error('pollinations HTTP ' + r.status)
  } catch (e) { if (e instanceof AiError) throw e; lastErr = e }
  await sleep(1500)
  const r = await axios.get('https://text.pollinations.ai/' + encodeURIComponent((system ? system + '\n\n' : '') + prompt), { params: { model: 'openai' }, timeout: DEF_TIMEOUT, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const t = typeof r.data === 'string' ? r.data.trim() : ''
  if (r.status === 200 && t) return t
  throw new AiError('AI_FAIL', 'AI sedang tidak bisa dihubungi (' + String(lastErr?.message || 'error').slice(0, 120) + ')')
}

function aiFailText(e) {
  if (e instanceof AiError) return '❌ ' + e.message
  return '❌ Gagal: ' + String(e?.message || e).slice(0, 200)
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))

async function quotedImageBuffer(m, text) {
  const urlMatch = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/i)
  if (urlMatch) {
    const r = await axios.get(urlMatch[0], { responseType: 'arraybuffer', timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (r.status === 200 && Buffer.from(r.data).length > 1000) return { buf: Buffer.from(r.data), mime: String(r.headers?.['content-type'] || 'image/jpeg').split(';')[0] }
    return null
  }
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const buf = await q.download()
    if (buf && buf.length > 1000) return { buf, mime: 'image/jpeg' }
  }
  return null
}

async function uploadUguu(buffer, filename = 'image.jpg') {
  const fd = new FormData()
  fd.append('files[]', new Blob([buffer]), filename)
  const r = await axios.post('https://uguu.se/upload.php', fd, { timeout: 60000, validateStatus: () => true })
  const url = r.data?.files?.[0]?.url
  if (r.status !== 200 || !url) throw new Error('upload gambar gagal (HTTP ' + r.status + ')')
  return url
}

// Deskripsikan gambar: imageprompt.org dulu, fallback Kyio nvidia-vision
// (butuh URL publik -> unggah dulu ke uguu.se). Keduanya keyless & terverifikasi live.
async function describeImage(buf, mime = 'image/jpeg') {
  let lastErr = null
  try {
    const r = await axios.post('https://imageprompt.org/api/ai/prompts/image', { base64Url: `data:${mime};base64,${buf.toString('base64')}`, imageModelId: 0, language: 'en' }, { headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 (Linux; Android 10)', Origin: 'https://imageprompt.org', Referer: 'https://imageprompt.org/image-to-prompt' }, timeout: 90000, validateStatus: () => true })
    const desc = r.data?.prompt || r.data?.data?.prompt || r.data?.result
    if (r.status === 200 && typeof desc === 'string' && desc.trim()) return desc.trim()
    lastErr = new Error('imageprompt HTTP ' + r.status)
  } catch (e) { lastErr = e }
  await sleep(1500)
  try {
    const url = await uploadUguu(buf, 'foto.jpg')
    const r = await axios.get('https://api.kyio.web.id/api/v2/ai/nvidia-vision', { params: { url }, timeout: 90000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const ans = r.data?.result?.answer || r.data?.result?.result || (typeof r.data?.result === 'string' ? r.data.result : '')
    if (r.status === 200 && typeof ans === 'string' && ans.trim() && !/tidak dapat melihat/i.test(ans)) return ans.trim()
    lastErr = new Error('kyio nvidia-vision kosong (HTTP ' + r.status + ')')
  } catch (e) { lastErr = e }
  throw new Error('vision gagal (' + String(lastErr?.message || 'error').slice(0, 120) + '). imageprompt.org sedang membatasi (rate limit) dan fallback Kyio tidak merespons.')
}

const config = {
  name: 'ai-vision',
  alias: ['ai-ocr', 'aianalyze', 'aicaption', 'aian', 'cpt'],
  category: 'ai',
  description: 'Analisis gambar AI: ekstrak teks (ai-ocr), analisis gambar (aianalyze), caption Instagram (aicaption)',
  usage: '.ai-ocr (balas foto) | .aianalyze [pertanyaan] (balas foto) | .aicaption [tema] (balas foto)'
}

async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aian': 'aianalyze', 'cpt': 'aicaption' };
  command = _ALIASMAP[command] || command;
  let cmd = String(m.command || command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)

  if (cmd === 'ai-ocr') {
    try {
      const img = await quotedImageBuffer(m, q)
      if (!img) return m.reply('🔤 *AI OCR*\n\nBalas sebuah foto berisi teks dengan perintah ini, atau sertakan link gambar:\n`' + prefix + 'ai-ocr` (balas foto)\n\n_Hasil best-effort: deskripsi gambar dipakai untuk membaca teks, jadi teks kecil/rapat bisa tidak terbaca sempurna._')
      const desc = await describeImage(img.buf, img.mime)
      const out = await askAI('Kamu asisten OCR. Berdasarkan deskripsi gambar berikut, tulis SEMUA teks yang terlihat di gambar, setepat mungkin, dalam urutan baca yang wajar. Jangan menambahkan teks yang tidak ada. Bila sebagian teks tidak jelas, tulis [tidak jelas].', 'Deskripsi gambar (bahasa Inggris):\n' + desc, { temperature: 0.2 })
      return m.reply('🔤 *Hasil OCR*\n\n' + out + '\n\n_Best-effort: periksa ulang teks penting sebelum dipakai._')
    } catch (e) { return m.reply(aiFailText(e)) }
  }

  if (cmd === 'aianalyze') {
    try {
      const img = await quotedImageBuffer(m, q)
      if (!img) return m.reply('🔎 *AI Analyze*\n\nBalas sebuah gambar dengan perintah ini:\n`' + prefix + 'aianalyze apa isi gambar ini?`\n\nBisa juga sertakan link gambar langsung.')
      const desc = await describeImage(img.buf, img.mime)
      const question = q.replace(/https?:\/\/\S+/g, '').trim() || 'Jelaskan isi gambar ini secara detail.'
      const out = await askAI('Kamu asisten vision. Jawab pertanyaan pengguna berdasarkan deskripsi gambar yang diberikan, dalam bahasa Indonesia. Jangan mengarang detail yang tidak ada di deskripsi.', 'Deskripsi gambar (bahasa Inggris):\n' + desc + '\n\nPertanyaan: ' + question)
      return m.reply('🔎 *AI Analyze*\n\n' + out)
    } catch (e) { return m.reply(aiFailText(e)) }
  }

  if (cmd === 'aicaption') {
    try {
      const img = await quotedImageBuffer(m, q)
      if (!img) return m.reply('📸 *AI Caption*\n\nBalas sebuah foto dengan perintah ini untuk dibuatkan caption Instagram:\n`' + prefix + 'aicaption liburan di pantai`\n\nBisa juga sertakan link gambar langsung.')
      const desc = await describeImage(img.buf, img.mime)
      const tema = q.replace(/https?:\/\/\S+/g, '').trim()
      const out = await askAI('Kamu social media specialist Instagram. Berdasarkan deskripsi foto berikut, buat 5 caption Instagram yang menarik dalam bahasa Indonesia (boleh campur sedikit Inggris), masing-masing dengan hashtag relevan.' + (tema ? ' Tema yang diminta: ' + tema + '.' : ''), 'Deskripsi foto (bahasa Inggris):\n' + desc)
      return m.reply('📸 *AI Caption — Instagram*\n\n' + out)
    } catch (e) { return m.reply(aiFailText(e)) }
  }
}

handler.command = ['ai-ocr', 'aianalyze', 'aicaption', 'aian', 'cpt']
handler.help = ['ai-ocr (balas foto)', 'aianalyze [pertanyaan] (balas foto)', 'aicaption [tema] (balas foto)']
handler.tags = ['ai']

module.exports = handler