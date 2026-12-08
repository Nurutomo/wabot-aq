// Migrated from plugins-foreign/rara-rewrite/rara-aiA-agentloop.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA-agentloop.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA-agentloop.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: loop agen iteratif (draf -> kritik diri -> final) via layanan AI Rara.
// Ditulis ulang sederhana dengan free.ai, state in-memory.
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

const LOOPS = new Map()
async function handler(m, { text, command, usedPrefix }) {
  const raw = (text || '').trim()
  const [sub, ...rest] = raw.split(/\s+/)
  try {
    if (sub === 'list') {
      const items = [...LOOPS.values()].filter((l) => l.owner === m.sender)
      return m.reply(items.length ? '🔁 Loop kamu:\n' + items.map((l) => `• ${l.id} — ${l.task.slice(0, 40)} (${l.status})`).join('\n') : 'Belum ada loop. Buat: ' + usedPrefix + 'agentloop <tugas>')
    }
    if (sub === 'hasil' && rest[0]) {
      const l = LOOPS.get(rest[0])
      if (!l || l.owner !== m.sender) return m.reply('Loop tidak ditemukan.')
      return m.reply(l.final ? `📋 Hasil ${l.id}:\n\n${l.final}` : 'Loop ' + l.id + ' masih ' + l.status + '.')
    }
    if (!raw) return m.reply(`Contoh: ${usedPrefix}agentloop buatkan ide konten TikTok tentang masakan`)
    const id = 'loop' + Date.now().toString(36)
    LOOPS.set(id, { id, owner: m.sender, task: raw, status: 'running', final: '' })
    await m.reply(`🔁 Loop ${id} dimulai (3 putaran: draf → kritik → final)...`)
    const draft = await aiChat('Kamu asisten yang mengerjakan tugas dengan cepat. Jawab dalam bahasa Indonesia.', raw, 700)
    const critique = await aiChat('Kamu pengkritik yang tajam. Perbaiki jawaban berikut: beri tahu kekurangan dan perbaiki isinya. Jawab dalam bahasa Indonesia.', `Tugas: ${raw}\n\nDraf:\n${draft}`, 700)
    const final = await aiChat('Kamu editor final. Gabungkan draf dan kritik menjadi jawaban akhir yang rapi dan siap dipakai. Jawab dalam bahasa Indonesia.', `Tugas: ${raw}\n\nDraf:\n${draft}\n\nKritik:\n${critique}`, 900)
    const loop = LOOPS.get(id)
    loop.status = 'done'
    loop.final = final
    await m.reply(`✅ Loop ${id} selesai:\n\n${final}`)
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'agentloop',
  alias: ["agentloop", "aicycle", "loopagent", "ag", "aicy", "loo"].filter((c) => c !== 'agentloop'),
  category: 'ai',
  description: 'Agent Loop — tugas diulang 3 putaran (draf, kritik, final)',
  usage: '.agentloop <tugas> | .agentloop list'
}
handler.command = ["agentloop", "aicycle", "loopagent", "ag", "aicy", "loo"]
handler.help = ["agentloop <tugas>", "agentloop list"]
handler.tags = ['ai']
module.exports = handler