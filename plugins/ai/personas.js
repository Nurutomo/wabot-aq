// Migrated from plugins-foreign/rara-rewrite/rara-aiA2-personas.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA2-personas.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA2-personas.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/yuprav2.js, aivelynv2.js, aliceaiv2.js, allamv2.js,
// aoyov2.js, bardaiv2.js, blackboxv2.js, cegptv2.js, chataiv2.js, chatbotaiv2.js,
// chatewherev2.js, conciseaiv2.js, deepaixemoz.js, deepseekv2.js, deepseekv4flash.js):
// lima belas persona chat AI "v2", masing-masing satu perintah. Referensi memanggil
// situs/API pihak ketiga per persona; rewrite ini memakai satu backend keyless
// terverifikasi dengan persona (system prompt) berbeda per perintah, jadi perilaku
// ngobrolnya setara tanpa bergantung pada host pihak ketiga.
// Backend: teks via free.ai (qwen7b) -> Pollinations OpenAI-compatible (openai).
// Gambar (khusus aliceaiv2 "gambar:"): image.pollinations.ai.
// State: sesi chat in-memory per pengirim HANYA untuk deepseekv4flash (hilang saat
// restart); persona lain stateless. Tanpa pengumpulan kredensial.
const axios = require('axios')

const POLL_CHAT = 'https://text.pollinations.ai/openai'
const POLL_IMG = 'https://image.pollinations.ai/prompt'
const FREEAI_CHAT = 'https://api.free.ai/v1/chat/'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const DEF_TIMEOUT = 90000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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
    const messages = [...(system ? [{ role: 'system', content: system }] : []), ...(opts.history || []), { role: 'user', content: prompt }]
    const r = await axios.post(POLL_CHAT, { model: 'openai', messages, temperature: opts.temperature ?? 0.7, max_tokens: opts.maxTokens || 1200 }, { timeout: DEF_TIMEOUT, headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, validateStatus: () => true })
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

async function fetchImage(url, timeoutMs = 90000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout: timeoutMs, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const ct = String(r.headers?.['content-type'] || '')
  if (r.status !== 200 || !ct.startsWith('image/')) throw new Error('server balas bukan gambar (HTTP ' + r.status + ', ' + ct + ')')
  const buf = Buffer.from(r.data)
  if (buf.length < 2048) throw new Error('gambar terlalu kecil, kemungkinan gagal')
  return buf
}

async function genImage(prompt, { width = 1024, height = 1024 } = {}) {
  let lastErr = null
  for (const model of ['flux', 'turbo']) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const q = new URLSearchParams({ model, width: String(width), height: String(height), nologo: 'true', seed: String(Math.floor(Math.random() * 100000)) })
        return await fetchImage(POLL_IMG + encodeURIComponent(prompt) + '?' + q.toString())
      } catch (e) { lastErr = e; await sleep(8000) }
    }
  }
  throw lastErr || new Error('gagal generate gambar')
}

const PERSONAS = {
  yuprav2: { name: 'Yupra', system: 'Kamu Yupra, asisten AI yang ramah dan santai. Jawab dalam bahasa Indonesia yang natural dan sopan, seolah mengobrol dengan teman.', temp: 0.8 },
  yupraaiv2: { name: 'Yupra AI', system: 'Kamu Yupra AI, asisten AI yang ramah dan santai. Jawab dalam bahasa Indonesia yang natural dan sopan, seolah mengobrol dengan teman.', temp: 0.8 },
  aivelynv2: { name: 'Aivelyn', system: 'Kamu Aivelyn, asisten AI yang elegan, tenang, dan penuh perhatian. Jawab dengan bahasa Indonesia yang halus dan tertata.', temp: 0.7 },
  aliceaiv2: { name: 'Alice', system: 'Kamu Alice, asisten AI yang ceria, kreatif, dan ekspresif. Jawab dalam bahasa Indonesia dengan gaya yang hidup dan menyenangkan.', temp: 0.85, image: true },
  allamv2: { name: 'Allam', system: 'Kamu Allam, asisten AI yang cerdas dan to-the-point. Jawab langsung ke inti dengan bahasa Indonesia yang jelas.', temp: 0.5 },
  aoyov2: { name: 'Aoyo', system: 'Kamu Aoyo, asisten AI yang hangat dan bersahabat. Jawab dalam bahasa Indonesia dengan nada yang akrab dan mendukung.', temp: 0.8 },
  bardaiv2: { name: 'Bard', system: 'Kamu Bard, asisten AI yang berwawasan luas. Jawab dengan penjelasan yang rapi dan berbobot dalam bahasa Indonesia, beri contoh bila membantu.', temp: 0.7 },
  blackboxv2: { name: 'Blackbox', system: 'Kamu Blackbox, asisten AI untuk programmer. Jawab pertanyaan teknis secara akurat dan praktis dalam bahasa Indonesia; bila ada kode, tulis dalam blok kode.', temp: 0.4 },
  cegptv2: { name: 'C-GPT', system: 'Kamu C-GPT, asisten AI yang logis dan sistematis. Jawab dalam bahasa Indonesia dengan langkah yang teratur dan mudah diikuti.', temp: 0.5 },
  chataiv2: { name: 'ChatAI', system: 'Kamu ChatAI, asisten AI serbaguna yang ramah dan membantu. Jawab dalam bahasa Indonesia dengan jelas.', temp: 0.7 },
  chatbotaiv2: { name: 'ChatBot', system: 'Kamu ChatBot, asisten AI yang sopan dan sigap membantu apa saja. Jawab dalam bahasa Indonesia dengan singkat dan jelas.', temp: 0.7 },
  chatewherev2: { name: 'ChatEveryWhere', system: 'Kamu ChatEveryWhere, asisten AI yang bisa diajak mengobrol tentang apa saja. Jawab dalam bahasa Indonesia dengan gaya santai dan terbuka.', temp: 0.8 },
  conciseaiv2: { name: 'ConciseAI', system: 'Kamu ConciseAI, asisten AI yang menjawab SINGKAT, padat, dan langsung ke inti — maksimal 3-4 kalimat, kecuali pengguna meminta jawaban panjang. Jawab dalam bahasa Indonesia.', temp: 0.5 },
  deepaixemoz: { name: 'DeepAI', system: 'Kamu DeepAI, asisten AI yang menjawab secara mendalam dan bernalar. Jelaskan alasan di balik jawabanmu dengan bahasa Indonesia yang runtut.', temp: 0.6 },
  deepseekv2: { name: 'DeepSeek', system: 'Kamu DeepSeek, asisten AI yang berpikir mendalam. Uraikan penalaran singkat (maksimal 3 poin) sebelum jawaban akhir, dalam bahasa Indonesia.', temp: 0.6 },
  deepseekv4flash: { name: 'DeepSeek V4 Flash', system: 'Kamu DeepSeek V4 Flash, asisten AI yang berpikir cepat dan mendalam: beri penalaran singkat lalu jawaban akhir yang jelas, dalam bahasa Indonesia. Ingat konteks percakapan sebelumnya dengan pengguna ini.', temp: 0.6, history: true }
}

const config = {
  name: 'ai-personas',
  alias: [...Object.keys(PERSONAS), 'yu', 'yup', 'aive', 'ali', 'alla', 'bar', 'bl2', 'ceg', 'chtv', 'chtb', 'chtw', 'conc', 'dee', 'dp', 'dps'],
  category: 'ai',
  description: 'Persona chat AI v2: Yupra, Aivelyn, Alice, Allam, Aoyo, Bard, Blackbox, C-GPT, ChatAI, ChatBot, ChatEveryWhere, ConciseAI, DeepAI, DeepSeek',
  usage: '.yuprav2 <pesan> | .aivelynv2 <pesan> | .aliceaiv2 <pesan> | .aliceaiv2 gambar: <deskripsi> | .aliceaiv2 caption: <tema> | .deepseekv4flash <pesan> | ...'
}

async function handler(m, { text, command, usedPrefix, sock: _sock, conn }) {
  const sock = _sock || conn
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aive': 'aivelynv2', 'ali': 'aliceaiv2', 'alla': 'allamv2', 'bar': 'bardaiv2', 'bl2': 'blackboxv2', 'ceg': 'cegptv2', 'chtb': 'chatbotaiv2', 'chtv': 'chataiv2', 'chtw': 'chatewherev2', 'conc': 'conciseaiv2', 'dee': 'deepaixemoz', 'dp': 'deepseekv2', 'dps': 'deepseekv4flash', 'yu': 'yuprav2', 'yup': 'yupraaiv2' };
  command = _ALIASMAP[command] || command;
  let cmd = String(m.command || command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const p = PERSONAS[cmd]
  if (!p) return
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)
  const quoted = clean(m.quoted?.text || m.quoted?.caption || '')

  // Mode khusus Alice: gambar / caption TikTok.
  if (cmd === 'aliceaiv2' && /^gambar\s*:/i.test(q)) {
    const prompt = q.replace(/^gambar\s*:/i, '').trim()
    if (!prompt) return m.reply('🎨 *Alice — Gambar*\n\n`' + prefix + 'aliceaiv2 gambar: kucing oranye memakai topi`')
    try {
      const buf = await genImage(prompt)
      if (sock && typeof sock.sendMessage === 'function') {
        await sock.sendMessage(m.chat, { image: buf, caption: '🎨 *Alice:* ' + prompt.slice(0, 120) }, { quoted: m })
        return
      }
      return m.reply('🎨 Gambar berhasil dibuat (' + buf.length + ' byte), tapi tidak bisa dikirim dari sini.')
    } catch (e) { return m.reply(aiFailText(e)) }
  }
  if (cmd === 'aliceaiv2' && /^caption\s*:/i.test(q)) {
    const tema = q.replace(/^caption\s*:/i, '').trim()
    if (!tema) return m.reply('🎵 *Alice — Caption TikTok*\n\n`' + prefix + 'aliceaiv2 caption: liburan di pantai`')
    try {
      const out = await askAI('Kamu Alice, kreator konten TikTok. Buat 5 caption TikTok yang catchy untuk tema berikut, dalam bahasa Indonesia, masing-masing dengan hashtag relevan.', tema)
      return m.reply('🎵 *Alice — Caption TikTok*\n\n' + out)
    } catch (e) { return m.reply(aiFailText(e)) }
  }

  if (!q && !quoted) {
    return m.reply('🤖 *' + p.name + '*\n\nNgobrol dengan ' + p.name + ':\n`' + prefix + cmd + ' halo, apa kabar?`' + (cmd === 'aliceaiv2' ? '\n\nMode khusus Alice:\n`' + prefix + 'aliceaiv2 gambar: <deskripsi>` — buat gambar\n`' + prefix + 'aliceaiv2 caption: <tema>` — caption TikTok' : '') + (p.history ? '\n\n_Sesi chat ini diingat per pengirim (hilang saat bot restart)._ ' : ''))
  }
  const userText = (q || '') + (quoted ? '\n\n[Konteks pesan yang dibalas: ' + quoted.slice(0, 1000) + ']' : '')
  try {
    const sender = m.sender || m.chat || 'unknown'
    const history = p.history ? getHist(sender).map((h) => ({ role: h.role, content: h.text })) : []
    const out = await askAI(p.system, userText, { temperature: p.temp, history })
    if (p.history) { pushHist(sender, 'user', userText); pushHist(sender, 'assistant', out) }
    return m.reply('🤖 *' + p.name + '*\n\n' + out)
  } catch (e) { return m.reply(aiFailText(e)) }
}

handler.command = [...Object.keys(PERSONAS), "aive", "ali", "alla", "bar", "bl2", "ceg", "chtb", "chtv", "chtw", "conc", "dee", "dp", "dps", "yu", "yup"]
handler.help = Object.keys(PERSONAS).map((c) => c + ' <pesan>')
handler.tags = ['ai']

module.exports = handler