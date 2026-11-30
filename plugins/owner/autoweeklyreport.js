// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autoweeklyreport.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autoweeklyreport.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autoweeklyreport.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Laporan mingguan grup: statistik + insight AI (owner only)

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

async function handler(m, { text, command, groupMetadata, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'on' || act === 'off') {
      setKey('weeklyreport:enabled', act === 'on')
      if (act === 'on') setKey('weeklyreport:hari', a || 'Senin')
      return m.reply(`✅ Weekly Report: *${act === 'on' ? 'ON (tiap ' + (a || 'Senin') + ')' : 'OFF'}*` + (act === 'on' ? '\nCatatan: laporan berkala butuh scheduler dispatcher (belum dihubungkan); pakai .weeklyreport now untuk laporan manual.' : ''))
    }
    if (act === 'status' || !act) {
      return m.reply(`📊 *Weekly Group Report*\nStatus: ${getKey('weeklyreport:enabled', false) ? '🟢 ON' : '⚪ OFF'}\nHari: ${getKey('weeklyreport:hari', 'Senin')}\n\nLaporan manual (di grup): ${usedPrefix}weeklyreport now`)
    }
    if (act === 'now') {
      if (!m.isGroup) return m.reply('Perintah ini hanya bisa dipakai di dalam grup.')
      const meta = groupMetadata || {}
      const parts = meta.participants || []
      const admins = parts.filter((p) => p.admin).length
      const subj = meta.subject || m.chat
      await m.reply('📊 Menyusun laporan mingguan...')
      const insight = await aiChat('Kamu analis komunitas WhatsApp. Buat 3-4 kalimat insight mingguan untuk grup bernama "' + subj + '" dengan ' + parts.length + ' member (' + admins + ' admin). Beri saran konkret menjaga grup tetap aktif minggu depan. Bahasa Indonesia, jangan mengarang angka aktivitas spesifik.', 'Grup ' + subj + ': ' + parts.length + ' member, ' + admins + ' admin.', 400)
      return m.reply(`📊 *Laporan Mingguan — ${subj}*\n\n👥 Member: ${parts.length} (admin: ${admins})\n📅 Periode: minggu ini\n\n💡 *Insight:*\n${insight}`)
    }
    return m.reply(`Pakai: ${usedPrefix}weeklyreport now | ${usedPrefix}weeklyreport on/off [hari]`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autoweeklyreport',
  alias: ["groupinsights", "weeklyinsights", "weeklyreport", "twk", "gts", "wkl", "wkly"],
  category: 'owner',
  description: 'Laporan mingguan grup: statistik + insight AI (owner only)',
  usage: '.weeklyreport now | .weeklyreport on/off',
  isOwner: true,
}
handler.command = ["autoweeklyreport", "groupinsights", "weeklyinsights", "weeklyreport", "gts", "twk", "wkl", "wkly"]
handler.help = ["weeklyreport now", "weeklyreport on/off [hari]", "weeklyreport status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler