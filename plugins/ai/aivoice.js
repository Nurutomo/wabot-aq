// Migrated from plugins-foreign/rara-rewrite/rara-aiB-aivoice.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-aivoice.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-aivoice.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aivoice.js): teks -> suara Bahasa Indonesia (Google Translate TTS, tanpa key), diubah ffmpeg jadi voice note opus lalu dikirim sebagai VN. Teks panjang dipotong per ~180 karakter lalu digabung.
// Backend: translate.google.com TTS (keyless, terverifikasi live 200 audio/mpeg) + ffmpeg lokal.
// isPremium: true (seperti referensi).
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
  name: 'aivoice',
  alias: ['aivoicefuture', 'aivo', 'vcf'],
  category: 'ai',
  description: 'AI Voice — ubah teks jadi voice note',
  usage: '.aivoice <teks>',
  isPremium: true
}

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFile } = require('child_process')
const { promisify } = require('util')
const run = promisify(execFile)
const TTS = 'https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob'

function splitText(s, max = 180) {
  const parts = []
  let rest = String(s || '').trim()
  while (rest.length > max) {
    let cut = rest.lastIndexOf(' ', max)
    if (cut < 40) cut = max
    parts.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  if (rest) parts.push(rest)
  return parts.slice(0, 6) // maks ~6 potong biar tidak terlalu lama
}

async function handler(m, { sock: _sock, conn, text, usedPrefix }) {
  const sock = _sock || conn
  const prefix = usedPrefix || '.'
  const raw = queryOf(m, text)
  if (!raw) return m.reply('🎙️ *AI Voice*\n\nUbah teks jadi voice note Bahasa Indonesia.\n\nContoh: ' + prefix + 'aivoice halo semuanya, apa kabar?')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-aiB-voice-'))
  try {
    const chunks = splitText(raw)
    const mp3s = []
    for (let i = 0; i < chunks.length; i++) {
      const url = TTS + '&q=' + encodeURIComponent(chunks[i])
      const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (res.status !== 200) throw new Error('Google TTS menolak (HTTP ' + res.status + ')')
      const buf = Buffer.from(res.data || [])
      if (buf.length < 500) throw new Error('suara yang diterima kosong')
      const p = path.join(dir, 'c' + i + '.mp3')
      fs.writeFileSync(p, buf)
      mp3s.push(p)
    }
    const listFile = path.join(dir, 'list.txt')
    fs.writeFileSync(listFile, mp3s.map((p) => "file '" + p + "'").join('\n'))
    const out = path.join(dir, 'voice.ogg')
    await run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-c:a', 'libopus', '-b:a', '48k', out], { timeout: 60000 })
    const audio = fs.readFileSync(out)
    if (!audio.length) throw new Error('hasil konversi suara kosong')
    await sock.sendMessage(m.chat, { audio, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
  }
}

handler.command = ['aivoice', 'aivoicefuture', 'aivo', 'vcf']
handler.help = ['aivoice <teks>']
handler.tags = ['ai']

module.exports = handler