// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-tts.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-tts.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-tts.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: gtts (googletts/gtts2 — Google TTS multi bahasa),
// ttsvoice (TTS custom bahasa & suara), voicemaker (TTS berbagai suara).
// Backend: Google Translate TTS keyless, terverifikasi live dari VPS
// (HTTP 200 audio/mpeg). Endpoint Haidar untuk voicemaker mati (404
// "endpoint tidak ditemukan"), jadi semua dilayani Google TTS langsung.
// Hasil dikirim sebagai voice note (opus via ffmpeg, fallback mp3).
const axios = require('axios')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFile } = require('child_process')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

const LANGS = {
  id: 'Indonesia', en: 'Inggris', jv: 'Jawa', su: 'Sunda', ar: 'Arab', zh: 'Mandarin',
  ja: 'Jepang', ko: 'Korea', es: 'Spanyol', fr: 'Prancis', de: 'Jerman', pt: 'Portugis',
  ru: 'Rusia', hi: 'Hindi', th: 'Thailand', vi: 'Vietnam', ms: 'Melayu', nl: 'Belanda'
}
// Nama suara voicemaker -> kode bahasa (Google TTS tidak punya nama suara).
const VOICES = {
  gadis: 'id', pria: 'id', anak: 'id', wanita: 'id', cowok: 'id', cewek: 'id',
  inggris: 'en', english: 'en', jawa: 'jv', sunda: 'su', arab: 'ar', jepang: 'ja',
  korea: 'ko', mandarin: 'zh', spanyol: 'es', prancis: 'fr', jerman: 'de'
}

function gttsUrl (text, lang = 'id') {
  return 'https://translate.google.com/translate_tts?ie=UTF-8&tl=' + encodeURIComponent(lang) + '&client=tw-ob&q=' + encodeURIComponent(text)
}

function chunkText (text, max = 180) {
  const parts = String(text).split(/(?<=[.!?,;:\n])\s+/)
  const out = []
  let cur = ''
  for (const p of parts) {
    if ((cur + ' ' + p).trim().length > max && cur) { out.push(cur.trim()); cur = p } else cur = (cur + ' ' + p).trim()
  }
  if (cur.trim()) out.push(cur.trim())
  return out.length ? out : [String(text)]
}

async function fetchBuf (url, timeout = 30000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status >= 400) throw new Error('HTTP ' + r.status)
  return Buffer.from(r.data)
}

async function toVoiceNote (mp3buf) {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'raraB2-'))
  const inp = path.join(dir, 'in.mp3')
  const out = path.join(dir, 'out.ogg')
  try {
    await fs.promises.writeFile(inp, mp3buf)
    await new Promise((res, rej) => execFile('ffmpeg', ['-y', '-i', inp, '-vn', '-c:a', 'libopus', '-b:a', '48k', out], (e) => (e ? rej(e) : res())))
    return { buf: await fs.promises.readFile(out), opus: true }
  } finally {
    try { await fs.promises.rm(dir, { recursive: true, force: true }) } catch {}
  }
}

async function sendVoice (sock, m, text, lang) {
  const parts = []
  for (const c of chunkText(text)) {
    const b = await fetchBuf(gttsUrl(c, lang))
    if (!b || b.length < 500) throw new Error('TTS kosong')
    parts.push(b)
  }
  const joined = Buffer.concat(parts)
  let audio = joined
  let opus = false
  try { const r = await toVoiceNote(joined); audio = r.buf; opus = r.opus } catch {}
  await sock.sendMessage(chatOf(m), { audio, mimetype: opus ? 'audio/ogg; codecs=opus' : 'audio/mpeg', ptt: true }, { quoted: m })
}

const config = {
  name: 'gtts2',
  alias: ['googletts', 'ttsvoice', 'voicemaker', 'gg', 'ttsv', 'vo'],
  category: 'tts',
  description: 'Text-to-Speech Google (multi bahasa & suara) jadi voice note',
  usage: '.gtts2 <teks> | .ttsvoice <bahasa>|<teks>'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'gg': 'googletts', 'ttsv': 'ttsvoice', 'vo': 'voicemaker' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { text, command, usedPrefix } = ctx
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  const q = queryOf(m, text)

  if (cmd === 'ttsvoice' && (!q || q.toLowerCase() === 'list')) {
    return m.reply('🗣️ *TTS Voice — daftar bahasa*\n\n' + Object.entries(LANGS).map(([k, v]) => `• ${k} — ${v}`).join('\n') + `\n\nPakai: ${prefix}ttsvoice <kode>|<teks>\nContoh: ${prefix}ttsvoice en|hello world`)
  }
  if (cmd === 'voicemaker' && (!q || q.toLowerCase() === 'list')) {
    return m.reply('🎙️ *VoiceMaker — daftar suara*\n\n' + Object.keys(VOICES).join(', ') + `\n\nPakai: ${prefix}voicemaker <suara>|<teks>\nContoh: ${prefix}voicemaker gadis|halo dunia`)
  }
  if (!q) {
    if (cmd === 'ttsvoice') return m.reply(`🗣️ *TTS Voice*\n\nFormat: ${prefix}ttsvoice <kode bahasa>|<teks>\nContoh: ${prefix}ttsvoice en|hello world\nDaftar bahasa: ${prefix}ttsvoice list`)
    if (cmd === 'voicemaker') return m.reply(`🎙️ *VoiceMaker*\n\nFormat: ${prefix}voicemaker <suara>|<teks>\nContoh: ${prefix}voicemaker gadis|halo dunia\nDaftar suara: ${prefix}voicemaker list`)
    return m.reply(`🔊 *Google TTS*\n\nFormat: ${prefix}gtts2 <teks> atau ${prefix}gtts2 <kode>|<teks>\nContoh: ${prefix}gtts2 halo dunia\n${prefix}googletts en|hello world`)
  }
  if (!sock) return m.reply('❌ Tidak bisa kirim audio (sock tidak tersedia).')
  let lang = 'id'
  let txt = q
  if (q.includes('|')) {
    const i = q.indexOf('|')
    const head = q.slice(0, i).trim().toLowerCase()
    txt = q.slice(i + 1).trim()
    if (cmd === 'voicemaker') lang = VOICES[head] || 'id'
    else lang = LANGS[head] ? head : 'id'
  }
  if (!txt) return m.reply('❌ Teksnya mana?')
  try {
    await sendVoice(sock, m, txt, lang)
  } catch (e) {
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['googletts', 'gtts2', 'ttsvoice', 'voicemaker', 'gg', 'ttsv', 'vo']
handler.help = ['googletts <teks>', 'gtts2 <teks>', 'ttsvoice <bahasa>|<teks>', 'voicemaker <suara>|<teks>']
handler.tags = ['tts']

module.exports = handler