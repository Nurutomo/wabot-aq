// Migrated from plugins-foreign/rara-rewrite/rara-aiA2-codetools.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA2-codetools.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA2-codetools.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/ai-code.js, ai-copilot.js, ai-review.js, ai-math.js,
// ai-translate.js, ai-web.js, aibrowse.js): perkakas AI untuk kode (generate, copilot
// lanjutkan/refactor/jelaskan, review), matematika, terjemahan, dan riset web
// (cari lalu ringkas). Referensi memakai provider internal Rara dengan apiKey;
// rewrite ini memakai backend keyless terverifikasi.
// Backend: teks via free.ai (qwen7b) -> Pollinations OpenAI-compatible (openai).
// Riset web: ringkasan Wikipedia (id lalu en) + DuckDuckGo Instant Answer, diringkas AI.
// Bila sumber web kosong, AI menjawab dari pengetahuannya dengan disclaimer.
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

// Cari info web (keyless): Wikipedia id/en + DuckDuckGo Instant Answer.
async function webContext(q) {
  const out = []
  for (const lang of ['id', 'en']) {
    try {
      const r = await axios.get('https://' + lang + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(q), { timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200 && r.data?.extract) { out.push('Wikipedia (' + lang + '): ' + String(r.data.extract).slice(0, 1500)); break }
    } catch {}
  }
  try {
    const r = await axios.get('https://api.duckduckgo.com/', { params: { q, format: 'json', no_html: 1, skip_disambig: 1 }, timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const d = r.data || {}
    const abs = String(d.AbstractText || d.Answer || '').trim()
    if (abs) out.push('DuckDuckGo: ' + abs.slice(0, 1000))
    const rel = (d.RelatedTopics || []).slice(0, 3).map((t) => t.Text).filter(Boolean)
    if (rel.length) out.push('Topik terkait: ' + rel.join(' | ').slice(0, 800))
  } catch {}
  return out.join('\n\n')
}

const LANGS = {
  en: 'Inggris', english: 'Inggris', id: 'Indonesia', indonesia: 'Indonesia',
  ar: 'Arab', arab: 'Arab', ja: 'Jepang', jepang: 'Jepang', ko: 'Korea', korea: 'Korea',
  zh: 'Mandarin', mandarin: 'Mandarin', es: 'Spanyol', spanyol: 'Spanyol',
  fr: 'Prancis', perancis: 'Prancis', de: 'Jerman', jerman: 'Jerman',
  pt: 'Portugis', nl: 'Belanda', ru: 'Rusia', hi: 'Hindi', th: 'Thailand',
  vi: 'Vietnam', ms: 'Melayu', jv: 'Jawa', su: 'Sunda'
}

const config = {
  name: 'ai-codetools',
  alias: ['ai-code', 'ai-copilot', 'ai-review', 'aimath', 'ai-translate', 'ai-web', 'aibrowse', 'aie', 'cp', 'rv', 'ate', 'aib'],
  category: 'ai',
  description: 'Perkakas AI: tulis kode, copilot, review kode, matematika, terjemah, riset web',
  usage: '.ai-code <permintaan> | .ai-copilot <lanjutkan|refactor|jelaskan> <kode> | .ai-review <kode> | .aimath <soal> | .ai-translate [bahasa:] <teks> | .ai-web <topik> | .aibrowse <topik>'
}

async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aib': 'aibrowse', 'aie': 'ai-code', 'ate': 'ai-translate', 'cp': 'ai-copilot', 'rv': 'ai-review' };
  command = _ALIASMAP[command] || command;
  let cmd = String(m.command || command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)
  const quoted = clean(m.quoted?.text || m.quoted?.caption || '')

  if (cmd === 'ai-code') {
    if (!q && !quoted) return m.reply('💻 *AI Code*\n\nTulis atau perbaiki kode:\n`' + prefix + 'ai-code buat fungsi sorting array di JavaScript`\n`' + prefix + 'ai-code perbaiki kode ini: ...`')
    try {
      const out = await askAI('Kamu programmer senior. Tulis atau perbaiki kode sesuai permintaan. Berikan kode dalam blok kode dengan bahasa yang sesuai, lalu penjelasan singkat setelahnya. Jangan menambahkan fitur yang tidak diminta.', (q || '') + (quoted ? '\n\nKode yang dibalas:\n' + quoted.slice(0, 2000) : ''))
      return m.reply('💻 *AI Code*\n\n' + out)
    } catch (e) { return m.reply(aiFailText(e)) }
  }

  if (cmd === 'ai-copilot') {
    const first = (q.split(/\s+/)[0] || '').toLowerCase()
    const mode = ['lanjutkan', 'lanjut', 'continue'].includes(first) ? 'lanjutkan' : ['refactor', 'rapikan', 'perbaiki'].includes(first) ? 'refactor' : ['jelaskan', 'jelasin', 'explain'].includes(first) ? 'jelaskan' : ''
    const code = mode ? q.split(/\s+/).slice(1).join(' ') : q
    const finalCode = code || quoted
    if (!finalCode) return m.reply('🧑‍✈️ *AI Copilot*\n\n`' + prefix + 'ai-copilot lanjutkan <kode>` — lanjutkan kode\n`' + prefix + 'ai-copilot refactor <kode>` — rapikan kode\n`' + prefix + 'ai-copilot jelaskan <kode>` — jelaskan kode\n\nBisa juga balas sebuah pesan berisi kode.')
    const systems = {
      lanjutkan: 'Kamu copilot programmer. Lanjutkan kode yang diberikan secara logis dan konsisten dengan gaya yang sudah ada. Berikan kode lanjutan dalam blok kode, lalu penjelasan singkat.',
      refactor: 'Kamu copilot programmer. Refactor kode yang diberikan agar lebih bersih, mudah dibaca, dan efisien tanpa mengubah perilakunya. Berikan kode hasil refactor dalam blok kode, lalu daftar perubahan singkat.',
      jelaskan: 'Kamu copilot programmer. Jelaskan kode yang diberikan baris demi baris dengan bahasa sederhana dalam bahasa Indonesia, lalu rangkum cara kerjanya.'
    }
    const useMode = mode || 'jelaskan'
    try {
      const out = await askAI(systems[useMode], finalCode.slice(0, 3000))
      return m.reply('🧑‍✈️ *AI Copilot — ' + useMode + '*\n\n' + out)
    } catch (e) { return m.reply(aiFailText(e)) }
  }

  if (cmd === 'ai-review') {
    const code = q || quoted
    if (!code) return m.reply('🔍 *AI Review*\n\nReview kode (bug, keamanan, performa, keterbacaan):\n`' + prefix + 'ai-review <kode>`\natau balas sebuah pesan berisi kode.')
    try {
      const out = await askAI('Kamu code reviewer senior. Review kode berikut: cari bug, masalah keamanan, dan masalah performa; nilai keterbacaan; beri skor 1-10 dan daftar temuan bernomor dengan saran perbaikan. Jawab dalam bahasa Indonesia.', code.slice(0, 3000))
      return m.reply('🔍 *AI Review*\n\n' + out)
    } catch (e) { return m.reply(aiFailText(e)) }
  }

  if (cmd === 'aimath') {
    if (!q) return m.reply('➗ *AI Math*\n\nSelesaikan soal matematika langkah demi langkah:\n`' + prefix + 'aimath 2x + 5 = 17, x = ?`\n`' + prefix + 'aimath luas lingkaran jari-jari 7 cm`')
    try {
      const out = await askAI('Kamu tutor matematika. Selesaikan soal berikut langkah demi langkah dalam bahasa Indonesia, lalu akhiri dengan jawaban akhir yang ditebalkan. Jika soal ambigu, sebutkan asumsi yang dipakai.', q, { temperature: 0.3 })
      return m.reply('➗ *AI Math*\n\n' + out)
    } catch (e) { return m.reply(aiFailText(e)) }
  }

  if (cmd === 'ai-translate') {
    if (!q) return m.reply('🌐 *AI Translate*\n\n`' + prefix + 'ai-translate <teks>` — otomatis (Indonesia ↔ Inggris)\n`' + prefix + 'ai-translate ja: selamat pagi` — ke bahasa tertentu\n\nBahasa: en, id, ar, ja, ko, zh, es, fr, de, pt, nl, ru, hi, th, vi, ms, jv, su')
    let target = ''
    let src = q
    const mLang = q.match(/^([a-z]{2}|[a-z]+):\s+(.+)$/i)
    if (mLang && LANGS[mLang[1].toLowerCase()]) { target = LANGS[mLang[1].toLowerCase()]; src = mLang[2] }
    else if (/^ke\s+([a-z]+)\s*:\s*(.+)$/i.test(q)) {
      const mm = q.match(/^ke\s+([a-z]+)\s*:\s*(.+)$/i)
      if (LANGS[mm[1].toLowerCase()]) { target = LANGS[mm[1].toLowerCase()]; src = mm[2] }
    }
    const sys = target
      ? 'Kamu penerjemah profesional. Terjemahkan teks berikut ke bahasa ' + target + '. Balas HANYA dengan hasil terjemahan, tanpa penjelasan.'
      : 'Kamu penerjemah profesional. Deteksi bahasa teks berikut: bila bahasa Indonesia, terjemahkan ke Inggris; bila bahasa lain, terjemahkan ke Indonesia. Balas HANYA dengan hasil terjemahan, tanpa penjelasan.'
    try {
      const out = await askAI(sys, src, { temperature: 0.3 })
      return m.reply('🌐 *Terjemahan' + (target ? ' → ' + target : '') + '*\n\n' + out)
    } catch (e) { return m.reply(aiFailText(e)) }
  }

  if (cmd === 'ai-web' || cmd === 'aibrowse') {
    if (!q) return m.reply((cmd === 'ai-web' ? '🌐 *AI Web* — cari & ringkas info dari web' : '🧭 *AI Browse* — telusuri topik & buat ringkasan riset') + '\n\n`' + prefix + cmd + ' <topik>`\nContoh: `' + prefix + cmd + ' sejarah Borobudur`')
    try {
      const ctx = await webContext(q)
      if (!ctx) {
        const out = await askAI('Kamu asisten riset. Jawab topik berikut sebaik mungkin dari pengetahuanmu, dalam bahasa Indonesia, dan awali jawaban dengan kalimat: "Tidak menemukan sumber web untuk topik ini, jawaban berikut dari pengetahuan AI."', q)
        return m.reply((cmd === 'ai-web' ? '🌐 *AI Web*' : '🧭 *AI Browse*') + '\n\n' + out)
      }
      const sys = cmd === 'ai-web'
        ? 'Kamu asisten riset. Berdasarkan info web berikut, buat ringkasan yang jelas dan akurat dalam bahasa Indonesia. Jangan menambahkan fakta yang tidak ada di info tersebut.'
        : 'Kamu asisten riset. Berdasarkan info web berikut, buat ringkasan riset singkat dalam bahasa Indonesia dengan bagian: Ringkasan, Poin Penting, dan Sumber. Jangan menambahkan fakta yang tidak ada di info tersebut.'
      const out = await askAI(sys, 'Topik: ' + q + '\n\nInfo web:\n' + ctx)
      return m.reply((cmd === 'ai-web' ? '🌐 *AI Web — ' : '🧭 *AI Browse — ') + q.slice(0, 80) + '*\n\n' + out + '\n\n_Sumber: Wikipedia / DuckDuckGo_')
    } catch (e) { return m.reply(aiFailText(e)) }
  }
}

handler.command = ['ai-code', 'ai-copilot', 'ai-review', 'aimath', 'ai-translate', 'ai-web', 'aibrowse', 'aib', 'aie', 'ate', 'cp', 'rv']
handler.help = ['ai-code <permintaan>', 'ai-copilot <lanjutkan|refactor|jelaskan> <kode>', 'ai-review <kode>', 'aimath <soal>', 'ai-translate [bahasa:] <teks>', 'ai-web <topik>', 'aibrowse <topik>']
handler.tags = ['ai']

module.exports = handler