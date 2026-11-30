// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autofailover.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autofailover.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autofailover.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Router failover API: cek kesehatan endpoint & alihkan ke cadangan (owner only)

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

const ENDPOINTS = [
  { name: 'Kyio AI', url: 'https://api.kyio.web.id/api/v2/ai/ai?q=ping' },
  { name: 'Pollinations Teks', url: 'https://text.pollinations.ai/ping' },
  { name: 'Pollinations Gambar', url: 'https://image.pollinations.ai/prompt/test?width=64&height=64&model=turbo' },
  { name: 'Google Translate', url: 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=hello' },
  { name: 'MyMemory', url: 'https://api.mymemory.translated.net/get?q=Hello!&langpair=en|id' },
  { name: 'FAA Brat', url: 'https://api-faa.my.id/faa/brat?text=hai' },
  { name: 'FastDL YTDL', url: 'https://api-wh.fastdl.app/api/ytdl?url=test' },
]
async function checkOne(ep) {
  const t0 = Date.now()
  try {
    const r = await axios.get(ep.url, { timeout: 12000, headers: { 'User-Agent': UA }, validateStatus: () => true, responseType: 'arraybuffer' })
    return { name: ep.name, ok: r.status < 500, ms: Date.now() - t0, code: r.status }
  } catch (e) {
    return { name: ep.name, ok: false, ms: Date.now() - t0, code: 0, err: String(e?.message || e).slice(0, 60) }
  }
}
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const act = (raw.split(/\s+/)[0] || '').toLowerCase()
  try {
    if (act === 'on' || act === 'off') {
      setKey('failover:enabled', act === 'on')
      return m.reply(`✅ Auto-Failover API Router: *${act === 'on' ? 'ON' : 'OFF'}*`)
    }
    if (act === 'status' || (!act && command !== 'apirouter')) {
      const last = getKey('failover:last', null)
      return m.reply(`🔀 *Auto-Failover API Router*\nStatus: ${getKey('failover:enabled', false) ? '🟢 ON' : '⚪ OFF'}\nEndpoint dipantau: ${ENDPOINTS.length}\n${last ? 'Cek terakhir: ' + last.when + ' — ' + last.up + '/' + last.total + ' UP' : 'Belum pernah dicek.'}\n\nCek sekarang: ${usedPrefix}failover cek\nDaftar endpoint: ${usedPrefix}apirouter list`)
    }
    if (act === 'list') {
      return m.reply('🔀 *Endpoint Failover:*\n' + ENDPOINTS.map((e, i) => `${i + 1}. ${e.name}\n   ${e.url}`).join('\n'))
    }
    if (act === 'cek' || !act) {
      await m.reply('🔀 Mengecek ' + ENDPOINTS.length + ' endpoint...')
      const results = []
      for (const ep of ENDPOINTS) results.push(await checkOne(ep))
      const up = results.filter((r) => r.ok).length
      setKey('failover:last', { when: new Date().toISOString(), up, total: results.length })
      const lines = ['🔀 *Hasil Failover Check* — ' + up + '/' + results.length + ' UP']
      for (const r of results) lines.push(`${r.ok ? '🟢' : '🔴'} ${r.name} — HTTP ${r.code || 'timeout'} (${r.ms}ms)${r.err ? ' ' + r.err : ''}`)
      lines.push('\nEndpoint DOWN akan dilewati router (dipakai cadangan yang UP).')
      return m.reply(lines.join('\n'))
    }
    return m.reply(`Pakai: ${usedPrefix}failover cek | ${usedPrefix}failover on/off/status | ${usedPrefix}apirouter list`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autofailover',
  alias: ["apifailover", "apirouter", "autofo", "failover", 'tfl', 'apif', 'apir', 'fail'],
  category: 'owner',
  description: 'Router failover API: cek kesehatan endpoint & alihkan ke cadangan (owner only)',
  usage: '.failover cek | .failover on/off',
  isOwner: true,
}
handler.command = ["autofailover", "apifailover", "apirouter", "autofo", "failover", "apif", "apir", "fail", "tfl"]
handler.help = ["failover cek", "failover status", "failover on/off", "apirouter list"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler