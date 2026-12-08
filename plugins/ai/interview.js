// Migrated from plugins-foreign/rara-rewrite/rara-aiA2-interview.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA2-interview.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA2-interview.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/interview.js): latihan wawancara kerja bareng AI
// HRD — mulai dengan posisi, 5 pertanyaan, tiap jawaban dinilai (skor + feedback
// kuat/lemah), lalu skor akhir + tips. Subcommand: mulai, ulang, skip, skor, stop.
// Referensi menanyakan via voice note (TTS) dan menerima jawaban voice (STT);
// rewrite ini: pertanyaan dikirim sebagai teks + voice note TTS (Google Translate
// TTS, keyless terverifikasi), jawaban diketik sebagai teks. Jawaban voice (VN)
// TIDAK bisa ditranskrip — tidak ada STT keyless terverifikasi — pengguna diminta
// mengetik jawabannya.
// Backend: teks via free.ai (qwen7b) -> Pollinations OpenAI-compatible (openai);
// TTS via translate.google.com/translate_tts (keyless).
// State: sesi wawancara in-memory per pengirim (Map globalThis.__raraAiA2_interview),
// HILANG saat bot restart. Tanpa pengumpulan kredensial.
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

function extractJson(raw) {
  const t = String(raw || '').replace(/```(json)?/gi, '')
  const a = t.indexOf('{'), b = t.lastIndexOf('}')
  if (a === -1 || b === -1 || b <= a) return null
  try { return JSON.parse(t.slice(a, b + 1)) } catch { return null }
}

function sessions() {
  if (!globalThis.__raraAiA2_interview) globalThis.__raraAiA2_interview = new Map()
  return globalThis.__raraAiA2_interview
}

// TTS Bahasa Indonesia (Google Translate TTS, keyless).
async function ttsId(text) {
  const t = String(text || '').slice(0, 380)
  const r = await axios.get('https://translate.google.com/translate_tts', { params: { ie: 'UTF-8', tl: 'id', client: 'tw-ob', q: t }, responseType: 'arraybuffer', timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const ct = String(r.headers?.['content-type'] || '')
  if (r.status !== 200 || !/audio/i.test(ct)) throw new Error('TTS gagal (HTTP ' + r.status + ')')
  const buf = Buffer.from(r.data)
  if (buf.length < 500) throw new Error('TTS kosong')
  return buf
}

async function sendQuestionVN(m, sock, text) {
  try {
    if (!sock || typeof sock.sendMessage !== 'function') return false
    const buf = await ttsId(text)
    await sock.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg', ptt: true }, { quoted: m })
    return true
  } catch { return false }
}

function questionCard(s, prefix) {
  return '🎤 *Latihan Wawancara — ' + s.posisi + '*\n\n' +
    'Pertanyaan ' + (s.qIdx + 1) + '/' + s.questions.length + ':\n*' + s.questions[s.qIdx] + '*\n\n' +
    'Jawab dengan mengetik:\n`' + prefix + 'aiagentwawancara <jawabanmu>`\n\n' +
    '`' + prefix + 'aiagentwawancara skip` — lewati pertanyaan\n' +
    '`' + prefix + 'aiagentwawancara skor` — lihat progres\n' +
    '`' + prefix + 'aiagentwawancara stop` — akhiri sesi'
}

const FALLBACK_QUESTIONS = [
  'Ceritakan tentang diri Anda dan latar belakang Anda.',
  'Mengapa Anda tertarik dengan posisi ini?',
  'Apa kekuatan terbesar Anda? Beri contoh nyata.',
  'Ceritakan saat Anda menghadapi masalah sulit di pekerjaan/studi dan cara Anda mengatasinya.',
  'Di mana Anda melihat diri Anda 5 tahun ke depan?'
]

async function genQuestions(posisi) {
  try {
    const raw = await askAI('Kamu HRD profesional. Buatkan 5 pertanyaan wawancara kerja untuk posisi berikut. Balas HANYA dengan array JSON berisi 5 string pertanyaan, contoh: ["...", "..."]. Pertanyaan harus bervariasi (perkenalan, motivasi, kekuatan, pengalaman sulit, rencana masa depan).', 'Posisi: ' + posisi, { temperature: 0.7, maxTokens: 600 })
    const arr = JSON.parse(String(raw).replace(/```(json)?/gi, '').trim())
    if (Array.isArray(arr) && arr.length >= 3 && arr.every((x) => typeof x === 'string' && x.trim())) return arr.slice(0, 5)
  } catch {}
  return FALLBACK_QUESTIONS.slice()
}

async function scoreAnswer(posisi, question, answer) {
  try {
    const raw = await askAI('Kamu HRD profesional yang menilai jawaban wawancara. Nilai jawaban berikut untuk posisi yang disebut. Balas HANYA dengan satu objek JSON: {"skor": 0-100, "kuat": "kelebihan jawaban, satu kalimat", "lemah": "kekurangan jawaban, satu kalimat", "saran": "saran perbaikan, satu kalimat"}.', 'Posisi: ' + posisi + '\nPertanyaan: ' + question + '\nJawaban: ' + answer, { temperature: 0.3, maxTokens: 500 })
    const j = extractJson(raw)
    if (j && typeof j.skor === 'number') return { skor: Math.max(0, Math.min(100, Math.round(j.skor))), kuat: String(j.kuat || '-'), lemah: String(j.lemah || '-'), saran: String(j.saran || '-') }
  } catch {}
  return { skor: 70, kuat: 'Jawaban cukup jelas.', lemah: 'Penilaian detail tidak tersedia.', saran: 'Tambahkan contoh konkret dari pengalamanmu.' }
}

const config = {
  name: 'ai-interview',
  alias: ['aiagentwawancara', 'aiag'],
  category: 'ai',
  description: 'Latihan wawancara kerja bareng AI HRD: 5 pertanyaan, dinilai per jawaban, skor akhir + tips',
  usage: '.aiagentwawancara mulai <posisi> | .aiagentwawancara <jawaban> | .aiagentwawancara ulang | .aiagentwawancara skip | .aiagentwawancara skor | .aiagentwawancara stop'
}

async function handler(m, { text, command, usedPrefix, sock: _sock, conn }) {
  const sock = _sock || conn
  const prefix = usedPrefix || '.'
  const cmd = String(m.command || command || '').toLowerCase()
  if (cmd !== 'aiagentwawancara') return
  const key = String(m.sender || m.chat || 'unknown')
  const store = sessions()
  const session = store.get(key)
  const q = queryOf(m, text)
  const args = q.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()

  if (sub === 'mulai' || sub === 'start') {
    const posisi = args.slice(1).join(' ').slice(0, 60)
    if (!posisi) return m.reply('🎤 *Latihan Wawancara*\n\nMulai dengan posisi yang dilamar:\n`' + prefix + 'aiagentwawancara mulai staf administrasi`\n`' + prefix + 'aiagentwawancara mulai barista`')
    if (session) return m.reply('🎤 Masih ada sesi aktif (posisi *' + session.posisi + '*, pertanyaan ' + (session.qIdx + 1) + '/' + session.questions.length + ').\nLanjut jawab, atau `' + prefix + 'aiagentwawancara stop` untuk membatalkan.')
    try {
      const questions = await genQuestions(posisi)
      const fresh = { posisi, questions, qIdx: 0, answers: [], startedAt: Date.now() }
      store.set(key, fresh)
      const vnOk = await sendQuestionVN(m, sock, 'Halo, saya HRD yang akan mewawancarai Anda hari ini untuk posisi ' + posisi + '. ' + questions[0])
      return m.reply(questionCard(fresh, prefix) + (vnOk ? '' : '\n\n⚠️ _Voice note HRD gagal dibuat — baca pertanyaannya di teks saja._'))
    } catch (e) { return m.reply(aiFailText(e)) }
  }

  if (!session) {
    if (sub === 'stop' || sub === 'selesai' || sub === 'batal') return m.reply('🎤 Tidak ada sesi wawancara aktif.')
    return m.reply('🎤 *Latihan Wawancara Kerja bareng AI HRD*\n\n5 pertanyaan, dinilai per jawaban, skor akhir + tips.\n\nMulai:\n`' + prefix + 'aiagentwawancara mulai <posisi>`\nContoh: `' + prefix + 'aiagentwawancara mulai kasir toko`\n\n_Jawaban diketik sebagai teks. Jawaban voice note (VN) belum bisa ditranskrip — ketik jawabanmu._')
  }

  if (sub === 'stop' || sub === 'selesai' || sub === 'batal') {
    store.delete(key)
    return m.reply('🎤 Sesi wawancara untuk posisi *' + session.posisi + '* dihentikan. ' + (session.answers.length ? 'Kamu sudah menjawab ' + session.answers.length + ' pertanyaan.' : 'Belum ada jawaban yang dinilai.'))
  }

  if (sub === 'skor') {
    const answered = session.answers.filter((a) => !a.skipped)
    if (!answered.length) return m.reply('🎤 Progres: pertanyaan ' + (session.qIdx + 1) + '/' + session.questions.length + ' — belum ada jawaban yang dinilai.')
    const avg = Math.round(answered.reduce((s, a) => s + a.skor, 0) / answered.length)
    return m.reply('🎤 *Progres Wawancara — ' + session.posisi + '*\n\nPertanyaan: ' + (session.qIdx + 1) + '/' + session.questions.length + '\nJawaban dinilai: ' + answered.length + '\nRata-rata skor: *' + avg + '/100*')
  }

  if (sub === 'ulang' || sub === 'repeat') {
    const vnOk = await sendQuestionVN(m, sock, session.questions[session.qIdx])
    return m.reply(questionCard(session, prefix) + (vnOk ? '' : '\n\n⚠️ _Voice note gagal dibuat — baca pertanyaannya di teks saja._'))
  }

  if (sub === 'skip' || sub === 'lanjut') {
    session.answers.push({ skipped: true, skor: 0 })
    session.qIdx++
    if (session.qIdx >= session.questions.length) return m.reply(await finishSession(m, session, key, prefix))
    const vnOk = await sendQuestionVN(m, sock, session.questions[session.qIdx])
    return m.reply('⏭️ Pertanyaan dilewati (tidak dinilai).\n\n' + questionCard(session, prefix) + (vnOk ? '' : '\n\n⚠️ _Voice note gagal dibuat._'))
  }

  // Selain itu: argumen dianggap jawaban atas pertanyaan aktif.
  if (m.quoted && /audio|ptt|voice/i.test(String(m.quoted.mtype || m.quoted.type || ''))) {
    return m.reply('🎤 Jawaban voice note (VN) belum bisa ditranskrip — tidak ada layanan STT keyless yang terverifikasi.\n\nKetik jawabanmu sebagai teks:\n`' + prefix + 'aiagentwawancara <jawabanmu>`')
  }
  if (!q) return m.reply(questionCard(session, prefix))
  try {
    const fb = await scoreAnswer(session.posisi, session.questions[session.qIdx], q)
    session.answers.push({ skor: fb.skor, skipped: false })
    session.qIdx++
    const fbCard = '📝 *Penilaian Jawaban*\n\n▪ Skor: *' + fb.skor + '/100*\n▪ Kuat: ' + fb.kuat + '\n▪ Lemah: ' + fb.lemah + '\n▪ Saran: ' + fb.saran
    if (session.qIdx >= session.questions.length) {
      const done = await finishSession(m, session, key, prefix)
      return m.reply(fbCard + '\n\n' + done)
    }
    const vnOk = await sendQuestionVN(m, sock, session.questions[session.qIdx])
    return m.reply(fbCard + '\n\n' + questionCard(session, prefix) + (vnOk ? '' : '\n\n⚠️ _Voice note gagal dibuat._'))
  } catch (e) { return m.reply(aiFailText(e)) }
}

async function finishSession(m, session, key, prefix) {
  sessions().delete(key)
  const answered = session.answers.filter((a) => !a.skipped)
  const avg = answered.length ? Math.round(answered.reduce((s, a) => s + a.skor, 0) / answered.length) : 0
  const skipped = session.answers.filter((a) => a.skipped).length
  let tips = ''
  try {
    tips = await askAI('Kamu HRD profesional. Berikan 3 tips singkat untuk meningkatkan performa wawancara kerja, berdasarkan skor akhir berikut.', 'Posisi: ' + session.posisi + '. Skor akhir: ' + avg + '/100 dari ' + answered.length + ' jawaban dinilai.', { temperature: 0.7, maxTokens: 400 })
  } catch { tips = 'Latihan lagi dengan jawaban yang lebih konkret dan contoh nyata.' }
  return '🏁 *Wawancara Selesai — ' + session.posisi + '*\n\n' +
    '▪ Skor akhir: *' + avg + '/100*\n' +
    '▪ Jawaban dinilai: ' + answered.length + '/' + session.questions.length + '\n' +
    (skipped ? '▪ ' + skipped + ' pertanyaan di-skip (tidak dinilai)\n' : '') +
    '\n*Tips:*\n' + tips + '\n\nMau latihan lagi? `' + prefix + 'aiagentwawancara mulai <posisi>`'
}

handler.command = ['aiagentwawancara', 'aiag']
handler.help = ['aiagentwawancara mulai <posisi>', 'aiagentwawancara <jawaban>', 'aiagentwawancara skip', 'aiagentwawancara skor', 'aiagentwawancara stop']
handler.tags = ['ai']

module.exports = handler