// Migrated from plugins-foreign/rara-rewrite/rara-aiA-leaderboard.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA-leaderboard.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA-leaderboard.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: leaderboard RPG/minigame/couple/aktivitas dari database Rara.
// Ditulis ulang: baca global.db wabot sendiri (money/exp/level/limit/diamond).
// Command tanpa data di wabot (couple/cinta, minigame, boss, dungeon, pvp, energi, aktif)
// dan yang bentrok (aktif, topaktif) di-DROP.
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

const METRICS = {
  topbalance: ['money', '💰 TOP BALANCE (Money)'], topgold: ['money', '💰 TOP GOLD (Money)'], topkoin: ['money', '🪙 TOP KOIN (Money)'],
  topexp: ['exp', '✨ TOP EXP'], toplimit: ['limit', '🎟️ TOP LIMIT'],
  topgems: ['diamond', '💎 TOP GEMS (Diamond)'], topplayer: ['exp', '🏆 TOP PLAYER (by EXP)'],
  toprpg: ['exp', '🏆 TOP RPG (by EXP)'], lbrpg: ['exp', '🏆 LEADERBOARD RPG (by EXP)'],
  leaderboardrpg: ['exp', '🏆 LEADERBOARD RPG (by EXP)'], papanrpg: ['exp', '🏆 PAPAN RPG (by EXP)'],
}
function fmt(n) { return Number(n || 0).toLocaleString('id-ID') }
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ld': 'leaderboardrpg', 'papa': 'papanperingkat', 'ppn': 'papanrpg', 'topb': 'topbalance', 'topg': 'topgold', 'topp': 'topplayer', 'tpg': 'topgems', 'tpk': 'topkoin', 'tpl': 'toplimit' };
  command = _ALIASMAP[command] || command;
  try {
    const users = (global.db && global.db.data && global.db.data.users) || {}
    const rows = Object.entries(users).filter(([, u]) => u && !u.banned)
    if (!rows.length) return m.reply('Belum ada data pemain.')
    if (command === 'papanperingkat') {
      return m.reply(['🏆 *PAPAN PERINGKAT*', '', '• ' + usedPrefix + 'topbalance — peringkat money', '• ' + usedPrefix + 'topexp — peringkat exp', '• ' + usedPrefix + 'toplimit — peringkat limit', '• ' + usedPrefix + 'topgems — peringkat diamond', '• ' + usedPrefix + 'toprpg — peringkat RPG'].join('\n'))
    }
    const [field, title] = METRICS[command] || ['exp', '🏆 TOP']
    const top = rows.map(([jid, u]) => ({ jid, name: u.name || jid.split('@')[0], val: Number(u[field] || 0), level: Number(u.level || 0) })).sort((a, b) => b.val - a.val).slice(0, 10)
    const medal = ['🥇', '🥈', '🥉']
    const lines = top.map((r, i) => `${medal[i] || (i + 1) + '.'} ${r.name} — ${fmt(r.val)}${field === 'exp' ? ' (Lv ' + r.level + ')' : ''}`)
    await m.reply([title, '', ...lines].join('\n'))
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'leaderboardrpg',
  alias: ["lbrpg", "leaderboardrpg", "papanperingkat", "papanrpg", "topbalance", "topgold", "topkoin", "topexp", "toplimit", "topgems", "topplayer", "toprpg", "ld", "papa", "ppn", "topb", "topg", "tpk", "tpl", "tpg", "topp"].filter((c) => c !== 'leaderboardrpg'),
  category: 'ai',
  description: 'Leaderboard — peringkat pemain dari database bot (money/exp/level/limit/diamond)',
  usage: '.toprpg | .topbalance | .topexp | .toplimit | .topgems'
}
handler.command = ["lbrpg", "leaderboardrpg", "papanperingkat", "papanrpg", "topbalance", "topgold", "topkoin", "topexp", "toplimit", "topgems", "topplayer", "toprpg", "ld", "papa", "ppn", "topb", "topg", "topp", "tpg", "tpk", "tpl"]
handler.help = ["toprpg", "topbalance", "topexp", "toplimit", "topgems"]
handler.tags = ['ai']
module.exports = handler