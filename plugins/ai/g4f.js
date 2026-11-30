// Migrated from plugins-foreign/rara-rewrite/rara-aiB-g4f.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-g4f.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-g4f.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/g4f.js): katalog provider AI gratis: list tanpa-login, list perlu-akun, list audio/TTS, cari, detail, acak, panduan self-host. Referensi memakai dataset statis src/data/g4f.json — di sini dataset ditulis sendiri dari pengetahuan umum (label bisa berubah).
// Backend: Lokal (tanpa API).
// Dataset di bawah ini disusun sendiri, bukan salinan dataset referensi.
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
  name: 'g4f',
  alias: ['gpt4free', 'aifree', 'gpt4'],
  category: 'ai',
  description: 'Katalog provider AI gratis (gpt4free) — list, cari, acak, panduan',
  usage: '.g4f list | login | audio | cari <kata> | detail <nama> | acak | panduan'
}

// Dataset katalog (pengetahuan umum, bisa berubah sewaktu-waktu):
// name, url, auth (perlu akun?), audio (layanan suara/TTS?), stream, note.
const PROVIDERS = [
  { name: 'Pollinations', url: 'https://pollinations.ai', auth: false, audio: false, stream: true, note: 'Teks & gambar gratis tanpa key, ada batas harian' },
  { name: 'DuckDuckGo AI', url: 'https://duck.ai', auth: false, audio: false, stream: true, note: 'Chat AI gratis di dalam DuckDuckGo' },
  { name: 'Blackbox AI', url: 'https://www.blackbox.ai', auth: false, audio: false, stream: true, note: 'Chat + coding, gratis di web' },
  { name: 'Hugging Face', url: 'https://huggingface.co/chat', auth: true, audio: false, stream: true, note: 'Chat + banyak model open-weight, akun gratis' },
  { name: 'Google AI Studio', url: 'https://aistudio.google.com', auth: true, audio: false, stream: true, note: 'Gemini gratis dengan kuota harian' },
  { name: 'Groq', url: 'https://groq.com', auth: true, audio: false, stream: true, note: 'Inferensi sangat cepat, tier gratis' },
  { name: 'OpenRouter', url: 'https://openrouter.ai', auth: true, audio: false, stream: true, note: 'Satu key untuk banyak model, ada model gratis' },
  { name: 'Together AI', url: 'https://www.together.ai', auth: true, audio: false, stream: true, note: 'Model open-weight, kredit awal gratis' },
  { name: 'Mistral La Plateforme', url: 'https://console.mistral.ai', auth: true, audio: false, stream: true, note: 'Model Mistral, ada free tier' },
  { name: 'Perplexity', url: 'https://www.perplexity.ai', auth: false, audio: false, stream: true, note: 'Jawab + sumber web, gratis terbatas' },
  { name: 'ChatGPT', url: 'https://chat.openai.com', auth: true, audio: false, stream: true, note: 'Akun gratis dengan batas harian' },
  { name: 'Claude', url: 'https://claude.ai', auth: true, audio: false, stream: true, note: 'Akun gratis dengan batas harian' },
  { name: 'Microsoft Copilot', url: 'https://copilot.microsoft.com', auth: false, audio: false, stream: true, note: 'Gratis dengan akun Microsoft' },
  { name: 'Meta AI', url: 'https://www.meta.ai', auth: false, audio: false, stream: true, note: 'Gratis di web/aplikasi Meta' },
  { name: 'DeepSeek', url: 'https://chat.deepseek.com', auth: true, audio: false, stream: true, note: 'Chat gratis, API murah' },
  { name: 'Qwen Chat', url: 'https://chat.qwen.ai', auth: true, audio: false, stream: true, note: 'Model Qwen Alibaba, gratis' },
  { name: 'Kimi (Moonshot)', url: 'https://www.kimi.com', auth: true, audio: false, stream: true, note: 'Konteks panjang, ada free tier' },
  { name: 'Cohere', url: 'https://cohere.com', auth: true, audio: false, stream: true, note: 'Trial API gratis' },
  { name: 'Fireworks AI', url: 'https://fireworks.ai', auth: true, audio: false, stream: true, note: 'Model open-weight, kredit awal gratis' },
  { name: 'Cerebras', url: 'https://cloud.cerebras.ai', auth: true, audio: false, stream: true, note: 'Inferensi cepat, free tier' },
  { name: 'SambaNova', url: 'https://sambanova.ai', auth: true, audio: false, stream: true, note: 'Free tier untuk model open-weight' },
  { name: 'NVIDIA NIM', url: 'https://build.nvidia.com', auth: true, audio: false, stream: true, note: 'Coba model di cloud NVIDIA, gratis' },
  { name: 'ElevenLabs', url: 'https://elevenlabs.io', auth: true, audio: true, stream: false, note: 'TTS realistis, kuota gratis bulanan' },
  { name: 'Google Cloud TTS', url: 'https://cloud.google.com/text-to-speech', auth: true, audio: true, stream: false, note: 'TTS, ada free tier bulanan' }
]

const PAGE = 10
function stats() {
  return {
    total: PROVIDERS.length,
    gratis: PROVIDERS.filter((p) => !p.auth).length,
    login: PROVIDERS.filter((p) => p.auth).length,
    audio: PROVIDERS.filter((p) => p.audio).length
  }
}
function rowLine(e) {
  return '▪ ' + (e.auth ? '🔑' : '✅') + ' *' + e.name + '* — ' + e.url
}
function pageOf(list, page) {
  const pages = Math.max(1, Math.ceil(list.length / PAGE))
  const p = Math.min(Math.max(1, Number(page) || 1), pages)
  return { rows: list.slice((p - 1) * PAGE, p * PAGE), page: p, pages, total: list.length }
}
function listCard(title, res, prefix, sub) {
  const lines = [title + ' — total ' + res.total + ' provider', '']
  for (const e of res.rows) lines.push(rowLine(e))
  lines.push('', '📄 Halaman ' + res.page + '/' + res.pages)
  if (res.page < res.pages) lines.push('Next: `' + prefix + 'g4f ' + sub + ' ' + (res.page + 1) + '`')
  lines.push('Detail: `' + prefix + 'g4f detail <nama>`')
  return lines.join('\n')
}
function detailCard(e) {
  return [
    '📌 *' + e.name + '*', '',
    '▪ *Login:* ' + (e.auth ? '🔑 Perlu akun' : '✅ Gratis tanpa login'),
    '▪ *Streaming:* ' + (e.stream ? 'Ya' : 'Tidak'),
    '▪ *Kategori:* ' + (e.audio ? 'Audio/TTS' : 'Chat/AI'),
    '▪ *Web:* ' + e.url,
    '▪ *Catatan:* ' + e.note, '',
    '_Status gratis bisa berubah sewaktu-waktu — cek langsung web-nya._'
  ].join('\n')
}
function menuCard(prefix) {
  const s = stats()
  return [
    '🎁 *KATALOG PROVIDER AI GRATIS (' + s.total + ')*', '',
    '✅ Tanpa login: ' + s.gratis + ' provider',
    '🔑 Perlu akun: ' + s.login + ' provider',
    '🔊 Audio/TTS: ' + s.audio + ' provider', '',
    '*PERINTAH*',
    'ᯓ `' + prefix + 'g4f list` — provider gratis siap pakai',
    'ᯓ `' + prefix + 'g4f login` — provider perlu akun',
    'ᯓ `' + prefix + 'g4f audio` — provider suara/TTS',
    'ᯓ `' + prefix + 'g4f cari <kata>` — cari provider',
    'ᯓ `' + prefix + 'g4f detail <nama>` — detail provider',
    'ᯓ `' + prefix + 'g4f acak` — rekomendasi random',
    'ᯓ `' + prefix + 'g4f panduan` — cara jalanin sendiri (self-host)'
  ].join('\n')
}

async function handler(m, { text, usedPrefix }) {
  const prefix = usedPrefix || '.'
  const args = queryOf(m, text).split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  if (!sub) return m.reply(menuCard(prefix))
  if (sub === 'list' || sub === 'gratis' || sub === 'free') {
    return m.reply(listCard('✅ PROVIDER GRATIS TANPA LOGIN', pageOf(PROVIDERS.filter((p) => !p.auth), args[1]), prefix, 'list'))
  }
  if (sub === 'login' || sub === 'akun') {
    return m.reply(listCard('🔑 PROVIDER PERLU AKUN', pageOf(PROVIDERS.filter((p) => p.auth), args[1]), prefix, 'login'))
  }
  if (sub === 'audio' || sub === 'tts') {
    return m.reply(listCard('🔊 PROVIDER AUDIO/TTS', pageOf(PROVIDERS.filter((p) => p.audio), args[1]), prefix, 'audio'))
  }
  if (sub === 'cari' || sub === 'search') {
    const q = args.slice(1).join(' ').trim()
    if (!q) return m.reply('🔍 *Cari Provider*\n\nFormat: `' + prefix + 'g4f cari <kata>`\nContoh: `' + prefix + 'g4f cari gemini`')
    const hits = PROVIDERS.filter((p) => (p.name + ' ' + p.note).toLowerCase().includes(q.toLowerCase()))
    if (!hits.length) return m.reply('🔍 Gak nemu provider buat "' + q + '".\n\nCoba kata lain, atau `' + prefix + 'g4f list` buat liat semua.')
    return m.reply('🔍 *' + hits.length + ' HASIL untuk "' + q + '"*\n\n' + hits.map(rowLine).join('\n') + '\n\nDetail: `' + prefix + 'g4f detail <nama>`')
  }
  if (sub === 'detail') {
    const name = args.slice(1).join(' ')
    const e = PROVIDERS.find((p) => p.name.toLowerCase() === name.toLowerCase())
    if (!e) return m.reply('❗ *Provider Gak Ketemu*\n\nFormat: `' + prefix + 'g4f detail <nama>` (nama persis dari daftar)\nContoh: `' + prefix + 'g4f detail Pollinations`')
    return m.reply(detailCard(e))
  }
  if (sub === 'acak' || sub === 'random') {
    const free = PROVIDERS.filter((p) => !p.auth)
    return m.reply(detailCard(free[Math.floor(Math.random() * free.length)]))
  }
  if (sub === 'panduan' || sub === 'cara' || sub === 'setup') {
    return m.reply([
      '🚀 *PANDUAN SELF-HOST GPT4FREE*', '',
      '*1. Jalankan server (docker slim)*',
      '```docker run -p 1337:8080 hlohaus789/g4f:latest-slim```', '',
      '*2. Dapet API OpenAI-compatible*',
      '▪ Endpoint: `http://localhost:1337/v1`',
      '▪ Swagger UI: `http://localhost:1337/docs`', '',
      '*3. Pakai dari kode (format OpenAI)*',
      '```POST http://localhost:1337/v1/chat/completions```', '',
      '*CATATAN*',
      '▪ Repo asli: github.com/xtekky/gpt4free (GPLv3)',
      '▪ Bot ini cuma katalog informasi',
      '▪ Provider working bisa berubah kapan aja — cek `' + prefix + 'g4f list`'
    ].join('\n'))
  }
  const hits = PROVIDERS.filter((p) => (p.name + ' ' + p.note).toLowerCase().includes(args.join(' ').toLowerCase()))
  if (hits.length) return m.reply('🔍 *' + hits.length + ' HASIL untuk "' + args.join(' ') + '"*\n\n' + hits.map(rowLine).join('\n'))
  return m.reply(menuCard(prefix))
}

handler.command = ['g4f', 'gpt4free', 'aifree', 'gpt4']
handler.help = ['g4f list', 'g4f cari <kata>', 'g4f detail <nama>', 'g4f acak', 'g4f panduan']
handler.tags = ['ai']

module.exports = handler