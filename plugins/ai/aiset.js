// MERGE 2026-11-30 (aturan gabung-duplikat): panel pengaturan AI yang sama dari
//   plugins-foreign/rara-rewrite/rara-aiA2-aiset.js (.aiset) + rara-aiB-aiset.js (.ai-set, .ai)
//   digabung ke 1 file. Basis: aiA2 (subcommand terlengkap: status live + provider +
//   reset wawancara); helper askAI dkk. dari aiB dipertahankan. Perintah: aiset, ai-set, ai.
// Original files: plugins-foreign/rara-rewrite/rara-aiA2-aiset.js, rara-aiB-aiset.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA2-aiset.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/aiset.js): panel pengaturan AI (owner) — status
// backend, daftar model terverifikasi, nyalakan/matikan AI, reset riwayat chat.
// TIDAK ada subcommand apiKey/endpoint: kredensial tidak pernah dikumpulkan
// lewat chat; provider lain ditambahkan owner langsung di konfigurasi server.
// Berbagi state dengan panel .ai-set (rara-aiB-aiset.js) lewat globalThis.__raraAiB
// dan __raraAiB_hist yang sama, supaya kedua panel konsisten.
// Backend: Pollinations text (openai) — model keyless terverifikasi.
// State: flag aktif + riwayat chat in-memory (hilang saat restart).
// Perintah: aiset (owner saja).
const axios = require('axios')

const POLL_CHAT = 'https://text.pollinations.ai/openai'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

function aiState() {
  return globalThis.__raraAiB || (globalThis.__raraAiB = { enabled: true })
}

const config = {
  name: 'ai-set',
  alias: ['aiset', 'ai'],
  category: 'ai',
  description: 'Pengaturan AI bot (owner): status, model, on/off, reset riwayat',
  usage: '.ai-set | .aiset | .ai — panel pengaturan AI (owner)',
  isOwner: true
}

async function handler(m, { text, usedPrefix , isOwner: __ctxisOwner, isROwner: __ctxisROwner, isAdmin: __ctxisAdmin, isBotAdmin: __ctxisBotAdmin}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || __ctxisOwner
  m.isROwner = m.isROwner || __ctxisROwner
  m.isAdmin = m.isAdmin || __ctxisAdmin
  m.isBotAdmin = m.isBotAdmin || __ctxisBotAdmin
  if (!m.isOwner) return m.reply('❌ Perintah ini hanya untuk owner.')
  const prefix = usedPrefix || '.'
  const raw = String(text || '').trim() || String((m.args || []).join(' ')).trim() || String((m.text || '').split(/\s+/).slice(1).join(' ')).trim()
  const args = raw.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const g = aiState()

  if (sub === 'on' || sub === 'off') {
    g.enabled = sub === 'on'
    return m.reply('🤖 *AI ' + (g.enabled ? 'DINYALAKAN' : 'DIMATIKAN') + '*\n\n' + (g.enabled ? 'Semua fitur AI rewrite aktif kembali.' : 'Semua fitur AI rewrite menolak permintaan sampai dinyalakan lagi.'))
  }
  if (sub === 'model' || sub === 'list' || sub === 'daftar') {
    return m.reply([
      '🤖 *Model AI Terverifikasi*', '',
      '▪ *pollinations / openai* — aktif, tanpa key',
      '▪ *free.ai / qwen7b* — aktif, tanpa key',
      '▪ *image.pollinations.ai / flux, turbo* — aktif, tanpa key',
      '▪ *imageprompt.org* — deskripsi gambar (vision), tanpa key',
      '▪ *Google Translate TTS* — suara, tanpa key', '',
      'Model lain (OpenAI, Gemini, Anthropic, dsb.) butuh API key',
      'masing-masing dan tidak diatur lewat chat.',
      'Owner menambahkan key langsung di konfigurasi server.'
    ].join('\n'))
  }
  if (sub === 'reset') {
    try { if (globalThis.__raraAiB_hist) globalThis.__raraAiB_hist.clear() } catch {}
    try { if (globalThis.__raraAiA2_interview) globalThis.__raraAiA2_interview.clear() } catch {}
    return m.reply('🧹 Semua riwayat chat AI (sesi per pengirim) dan sesi wawancara sudah dihapus.')
  }
  if (sub === 'provider') {
    return m.reply('🤖 *Provider AI*\n\nAktif: *pollinations* + *free.ai* (keyless, terverifikasi live).\nProvider lain belum tersedia tanpa API key.')
  }
  if (sub === 'status' || sub === 'cek' || sub === 'test') {
    try {
      const r = await axios.post(POLL_CHAT, { model: 'openai', messages: [{ role: 'user', content: 'Balas dengan satu kata: OK' }], max_tokens: 10 }, { timeout: 30000, headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, validateStatus: () => true })
      const ok = r.status === 200 && JSON.stringify(r.data || {}).length > 10
      return m.reply('🤖 *Status AI*\n\n▪ Pollinations: ' + (ok ? 'OK ✅ (HTTP ' + r.status + ')' : 'GAGAL ❌ (HTTP ' + r.status + ')') + '\n▪ Status fitur: ' + (g.enabled ? 'AKTIF ✅' : 'MATI ❌'))
    } catch (e) {
      return m.reply('🤖 *Status AI*\n\n▪ Pollinations: GAGAL ❌ (' + String(e?.message || e).slice(0, 100) + ')\n▪ Status fitur: ' + (g.enabled ? 'AKTIF ✅' : 'MATI ❌'))
    }
  }
  const histCount = (() => { try { return globalThis.__raraAiB_hist ? globalThis.__raraAiB_hist.size : 0 } catch { return 0 } })()
  return m.reply([
    '🤖 *Pengaturan AI*', '',
    '▪ Status: ' + (g.enabled ? 'AKTIF ✅' : 'MATI ❌'),
    '▪ Provider: pollinations + free.ai (keyless)',
    '▪ Model teks: openai / qwen7b',
    '▪ Batas gratis: ~1 balasan / 45 detik per IP server',
    '▪ Sesi chat tersimpan: ' + histCount + ' pengirim', '',
    '*Perintah*',
    'ᯓ `' + prefix + 'aiset on` — nyalakan AI',
    'ᯓ `' + prefix + 'aiset off` — matikan AI',
    'ᯓ `' + prefix + 'aiset model` — daftar model',
    'ᯓ `' + prefix + 'aiset status` — cek backend live',
    'ᯓ `' + prefix + 'aiset reset` — hapus semua riwayat chat', '',
    '_API key tidak pernah diminta/disimpan lewat chat._'
  ].join('\n'))
}

handler.command = ['aiset', 'ai-set', 'ai']
handler.help = ['ai-set', 'ai-set on', 'ai-set off', 'ai-set model', 'ai-set status', 'ai-set reset', 'aiset']
handler.tags = ['ai']

module.exports = handler
handler.owner = true

// ---- helper bersama dari rara-aiB-aiset.js (dipertahankan untuk kompatibilitas) ----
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
