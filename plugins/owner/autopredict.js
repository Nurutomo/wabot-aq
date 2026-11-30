// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autopredict.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autopredict.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autopredict.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Insight & prediksi otomatis berbasis AI (owner only)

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
      setKey('autopredict:enabled', act === 'on')
      return m.reply(`✅ Auto-Predictive Insights: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nCatatan: insight berkala butuh data aktivitas + scheduler (belum dihubungkan); pakai .autopredict <topik> untuk insight manual.' : ''))
    }
    if (act === 'status' || !act) {
      return m.reply(`🔮 *Auto-Predictive Insights*\nStatus: ${getKey('autopredict:enabled', false) ? '🟢 ON' : '⚪ OFF'}\n\nInsight manual: ${usedPrefix}autopredict <topik>\nContoh: ${usedPrefix}autopredict aktivitas member grup minggu ini`)
    }
    await m.reply('🔮 Menganalisis & memprediksi...')
    const out = await aiChat('Kamu analis komunitas WhatsApp. Beri insight prediktif tentang topik berikut: 1) tren yang mungkin terjadi, 2) risiko/peluang, 3) satu rekomendasi konkret untuk owner. Tulis dalam bahasa Indonesia, ringkas (maks 150 kata), dan tegaskan bahwa ini perkiraan berbasis pola umum, bukan kepastian.', raw, 700)
    return m.reply(`🔮 *Prediksi: ${raw.slice(0, 80)}*\n\n${out}\n\n_Ini perkiraan model AI, bukan kepastian._`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autopredict',
  alias: ["autopredictinsight", "autopredictive", "insightai", "predictinsight", 'tpr', 'tprd', 'ave', 'insi', 'pred'],
  category: 'owner',
  description: 'Insight & prediksi otomatis berbasis AI (owner only)',
  usage: '.autopredict <topik> | .autopredict on/off',
  isOwner: true,
}
handler.command = ["autopredict", "autopredictinsight", "autopredictive", "insightai", "predictinsight", "ave", "insi", "pred", "tpr", "tprd"]
handler.help = ["autopredict <topik>", "autopredict on/off", "autopredict status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler