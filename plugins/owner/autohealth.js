// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autohealth.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autohealth.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autohealth.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Cek kesehatan bot & API (owner only)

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
  const [sub, a] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'on' || act === 'off') {
      setKey('autohealth:enabled', act === 'on')
      if (act === 'on') setKey('autohealth:interval', parseInt(a, 10) || 30)
      return m.reply(`✅ Auto Health Check: *${act === 'on' ? 'ON (tiap ' + (parseInt(a, 10) || 30) + ' menit)' : 'OFF'}*`)
    }
    if (act === 'status' && !a) {
      return m.reply(`💚 *Auto Health Check*\nStatus: ${getKey('autohealth:enabled', false) ? '🟢 ON' : '⚪ OFF'}\nInterval: ${getKey('autohealth:interval', 30)} menit\n\nCek sekarang: ${usedPrefix}autohealth now`)
    }
    const mem = process.memoryUsage()
    let apiLine = 'AI (free.ai): tidak dicek'
    try {
      const t0 = Date.now()
      const r = await axios.get('https://text.pollinations.ai/ping', { timeout: 8000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      apiLine = `API Pollinations: HTTP ${r.status} (${Date.now() - t0}ms)`
    } catch (e) { apiLine = 'API Pollinations: GAGAL (' + String(e?.message || e).slice(0, 60) + ')' }
    return m.reply(`💚 *Health Check Bot*\nUptime: ${Math.floor(process.uptime() / 3600)}j ${Math.floor((process.uptime() % 3600) / 60)}m ${Math.floor(process.uptime() % 60)}d\nRAM proses: ${(mem.rss / 1048576).toFixed(1)} MB · Heap: ${(mem.heapUsed / 1048576).toFixed(1)} / ${(mem.heapTotal / 1048576).toFixed(1)} MB\nNode: ${process.version} · Platform: ${process.platform}\n${apiLine}`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autohealth',
  alias: ["aphealth", "apicheck", 'thlt', 'aph', 'apic'],
  category: 'owner',
  description: 'Cek kesehatan bot & API (owner only)',
  usage: '.autohealth now | .autohealth on/off',
  isOwner: true,
}
handler.command = ["autohealth", "aphealth", "apicheck", "aph", "apic", "thlt"]
handler.help = ["autohealth now", "autohealth on/off <menit>", "autohealth status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler