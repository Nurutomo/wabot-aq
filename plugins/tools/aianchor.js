// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aianchor.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aianchor.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aianchor.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aianchor.js): .aianchor <teks> [tone=...] membacakan teks sebagai voice note; .aianchor news <topik> meminta AI menulis naskah berita singkat lalu membacakannya; .aianchor auto on/off/cron/topics/status menjadwalkan berita otomatis.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Referensi memakai Gemini TTS bila ada key (tidak ada di bot ini) dan jatuh ke Google Translate TTS tanpa key — rewrite ini langsung memakai jalur tanpa key itu (translate_tts, diverifikasi live 200 dari VPS) + ffmpeg ke opus untuk voice note. Penjadwalan auto memakai timer proses (bukan cron lib) dan mengirim ke chat yang mengaktifkan, bukan ke saluran — perlu JID saluran bila mau ke channel.

const AI_URL = 'https://apiii-xrina.my.id/ai/blackbox-ai'
const AI_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// AI teks tanpa key milik bot sendiri (endpoint publik yang sama dipakai
// plugin ai/blackbox.js bot ini; diverifikasi live dari VPS 2026-11-29).
async function askAI(prompt) {
  const q = String(prompt || '').trim()
  if (!q) throw new Error('prompt kosong')
  const url = AI_URL + '?text=' + encodeURIComponent(q.slice(0, 4000))
  let lastErr = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 45000)
      let res
      try {
        res = await fetch(url, { headers: { 'User-Agent': AI_UA, Accept: 'application/json' }, signal: ctrl.signal })
      } finally { clearTimeout(timer) }
      const body = await res.text()
      let data = null
      try { data = JSON.parse(body) } catch {}
      const ans = (data && (data?.data?.response || data?.result || data?.answer || data?.data)) || ''
      if (typeof ans === 'string' && ans.trim()) return ans.trim()
      if (res.status === 403 || res.status === 429 || res.status >= 500) { lastErr = new Error('AI sibuk (HTTP ' + res.status + ')'); await sleep(1500 * (attempt + 1)); continue }
      throw new Error('AI tidak mengembalikan jawaban')
    } catch (e) {
      lastErr = e
      if (attempt < 2) await sleep(1200 * (attempt + 1))
    }
  }
  throw lastErr || new Error('AI gagal')
}

// Penyimpanan di global.db bot (lowdb, ditulis berkala oleh main.js); bila
// tidak ada (mis. smoke test), jatuh ke memori proses.
const MEM = (globalThis.__raraOtherB || (globalThis.__raraOtherB = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherB || typeof d.raraOtherB !== 'object') d.raraOtherB = {}
      return d.raraOtherB
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const config = {
  name: 'aianchor',
  alias: ['aianchor', 'nc'],
  category: 'smart',
  description: 'Pembawa berita AI: teks dibacakan sebagai voice note',
  usage: '.aianchor <teks> [tone=...] | .aianchor news <topik>'
}

const TONES = {
  netral: { prefix: '', suffix: '' },
  lembut: { prefix: '', suffix: '...' },
  marah: { prefix: '', suffix: '!' },
  sedih: { prefix: '', suffix: '...' },
  semangat: { prefix: '', suffix: '!' },
  serius: { prefix: '', suffix: '.' },
  ramah: { prefix: 'Halo! ', suffix: '' },
  dramatis: { prefix: '', suffix: '...' }
}
const TTS_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

function splitChunks(text, max = 180) {
  const parts = String(text).split(/(?<=[.!?])\s+/)
  const out = []
  let cur = ''
  for (const p of parts) {
    if ((cur + ' ' + p).trim().length > max && cur) { out.push(cur.trim()); cur = '' }
    cur = (cur ? cur + ' ' : '') + p
  }
  if (cur.trim()) out.push(cur.trim())
  return out.filter(Boolean)
}

async function googleTTS(text) {
  const chunks = splitChunks(text)
  const bufs = []
  for (const ch of chunks) {
    const url = 'https://translate.google.com/translate_tts?ie=UTF-8&q=' + encodeURIComponent(ch) + '&tl=id&client=tw-ob'
    const res = await fetch(url, { headers: { 'User-Agent': TTS_UA } })
    if (!res.ok) throw new Error('TTS HTTP ' + res.status)
    const ab = await res.arrayBuffer()
    const b = Buffer.from(ab)
    if (b.length < 200) throw new Error('TTS mengembalikan audio kosong')
    bufs.push(b)
  }
  return Buffer.concat(bufs)
}

function toOpus(mp3Path, opusPath) {
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', ['-y', '-i', mp3Path, '-c:a', 'libopus', '-b:a', '48k', opusPath], { timeout: 60000 }, (err) => (err ? reject(err) : resolve()))
  })
}

async function speak(sock, m, text, tone) {
  const style = TONES[tone] || TONES.netral
  const styled = (style.prefix || '') + text + (style.suffix || '')
  const mp3 = await googleTTS(styled)
  const tag = Date.now() + '_' + Math.random().toString(16).slice(2)
  const mp3Path = path.join(os.tmpdir(), 'raraB_anchor_' + tag + '.mp3')
  const opusPath = path.join(os.tmpdir(), 'raraB_anchor_' + tag + '.ogg')
  try {
    fs.writeFileSync(mp3Path, mp3)
    try {
      await toOpus(mp3Path, opusPath)
      const ogg = fs.readFileSync(opusPath)
      await sock.sendMessage(m.chat, { audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    } catch {
      await sock.sendMessage(m.chat, { audio: mp3, mimetype: 'audio/mpeg' }, { quoted: m })
    }
    return true
  } finally {
    for (const f of [mp3Path, opusPath]) { try { fs.unlinkSync(f) } catch {} }
  }
}

let lastSock = null
let timerOn = false
function cfgAnchor() {
  const s = store()
  if (!s.aianchor) s.aianchor = { enabled: false, cron: '0 7,12,18 * * *', topics: [], chats: {} }
  return s.aianchor
}
function armTimer() {
  if (timerOn) return
  timerOn = true
  setInterval(async () => {
    try {
      const cfg = cfgAnchor()
      if (!cfg.enabled || !lastSock) return
      const now = new Date(Date.now() + 7 * 3600 * 1000)
      const hhmm = String(now.getUTCHours()).padStart(2, '0') + ':' + String(now.getUTCMinutes()).padStart(2, '0')
      const [minute, hours] = (cfg.cron || '').split(/\s+/)
      const hoursList = String(hours || '').split(',')
      if (minute !== '0' || !hoursList.includes(String(now.getUTCHours()))) return
      if (now.getUTCMinutes() !== 0) return
      const key = todayWIB() + ' ' + hhmm
      if (cfg._fired === key) return
      cfg._fired = key
      saveDb()
      const topics = cfg.topics.length ? cfg.topics : ['berita hari ini']
      const topic = topics[Math.floor(Math.random() * topics.length)]
      for (const chat of Object.keys(cfg.chats || {})) {
        try {
          const script = await askAI('Tulis naskah berita singkat gaya penyiar (5-8 kalimat) tentang topik berikut, Bahasa Indonesia, tanpa pembuka basa-basi: ' + topic)
          await speak(lastSock, { chat }, script, 'netral')
        } catch {}
      }
    } catch {}
  }, 60000).unref?.()
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  lastSock = sock
  try { armTimer() } catch {}
  const p = ctx.usedPrefix || '.'
  const raw = esc(ctx.text ?? '')
  const args = raw.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const cfg = cfgAnchor()
  const help = '🎙️ *AI Anchor*\n\n'
    + p + 'aianchor <teks> — bacakan teks\n'
    + p + 'aianchor tone=<nada> <teks> — nada: netral, lembut, marah, sedih, semangat, serius, ramah, dramatis\n'
    + p + 'aianchor news <topik> — berita dibacakan\n'
    + p + 'aianchor auto on/off/status — jadwal berita otomatis (owner)\n'
    + p + 'aianchor auto cron <mnt jam> — mis. 0 7,12,18\n'
    + p + 'aianchor auto topics <a, b> — daftar topik\n\nContoh: ' + p + 'aianchor tone=semangat Skor akhir 3-2 untuk Indonesia!'

  if (sub === 'help' || sub === 'bantuan') return m.reply(help)
  if (sub === 'auto') {
    if (!ctx.isOwner && !ctx.isROwner) return m.reply('❌ Khusus owner.')
    const a2 = (args[1] || '').toLowerCase()
    if (a2 === 'on') {
      cfg.enabled = true
      cfg.chats[m.chat] = true
      saveDb()
      return m.reply('🎙️ Auto-berita AKTIF!\nJadwal: ' + cfg.cron + ' WIB\nBerita dikirim ke chat ini.')
    }
    if (a2 === 'off') {
      cfg.enabled = false
      delete cfg.chats[m.chat]
      saveDb()
      return m.reply('🎙️ Auto-berita dimatikan.')
    }
    if (a2 === 'cron') {
      const expr = args.slice(2).join(' ').trim()
      if (!/^\d{1,2}\s+[\d,]+/.test(expr)) return m.reply('❌ Format: ' + p + 'aianchor auto cron <menit> <jam, ...>\nContoh: ' + p + 'aianchor auto cron 0 7,12,18')
      cfg.cron = expr
      saveDb()
      return m.reply('🎙️ Jadwal diupdate: ' + expr + ' WIB')
    }
    if (a2 === 'topics') {
      const list = args.slice(2).join(' ').split(',').map((t) => t.trim()).filter(Boolean)
      if (!list.length) return m.reply('🎙️ Topik saat ini: ' + (cfg.topics.join(', ') || '(acak)') + '\nSet: ' + p + 'aianchor auto topics gempa, teknologi')
      cfg.topics = list
      saveDb()
      return m.reply('🎙️ Topik disimpan: ' + list.join(', '))
    }
    if (a2 === 'status') {
      return m.reply('🎙️ *AI Anchor Status*\n\nStatus: ' + (cfg.enabled ? 'AKTIF' : 'MATI') + '\nJadwal: ' + cfg.cron + ' WIB\nTopik: ' + (cfg.topics.join(', ') || '(acak)') + '\nChat terdaftar: ' + Object.keys(cfg.chats || {}).length)
    }
    return m.reply(help)
  }
  if (sub === 'news' || sub === 'berita') {
    const topic = args.slice(1).join(' ').trim()
    if (!topic) return m.reply('❌ Format: ' + p + 'aianchor news <topik>\nContoh: ' + p + 'aianchor news gempa terkini')
    try {
      const script = await askAI('Tulis naskah berita singkat gaya penyiar (5-8 kalimat) tentang topik berikut, Bahasa Indonesia, tanpa pembuka basa-basi: ' + topic)
      await speak(sock, m, script, 'netral')
      return m.reply('🎙️ *AI Anchor — ' + topic + '*\n\n' + script + '\n\nSuara: Google TTS • Nada: netral')
    } catch (e) {
      return m.reply('❌ Gagal membuat berita: ' + String(e?.message || e).slice(0, 180))
    }
  }
  let text = raw
  let tone = 'netral'
  const tm = text.match(/tone=(\w+)/i)
  if (tm) { tone = tm[1].toLowerCase(); text = text.replace(/tone=\w+/i, '').trim() }
  if (!text || text.length < 2) return m.reply(help)
  if (!TONES[tone]) return m.reply('❌ Nada tidak valid: ' + tone + '\nTersedia: ' + Object.keys(TONES).join(', '))
  try {
    await speak(sock, m, text, tone)
    return m.reply('🎙️ *AI Anchor*\n\nTeks: ' + text.slice(0, 80) + (text.length > 80 ? '...' : '') + '\nNada: ' + tone + '\nSuara: Google TTS')
  } catch (e) {
    return m.reply('❌ Gagal membuat suara: ' + String(e?.message || e).slice(0, 180))
  }
}

handler.command = ['aianchor', 'nc']
handler.help = ['aianchor <teks>', 'aianchor news <topik>']
handler.tags = ['smart']
module.exports = handler