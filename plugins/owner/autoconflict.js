// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autoconflict.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autoconflict.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autoconflict.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Detektor konflik & saran de-eskalasi berbasis AI (owner only)

const axios = require('axios')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function aiChat(system, user, maxTokens = 900) {
  const prompt = String(user || '').trim()
  if (!prompt) throw new Error('teks kosong')
  let lastErr = null
  try {
    const r = await axios.post('https://api.free.ai/v1/chat/', { model: 'qwen7b', stream: false, max_tokens: maxTokens, lang: 'id', messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }, { headers: { 'content-type': 'application/json', origin: 'https://free.ai', 'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Mobile Safari/537.36', accept: '*/*' }, timeout: 60000, validateStatus: () => true })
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

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, ...rest] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'on' || act === 'off') {
      setKey('autoconflict:enabled', act === 'on')
      return m.reply(`✅ Auto-Conflict Detector: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nCatatan: deteksi otomatis di pesan masuk butuh hook dispatcher (belum dihubungkan); pakai .autoconflict cek <teks> untuk cek manual.' : ''))
    }
    if (act === 'status' || !act) {
      return m.reply(`🕊️ *Auto-Conflict Detector*\nStatus: ${getKey('autoconflict:enabled', false) ? '🟢 ON' : '⚪ OFF'}\n\nCek manual: ${usedPrefix}autoconflict cek <teks pesan yang dicurigai memicu konflik>`)
    }
    if (act === 'cek') {
      const msg = rest.join(' ').trim()
      if (!msg) return m.reply(`Pakai: ${usedPrefix}autoconflict cek <teks>`)
      await m.reply('🔍 Menganalisis potensi konflik...')
      const out = await aiChat('Kamu penengah konflik grup WhatsApp. Analisis teks berikut: beri level risiko konflik (RENDAH/SEDANG/TINGGI), satu kalimat alasan, lalu satu saran balasan yang meredakan suasana (maks 2 kalimat). Jawab dalam bahasa Indonesia, ringkas.', msg, 500)
      return m.reply(`🕊️ *Analisis Konflik*\nTeks: "${msg.slice(0, 200)}"\n\n${out}`)
    }
    return m.reply(`Pakai: ${usedPrefix}autoconflict cek <teks> | ${usedPrefix}autoconflict on/off/status`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autoconflict',
  alias: ["aconflict", "antikonflik", "autoresolve", "conflictdetector", 'tcnf', 'aco', 'ntkn', 'trsl', 'cnfl'],
  category: 'owner',
  description: 'Detektor konflik & saran de-eskalasi berbasis AI (owner only)',
  usage: '.autoconflict cek <teks> | .autoconflict on/off',
  isOwner: true,
}
handler.command = ["autoconflict", "aconflict", "antikonflik", "autoresolve", "conflictdetector", "aco", "cnfl", "ntkn", "tcnf", "trsl"]
handler.help = ["autoconflict cek <teks>", "autoconflict on/off", "autoconflict status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler