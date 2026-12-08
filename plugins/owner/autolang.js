// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autolang.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autolang.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autolang.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Deteksi & terjemah bahasa otomatis via Google Translate publik (owner only)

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

async function gtranslate(text, sl, tl) {
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + encodeURIComponent(sl) + '&tl=' + encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text)
  const r = await axios.get(url, { timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status !== 200) throw new Error('Google Translate HTTP ' + r.status)
  const d = typeof r.data === 'string' ? JSON.parse(r.data) : r.data
  const translated = (d?.[0] || []).map((s) => s?.[0] || '').join('')
  const detected = d?.[2] || d?.[8]?.[0]?.[0] || sl
  return { translated, detected }
}
async function myMemoryTranslate(text, from, to) {
  const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=' + encodeURIComponent(from + '|' + to)
  const r = await axios.get(url, { timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status !== 200) throw new Error('MyMemory HTTP ' + r.status)
  const t = String(r.data?.responseData?.translatedText || '').trim()
  if (!t || /^'.*INVALID/.test(t)) throw new Error('MyMemory tidak mengembalikan terjemahan')
  return t
}
async function translateWithFallback(text, target) {
  try {
    const g = await gtranslate(text, 'auto', target)
    if (g.translated) return g
  } catch (e) { /* jatuh ke MyMemory */ }
  const sources = target === 'id' ? ['en'] : ['id', 'en']
  for (const src of sources) {
    if (src === target) continue
    try {
      const t = await myMemoryTranslate(text, src, target)
      if (t && t.toLowerCase() !== text.toLowerCase()) return { translated: t, detected: src + ' (via MyMemory)' }
    } catch {}
  }
  throw new Error('Google Translate 429 (rate-limit IP bersama) & fallback MyMemory tidak memberi hasil')
}
const EN_WORDS = new Set('the is are you hello world how today this that and for with have has was were will would can could should your my our their his her its not yes no please thank morning evening good bad big small'.split(' '))
const ID_WORDS = new Set('yang dan di ke dari saya kamu halo dunia ini itu adalah tidak dengan untuk hari apa siapa selamat pagi siang sore malam baik besar kecil terima kasih tolong maaf sudah belum lagi juga'.split(' '))
function detectLocal(text) {
  const words = String(text || '').toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean)
  let en = 0; let id = 0
  for (const w of words) { if (EN_WORDS.has(w)) en++; if (ID_WORDS.has(w)) id++ }
  if (en === 0 && id === 0) return null
  return en >= id ? 'en' : 'id'
}
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'au2': 'autotranslate2', 'ln': 'langdetect', 'tlng': 'autolang' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const raw = String(text || '').trim()
  try {
    if (cmd === 'autotranslate2') {
      const act = (raw.split(/\s+/)[0] || '').toLowerCase()
      if (act === 'on' || act === 'off') {
        setKey('autolang:enabled', act === 'on')
        return m.reply(`✅ Auto-Translate: *${act === 'on' ? 'ON' : 'OFF'}*` + (act === 'on' ? '\nCatatan: terjemah otomatis pesan masuk butuh hook dispatcher (belum dihubungkan).' : ''))
      }
      return m.reply(`🌐 *Auto-Translate*\nStatus: ${getKey('autolang:enabled', false) ? '🟢 ON' : '⚪ OFF'}\n\nTerjemah manual: ${usedPrefix}autolang en <teks> · ${usedPrefix}langdetect <teks>`)
    }
    if (cmd === 'langdetect') {
      if (!raw) return m.reply(`Pakai: ${usedPrefix}langdetect <teks>\nContoh: ${usedPrefix}langdetect Hello world, how are you?`)
      try {
        const { detected } = await gtranslate(raw.slice(0, 500), 'auto', 'en')
        return m.reply(`🌐 *Deteksi Bahasa*\nTeks: "${raw.slice(0, 120)}"\nBahasa terdeteksi: *${detected}*`)
      } catch (e) {
        const local = detectLocal(raw)
        if (local) return m.reply(`🌐 *Deteksi Bahasa* (perkiraan lokal — Google Translate rate-limit 429)\nTeks: "${raw.slice(0, 120)}"\nBahasa terdeteksi: *${local}*`)
        throw e
      }
    }
    if (!raw) return m.reply(`Pakai: ${usedPrefix}autolang <kode-bahasa> <teks>\nContoh: ${usedPrefix}autolang en Halo dunia\nTanpa kode = terjemah ke Indonesia.\nKode umum: en, id, ar, ja, ko, zh-CN, es, fr, de`)
    const parts = raw.split(/\s+/)
    let target = 'id'
    let src = raw
    if (/^[a-z]{2}(-[A-Z]{2})?$/.test(parts[0]) && parts.length > 1) { target = parts[0]; src = parts.slice(1).join(' ') }
    const { translated, detected } = await translateWithFallback(src.slice(0, 1000), target)
    return m.reply(`🌐 *Terjemahan* (${detected} → ${target})\nAsli: ${src.slice(0, 300)}\n\n${translated || '(tidak ada hasil)'}`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autolang',
  alias: ["autotranslate2", "langdetect", 'tlng', 'au2', 'ln'],
  category: 'owner',
  description: 'Deteksi & terjemah bahasa otomatis via Google Translate publik (owner only)',
  usage: '.langdetect <teks> | .autolang en <teks>',
  isOwner: true,
}
handler.command = ["autolang", "autotranslate2", "langdetect", "au2", "ln", "tlng"]
handler.help = ["langdetect <teks>", "autolang <kode> <teks>", "autolang <teks>", "autotranslate2 on/off"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler