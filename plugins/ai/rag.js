// Migrated from plugins-foreign/rara-rewrite/rara-aiA-rag.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA-rag.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA-rag.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: simpan dokumen (PDF/DOCX/TXT) lalu tanya isinya via AI.
// Ditulis ulang: store JSON lokal + retrieval kata kunci + free.ai. PDF/DOCX tidak diparse.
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

const fs = require('fs')
const path = require('path')
const STORE = path.join(process.cwd(), 'tmp', 'rara-aiA-rag.json')
function loadStore() {
  try { return JSON.parse(fs.readFileSync(STORE, 'utf-8')) } catch { return {} }
}
function saveStore(db) {
  fs.mkdirSync(path.dirname(STORE), { recursive: true })
  fs.writeFileSync(STORE, JSON.stringify(db, null, 2))
}
function chunksOf(text) {
  const out = []
  for (let i = 0; i < text.length; i += 600) out.push(text.slice(i, i + 600))
  return out
}
async function quotedText(m) {
  const q = m.quoted
  if (!q) return ''
  if (q.text) return String(q.text)
  if (typeof q.download === 'function') {
    try { const buf = await q.download(); return buf.toString('utf-8').slice(0, 20000) } catch { return '' }
  }
  return ''
}
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'tany': 'tanyadokumen' };
  command = _ALIASMAP[command] || command;
  const raw = (text || '').trim()
  const [sub, ...rest] = raw.split(/\s+/)
  const arg = rest.join(' ').trim()
  const db = loadStore()
  const userDocs = db[m.sender] || {}
  try {
    if (command === 'rag' || command === 'ragdoc') {
      if (sub === 'add') {
        const name = arg.split(/\s+/)[0]
        if (!name) return m.reply(`Format: ${usedPrefix}rag add <nama> (reply teks/dokumen)`)
        const t = await quotedText(m)
        if (!t || t.length < 10) return m.reply('Reply ke pesan teks/dokumen yang mau diingat, lalu ketik ' + usedPrefix + 'rag add ' + name)
        userDocs[name] = { text: t.slice(0, 20000), chunks: chunksOf(t.slice(0, 20000)), savedAt: Date.now() }
        db[m.sender] = userDocs
        saveStore(db)
        return m.reply(`✅ Dokumen "${name}" diingat (${userDocs[name].chunks.length} potongan).\nTanya isinya: ${usedPrefix}rag ask <pertanyaan>`)
      }
      if (sub === 'list') {
        const names = Object.keys(userDocs)
        return m.reply(names.length ? '📚 Dokumen tersimpan:\n' + names.map((n) => '• ' + n).join('\n') : 'Belum ada dokumen. Simpan dulu: ' + usedPrefix + 'rag add <nama> (reply teks)')
      }
      if (sub === 'del') {
        if (!userDocs[arg]) return m.reply('Dokumen "' + arg + '" tidak ditemukan.')
        delete userDocs[arg]
        db[m.sender] = userDocs
        saveStore(db)
        return m.reply('🗑️ Dokumen "' + arg + '" dihapus.')
      }
      if (sub === 'ask') {
        if (!arg) return m.reply(`Format: ${usedPrefix}rag ask <pertanyaan>`)
      } else {
        return m.reply(`Perintah RAG:\n• ${usedPrefix}rag add <nama> (reply teks/dokumen)\n• ${usedPrefix}rag ask <pertanyaan>\n• ${usedPrefix}rag list\n• ${usedPrefix}rag del <nama>`)
      }
    }
    const question = (command === 'rag' || command === 'ragdoc') ? arg : raw
    if (!question) return m.reply(`Format: ${usedPrefix}${command} <pertanyaan>`)
    const allChunks = []
    for (const [name, doc] of Object.entries(userDocs)) {
      for (const c of doc.chunks) allChunks.push({ name, c })
    }
    if (!allChunks.length) return m.reply('Belum ada dokumen tersimpan. Simpan dulu: ' + usedPrefix + 'rag add <nama> (reply teks)')
    const words = question.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2)
    const scored = allChunks.map((x) => ({ ...x, score: words.reduce((s, w) => s + (x.c.toLowerCase().includes(w) ? 1 : 0), 0) })).sort((a, b) => b.score - a.score).slice(0, 3)
    const ctx = scored.map((x) => `[${x.name}] ${x.c}`).join('\n---\n')
    const ans = await aiChat('Kamu asisten yang menjawab HANYA dari dokumen yang diberikan. Jawab dalam bahasa Indonesia. Kalau jawaban tidak ada di dokumen, katakan "tidak ada di dokumen".', `Pertanyaan: ${question}\n\nDokumen:\n${ctx}`)
    await m.reply(ans + '\n\n📎 Sumber: ' + [...new Set(scored.map((x) => x.name))].join(', '))
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rag',
  alias: ["docai", "rag", "ragdoc", "tanyadokumen", "tany"].filter((c) => c !== 'rag'),
  category: 'ai',
  description: 'RAG — simpan dokumen lalu tanya isinya (AI)',
  usage: '.rag add <nama> (reply teks/dokumen) | .rag ask <pertanyaan>'
}
handler.command = ["docai", "rag", "ragdoc", "tanyadokumen", "tany"]
handler.help = ["rag add <nama> (reply teks)", "rag ask <pertanyaan>", "rag list"]
handler.tags = ['ai']
module.exports = handler