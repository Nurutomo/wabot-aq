// Migrated from plugins-foreign/rara-rewrite/rara-aiA-zel3.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA-zel3.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA-zel3.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: chat AI per model via zelapi.eu.cc (butuh apikey — provider BLOCKED).
// Ditulis ulang: command sama, engine diganti free.ai tanpa key (cadangan pollinations text);
// tiap command memakai persona model sesuai label umumnya. Vision: deskripsi gambar dulu.
const axios = require('axios')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const FREEAI_CHAT = 'https://api.free.ai/v1/chat/'
const FREEAI_HEADERS = { 'content-type': 'application/json', origin: 'https://free.ai', 'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Mobile Safari/537.36', accept: '*/*' }
const POLL_IMG = 'https://image.pollinations.ai/prompt/'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function aiChat(system, user, maxTokens = 900) {
  const prompt = String(user || '').trim()
  if (!prompt) throw new Error('teks kosong')
  let lastErr = null
  try {
    const r = await axios.post(FREEAI_CHAT, { model: 'qwen7b', stream: false, max_tokens: maxTokens, lang: 'id', messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }, { headers: FREEAI_HEADERS, timeout: 60000, validateStatus: () => true })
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
async function fetchImage(url, timeoutMs = 90000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout: timeoutMs, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const ct = String(r.headers?.['content-type'] || '')
  if (r.status !== 200 || !ct.startsWith('image/')) throw new Error('server balas bukan gambar (HTTP ' + r.status + ', ' + ct + ')')
  const buf = Buffer.from(r.data)
  if (buf.length < 2048) throw new Error('gambar terlalu kecil, kemungkinan gagal')
  return buf
}
async function genImage(prompt, { image = '', width = 1024, height = 1024 } = {}) {
  let lastErr = null
  for (const model of ['flux', 'turbo']) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const q = new URLSearchParams({ model, width: String(width), height: String(height), nologo: 'true', seed: String(Math.floor(Math.random() * 100000)) })
        if (image) q.set('image', image)
        return await fetchImage(POLL_IMG + encodeURIComponent(prompt) + '?' + q.toString())
      } catch (e) { lastErr = e; await sleep(8000) }
    }
  }
  throw lastErr || new Error('gagal generate gambar')
}
async function uploadUguu(buffer, filename = 'image.jpg') {
  const fd = new FormData()
  fd.append('files[]', new Blob([buffer]), filename)
  const r = await axios.post('https://uguu.se/upload.php', fd, { timeout: 60000, validateStatus: () => true })
  const url = r.data?.files?.[0]?.url
  if (r.status !== 200 || !url) throw new Error('upload gambar gagal (HTTP ' + r.status + ')')
  return url
}
async function quotedImageUrl(m, text) {
  const urlMatch = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/i)
  if (urlMatch) return urlMatch[0]
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const buf = await q.download()
    if (buf && buf.length > 1000) return uploadUguu(buf, 'foto.jpg')
  }
  return null
}
async function describeImage(imageUrl) {
  const buf = await fetchImage(imageUrl, 60000)
  const mime = 'image/jpeg'
  const r = await axios.post('https://imageprompt.org/api/ai/prompts/image', { base64Url: `data:${mime};base64,${buf.toString('base64')}`, imageModelId: 0, language: 'en' }, { headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 (Linux; Android 10)', Origin: 'https://imageprompt.org', Referer: 'https://imageprompt.org/image-to-prompt' }, timeout: 60000, validateStatus: () => true })
  const d = r.data?.data?.prompt || r.data?.prompt || (typeof r.data === 'string' ? r.data : '')
  if (!d) throw new Error('imageprompt HTTP ' + r.status)
  return String(d).trim()
}
const isUrl = (s) => /^https?:\/\/\S+$/i.test(s || '')

const LABELS = {"zelaichat3": "Zel AI Chat", "zmistral": "Mistral AI", "zmonica": "Monica AI", "zmuslimai": "Muslim AI", "znaire": "Naire AI", "znova": "Nova AI", "znovaqore": "NovaQore AI", "zpollinations": "Pollinations AI", "zpolybuzz": "PolyBuzz AI", "zpowerbrain": "PowerBrain AI", "zquillbot": "QuillBot AI", "zqwen": "Qwen AI", "zqwenchat": "Qwen Chat", "zrecapio": "Recapio AI", "zriple": "Riple AI", "zsahabatai": "Sahabat AI", "zsakana": "Sakana AI", "zsdk": "SDK AI", "zshion": "Shion AI", "zskole": "Skole AI", "zspawn": "Spawn AI", "ztechanything": "TechAnything AI", "ztini": "Tini AI", "ztnai": "TN AI", "zunlimited": "Unlimited AI", "zvenice": "Venice AI", "zxdash": "XDash AI", "zzai": "Z AI", "zzenz": "Zenz AI"}
const VISION_CMDS = new Set(["zaskme", "zgeminilite", "zgeminivision"])
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'zlc': 'zelaichat3', 'zmis': 'zmistral', 'zmo': 'zmonica', 'zmu': 'zmuslimai', 'zn': 'znovaqore', 'zp': 'zpollinations', 'zpo': 'zpolybuzz', 'zpow': 'zpowerbrain', 'zq': 'zquillbot', 'zqw': 'zqwenchat', 'zr': 'zrecapio', 'zs': 'zsahabatai', 'zsa': 'zsakana', 'zt': 'ztechanything', 'zu': 'zunlimited', 'zv': 'zvenice' };
  command = _ALIASMAP[command] || command;
  const q = (text || '').trim()
  const label = LABELS[command] || 'Zel AI'
  if (VISION_CMDS.has(command)) {
    try {
      const img = await quotedImageUrl(m, text)
      if (img) {
        const desc = await describeImage(img)
        const ans = await aiChat(`Kamu asisten AI "${label}" yang bisa melihat gambar. Jawab dalam bahasa Indonesia, singkat dan jelas.`, `Deskripsi gambar: ${desc}\n\nPertanyaan user: ${q || 'Jelaskan gambar ini'}`)
        return m.reply(ans)
      }
    } catch (e) {
      return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
    }
  }
  if (!q) return m.reply(`Contoh: ${usedPrefix}${command} <pertanyaan>`)
  try {
    const ans = await aiChat(`Kamu asisten AI "${label}". Jawab dalam bahasa Indonesia, singkat, jelas, dan membantu.`, q)
    await m.reply(ans)
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'zelaichat3',
  alias: ["zelaichat3", "zmistral", "zmonica", "zmuslimai", "znaire", "znova", "znovaqore", "zpollinations", "zpolybuzz", "zpowerbrain", "zquillbot", "zqwen", "zqwenchat", "zrecapio", "zriple", "zsahabatai", "zsakana", "zsdk", "zshion", "zskole", "zspawn", "ztechanything", "ztini", "ztnai", "zunlimited", "zvenice", "zxdash", "zzai", "zzenz", "zlc", "zmis", "zmo", "zmu", "zn", "zp", "zpo", "zpow", "zq", "zqw", "zr", "zs", "zsa", "zt", "zu", "zv"].filter((c) => c !== 'zelaichat3'),
  category: 'ai',
  description: 'Kumpulan chat AI model zelaichat3 — 29 command',
  usage: '.zelaichat3 <pertanyaan>'
}
handler.command = ["zelaichat3", "zmistral", "zmonica", "zmuslimai", "znaire", "znova", "znovaqore", "zpollinations", "zpolybuzz", "zpowerbrain", "zquillbot", "zqwen", "zqwenchat", "zrecapio", "zriple", "zsahabatai", "zsakana", "zsdk", "zshion", "zskole", "zspawn", "ztechanything", "ztini", "ztnai", "zunlimited", "zvenice", "zxdash", "zzai", "zzenz", "zlc", "zmis", "zmo", "zmu", "zn", "zp", "zpo", "zpow", "zq", "zqw", "zr", "zs", "zsa", "zt", "zu", "zv"]
handler.help = ["zelaichat3 <pertanyaan>"]
handler.tags = ['ai']
module.exports = handler