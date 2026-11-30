// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autocontent.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autocontent.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autocontent.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Penjadwal konten AI: buat & kirim postingan terjadwal (owner only)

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

const jobs = new Map()
let seq = 0
async function genPost(topic) {
  return aiChat('Kamu penulis konten WhatsApp Channel. Buat satu postingan menarik tentang topik berikut: teks utama 2-4 kalimat + 3-5 hashtag relevan. Bahasa Indonesia, gaya santai, tanpa mengarang fakta spesifik (tanggal, harga, nama orang).', topic, 500)
}
function nextAt(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!m) return -1
  const now = new Date(); const at = new Date(now)
  at.setHours(parseInt(m[1], 10), parseInt(m[2], 10), 0, 0)
  if (at <= now) at.setDate(at.getDate() + 1)
  return at - now
}
async function handler(m, { conn, text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, ...rest] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'buat') {
      const topic = rest.join(' ').trim()
      if (!topic) return m.reply(`Pakai: ${usedPrefix}autocontent buat <topik>\nContoh: ${usedPrefix}autocontent buat tips hemat baterai HP`)
      await m.reply('✍️ Menulis konten...')
      const post = await genPost(topic)
      return m.reply(`📝 *Konten: ${topic}*\n\n${post}`)
    }
    if (act === 'jadwal') {
      const hhmm = rest[0] || ''
      const topic = rest.slice(1).join(' ').trim()
      const delay = nextAt(hhmm)
      if (delay < 0 || !topic) return m.reply(`Pakai: ${usedPrefix}autocontent jadwal <HH:MM> <topik>\nContoh: ${usedPrefix}autocontent jadwal 07:00 motivasi pagi`)
      const id = 'konten' + (++seq)
      const chat = m.chat
      const timer = setTimeout(async () => {
        jobs.delete(id)
        try {
          const post = await genPost(topic)
          const sock = conn?.sock || conn
          await sock.sendMessage(chat, { text: `📝 *Konten terjadwal: ${topic}*\n\n${post}` })
        } catch (e) { console.error('[autocontent]', id, e?.message || e) }
      }, delay)
      jobs.set(id, { id, topic, hhmm, at: Date.now() + delay, timer })
      const jam = Math.floor(delay / 3600000); const mnt = Math.round((delay % 3600000) / 60000)
      return m.reply(`✅ Konten "${topic}" dijadwalkan jam ${hhmm} (dalam ${jam}j ${mnt}m, id: ${id}).\nBatalkan: ${usedPrefix}autocontent stop ${id}`)
    }
    if (act === 'list') {
      if (!jobs.size) return m.reply('📋 Belum ada konten terjadwal.\nPakai: ' + usedPrefix + 'autocontent jadwal <HH:MM> <topik>')
      return m.reply('📋 *Konten Terjadwal:*\n' + [...jobs.values()].map((j) => `• ${j.id} — "${j.topic}" jam ${j.hhmm}`).join('\n'))
    }
    if (act === 'stop' && rest[0]) {
      const j = jobs.get(rest[0])
      if (!j) return m.reply('Jadwal ' + rest[0] + ' tidak ditemukan.')
      clearTimeout(j.timer); jobs.delete(rest[0])
      return m.reply(`✅ Jadwal ${rest[0]} dibatalkan.`)
    }
    if (act === 'status' || !act) {
      return m.reply(`📝 *Auto-Content Scheduler*\nTerjadwal aktif: ${jobs.size}\n\nBuat langsung: ${usedPrefix}autocontent buat <topik>\nJadwalkan: ${usedPrefix}autocontent jadwal <HH:MM> <topik>\nLihat: ${usedPrefix}autocontent list`)
    }
    return m.reply(`Pakai: ${usedPrefix}autocontent buat <topik> | ${usedPrefix}autocontent jadwal <HH:MM> <topik> | ${usedPrefix}autocontent list/stop`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autocontent',
  alias: ["autoschedule", "autoscheduler", "contentbot", 'tcnt', 'tsc', 'tsch', 'cntn'],
  category: 'owner',
  description: 'Penjadwal konten AI: buat & kirim postingan terjadwal (owner only)',
  usage: '.autocontent buat <topik> | .autocontent jadwal <HH:MM> <topik>',
  isOwner: true,
}
handler.command = ["autocontent", "autoschedule", "autoscheduler", "contentbot", "cntn", "tcnt", "tsc", "tsch"]
handler.help = ["autocontent buat <topik>", "autocontent jadwal <HH:MM> <topik>", "autocontent list", "autocontent stop <id>"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler