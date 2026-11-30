// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autoapicheck.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autoapicheck.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autoapicheck.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Monitor kesehatan API yang dipakai bot (owner only)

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

const APIS = [
  { name: 'Kyio AI', url: 'https://api.kyio.web.id/api/v2/ai/ai?q=ping' },
  { name: 'Pollinations Teks', url: 'https://text.pollinations.ai/ping' },
  { name: 'Pollinations Gambar', url: 'https://image.pollinations.ai/prompt/test?width=64&height=64&model=turbo' },
  { name: 'Google Translate', url: 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=hello' },
  { name: 'MyMemory', url: 'https://api.mymemory.translated.net/get?q=Hello!&langpair=en|id' },
  { name: 'Free.ai Chat', url: 'https://api.free.ai/v1/chat/' },
  { name: 'FAA Brat', url: 'https://api-faa.my.id/faa/brat?text=hai' },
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
async function runCheck() {
  const results = []
  for (const ep of APIS) results.push(await checkOne(ep))
  const up = results.filter((r) => r.ok).length
  setKey('autoapicheck:last', { when: new Date().toISOString(), up, total: results.length, results })
  return { up, total: results.length, results }
}
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'on') {
      const n = parseInt(a, 10)
      if (!n || n < 5 || n > 120) return m.reply('Interval 5-120 menit.\nPakai: ' + usedPrefix + 'autoapicheck on <menit>')
      setKey('autoapicheck:enabled', true)
      setKey('autoapicheck:interval', n)
      return m.reply(`✅ API Monitor: ON (cek tiap ${n} menit, hasil dicatat — lihat .autoapicheck status).\nCatatan: pengecekan berkala jalan saat perintah dipanggil; interval otomatis penuh butuh scheduler dispatcher.`)
    }
    if (act === 'off') {
      setKey('autoapicheck:enabled', false)
      return m.reply('✅ API Monitor: OFF.')
    }
    if (act === 'status' || !act) {
      const last = getKey('autoapicheck:last', null)
      const lines = [`🔬 *Auto API Health Monitor*`, `Status: ${getKey('autoapicheck:enabled', false) ? '🟢 ON' : '⚪ OFF'}${getKey('autoapicheck:enabled', false) ? ' (tiap ' + getKey('autoapicheck:interval', 30) + ' mnt)' : ''}`, `API dipantau: ${APIS.length}`]
      if (last) {
        lines.push(`Cek terakhir: ${last.when.slice(0, 19).replace('T', ' ')} — ${last.up}/${last.total} OK`)
        for (const r of last.results) lines.push(`${r.ok ? '🟢' : '🔴'} ${r.name} — HTTP ${r.code || 'timeout'} (${r.ms}ms)`)
      } else lines.push('Belum pernah dicek.')
      lines.push(`\nCek sekarang: ${usedPrefix}autoapicheck cek`)
      return m.reply(lines.join('\n'))
    }
    if (act === 'cek') {
      await m.reply('🔬 Mengecek ' + APIS.length + ' API...')
      const { up, total, results } = await runCheck()
      const lines = ['🔬 *Hasil API Check* — ' + up + '/' + total + ' OK']
      for (const r of results) lines.push(`${r.ok ? '🟢' : '🔴'} ${r.name} — HTTP ${r.code || 'timeout'} (${r.ms}ms)${r.err ? ' ' + r.err : ''}`)
      return m.reply(lines.join('\n'))
    }
    return m.reply(`Pakai: ${usedPrefix}autoapicheck cek | ${usedPrefix}autoapicheck on <menit>/off/status`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autoapicheck',
  alias: ["apimonitor", "apiscan", "apisurgeon", 'auk', 'api', 'apis', 'psr'],
  category: 'owner',
  description: 'Monitor kesehatan API yang dipakai bot (owner only)',
  usage: '.autoapicheck cek | .autoapicheck on <menit>',
  isOwner: true,
}
handler.command = ["autoapicheck", "apimonitor", "apiscan", "apisurgeon", "api", "apis", "auk", "psr"]
handler.help = ["autoapicheck cek", "autoapicheck on <menit>", "autoapicheck off", "autoapicheck status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler