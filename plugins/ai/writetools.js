// Migrated from plugins-foreign/rara-rewrite/rara-aiA2-writetools.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA2-writetools.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA2-writetools.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/ai-blog.js, ai-email.js, ai-essay.js, ai-social.js,
// ai-story.js, aiseo.js, aiidea.js, ai-prompt.js, ai-explainer.js, ai-detector.js):
// sepuluh perkakas tulis berbasis AI, masing-masing satu perintah + satu tugas
// (artikel blog, email, esai, caption sosmed, cerita, konten SEO, ide, prompt,
// penjelasan topik, deteksi teks-AI). Referensi memakai provider internal Rara
// dengan apiKey konfigurasi; rewrite ini memakai backend keyless terverifikasi.
// Backend: teks via free.ai (qwen7b) -> Pollinations OpenAI-compatible (openai).
// State: tidak ada (stateless). ai-detector memakai penilaian AI + statistik lokal,
// hasilnya perkiraan, bukan bukti.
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

const TOOLS = {
  'ai-blog': {
    head: '📝 *Artikel Blog*',
    system: 'Kamu penulis blog profesional berbahasa Indonesia. Tulis artikel blog yang terstruktur (judul, pembuka, isi dengan subjudul, penutup), enak dibaca, dan sesuai topik yang diminta. Jangan mengarang fakta spesifik seperti angka, tanggal, atau nama bila tidak yakin — tulis secara umum.',
    usage: 'topik artikel',
    example: 'cara merawat tanaman hias di dalam rumah'
  },
  'ai-email': {
    head: '✉️ *Email*',
    system: 'Kamu asisten penulisan email formal berbahasa Indonesia. Tulis email yang sopan, jelas, dan terstruktur (salam pembuka, isi, penutup) sesuai permintaan pengguna. Sesuaikan nada dengan konteks yang diminta (lamaran, izin, penawaran, follow-up).',
    usage: 'keperluan email',
    example: 'izin tidak masuk kerja karena sakit'
  },
  'ai-essay': {
    head: '📄 *Esai*',
    system: 'Kamu penulis esai berbahasa Indonesia. Tulis esai yang runtut dengan pendahuluan, argumen yang berkembang, dan kesimpulan, sesuai topik yang diminta.',
    usage: 'topik esai',
    example: 'pentingnya literasi digital bagi pelajar'
  },
  'ai-social': {
    head: '📣 *Postingan Media Sosial*',
    system: 'Kamu social media specialist. Buat caption atau postingan media sosial yang menarik dan singkat, dengan emoji secukupnya dan hashtag yang relevan, dalam bahasa Indonesia kecuali diminta bahasa lain.',
    usage: 'tema postingan',
    example: 'promo kopi susu gula aren akhir pekan'
  },
  'ai-story': {
    head: '📖 *Cerita Pendek*',
    system: 'Kamu penulis cerita. Tulis cerita pendek yang menarik dengan tokoh, konflik, dan akhir yang memuaskan, dalam bahasa Indonesia. Jaga cerita tetap ramah untuk semua umur.',
    usage: 'ide cerita',
    example: 'kucing yang tersesat lalu menemukan rumah baru'
  },
  'aiseo': {
    head: '🔍 *Konten SEO*',
    system: 'Kamu penulis konten SEO. Tulis konten berbahasa Indonesia yang SEO-friendly: judul menarik, subjudul yang jelas, kata kunci dipakai alami, dan mudah dibaca. Jangan menjejalkan kata kunci secara berlebihan.',
    usage: 'topik / kata kunci',
    example: 'tips memilih laptop untuk mahasiswa'
  },
  'aiidea': {
    head: '💡 *Ide & Brainstorming*',
    system: 'Kamu fasilitator brainstorming. Berikan ide-ide kreatif yang beragam dan praktis untuk topik yang diminta, dalam bahasa Indonesia, sebagai daftar bernomor dengan penjelasan singkat tiap ide.',
    usage: 'topik brainstorming',
    example: 'nama usaha jus buah kekinian'
  },
  'ai-prompt': {
    head: '🧩 *Prompt AI*',
    system: 'Kamu ahli prompt engineering. Buat atau optimalkan prompt AI untuk kebutuhan yang diminta: jelas, spesifik, dan siap dipakai. Tampilkan prompt final di dalam blok kode, lalu beri penjelasan singkat cara memakainya.',
    usage: 'kebutuhan prompt',
    example: 'prompt untuk membuat logo kafe minimalis'
  },
  'ai-explainer': {
    head: '🎓 *Penjelasan*',
    system: 'Kamu guru yang pandai menjelaskan. Jelaskan topik yang diminta dengan bahasa sederhana, contoh konkret, dan struktur yang mudah diikuti, dalam bahasa Indonesia. Akhiri dengan rangkuman satu paragraf.',
    usage: 'topik yang dijelaskan',
    example: 'apa itu inflasi'
  },
  'ai-detector': {
    head: '🕵️ *Detektor Teks AI*',
    system: 'Kamu analis teks. Nilai apakah teks berikut kemungkinan besar ditulis AI atau manusia. Balas HANYA dengan satu objek JSON: {"skor_ai": 0-100, "verdict": "AI" atau "Manusia" atau "Campuran", "alasan": ["alasan singkat 1", "alasan singkat 2", "alasan singkat 3"]}. Pertimbangkan: keragaman kosakata, pola kalimat yang terlalu seragam, repetisi frasa, dan kealamian gaya.',
    usage: 'teks yang diperiksa (atau balas pesan)',
    example: 'Di era digital saat ini, teknologi telah mengubah cara manusia berinteraksi...'
  }
}

function localStats(text) {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  const sentences = String(text || '').split(/[.!?]+/).filter((s) => s.trim().length > 1)
  const uniq = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''))).size
  return {
    words: words.length,
    sentences: Math.max(sentences.length, 1),
    avgLen: words.length ? (words.reduce((a, w) => a + w.length, 0) / words.length).toFixed(1) : '0',
    uniqRatio: words.length ? Math.round((uniq / words.length) * 100) : 0
  }
}

function extractJson(raw) {
  const t = String(raw || '').replace(/```(json)?/gi, '')
  const a = t.indexOf('{'), b = t.lastIndexOf('}')
  if (a === -1 || b === -1 || b <= a) return null
  try { return JSON.parse(t.slice(a, b + 1)) } catch { return null }
}

async function detectHandler(m, q, prefix) {
  const quotedText = clean(m.quoted?.text || m.quoted?.caption || '')
  const target = q || quotedText
  if (!target) return m.reply('🕵️ *Detektor Teks AI*\n\nKirim teks yang mau diperiksa:\n`' + prefix + 'ai-detector <teks>`\natau balas sebuah pesan dengan `' + prefix + 'ai-detector`\n\n_Hasilnya perkiraan, bukan bukti._')
  const st = localStats(target)
  let verdict = null
  try {
    const raw = await askAI(TOOLS['ai-detector'].system, target.slice(0, 3000), { temperature: 0.2, maxTokens: 500 })
    verdict = extractJson(raw)
  } catch (e) { return m.reply(aiFailText(e)) }
  const score = verdict && typeof verdict.skor_ai === 'number' ? Math.max(0, Math.min(100, Math.round(verdict.skor_ai))) : null
  const label = verdict?.verdict || (score === null ? 'Tidak dapat dinilai' : score >= 70 ? 'AI' : score >= 40 ? 'Campuran' : 'Manusia')
  const bar = score === null ? '' : '█'.repeat(Math.round(score / 10)) + '░'.repeat(10 - Math.round(score / 10))
  const reasons = Array.isArray(verdict?.alasan) ? verdict.alasan.filter(Boolean).slice(0, 3) : []
  const lines = [
    '🕵️ *Detektor Teks AI*', '',
    '▪ Kemungkinan ditulis AI: ' + (score === null ? '—' : score + '%'),
    score === null ? '' : '▪ ' + bar,
    '▪ Kesimpulan: *' + label + '*', '',
    '▪ Kata: ' + st.words + ' | Kalimat: ' + st.sentences,
    '▪ Rata-rata panjang kata: ' + st.avgLen + ' huruf',
    '▪ Kosakata unik: ' + st.uniqRatio + '%'
  ]
  if (reasons.length) { lines.push('', '*Alasan:*'); for (const r of reasons) lines.push('• ' + r) }
  lines.push('', '_Perkiraan statistik + penilaian AI, bukan bukti pasti._')
  return m.reply(lines.filter((l) => l !== '').join('\n'))
}

const config = {
  name: 'ai-writetools',
  alias: [...Object.keys(TOOLS), 'ab', 'aiem', 'aies', 'aiso', 'aist', 'ap', 'aiex', 'aid'],
  category: 'ai',
  description: 'Perkakas tulis AI: blog, email, esai, sosmed, cerita, SEO, ide, prompt, penjelasan, detektor teks-AI',
  usage: '.ai-blog <topik> | .ai-email <keperluan> | .ai-essay <topik> | .ai-social <tema> | .ai-story <ide> | .aiseo <topik> | .aiidea <topik> | .ai-prompt <kebutuhan> | .ai-explainer <topik> | .ai-detector <teks>'
}

async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ab': 'ai-blog', 'aid': 'ai-detector', 'aiem': 'ai-email', 'aies': 'ai-essay', 'aiex': 'ai-explainer', 'aiso': 'ai-social', 'aist': 'ai-story', 'ap': 'ai-prompt' };
  command = _ALIASMAP[command] || command;
  let cmd = String(m.command || command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const spec = TOOLS[cmd]
  if (!spec) return
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)
  if (cmd === 'ai-detector') return detectHandler(m, q, prefix)
  if (!q) return m.reply(spec.head + '\n\nKirim ' + spec.usage + ':\n`' + prefix + cmd + ' ' + spec.example + '`')
  try {
    const out = await askAI(spec.system, q)
    return m.reply(spec.head + '\n\n' + out)
  } catch (e) { return m.reply(aiFailText(e)) }
}

handler.command = [...Object.keys(TOOLS), "ab", "aid", "aiem", "aies", "aiex", "aiso", "aist", "ap"]
handler.help = Object.keys(TOOLS).map((c) => c + ' <teks>')
handler.tags = ['ai']

module.exports = handler