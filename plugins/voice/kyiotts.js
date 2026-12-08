// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-kyiotts.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-kyiotts.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-kyiotts.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: tabel KyioAPI kategori TTS (api.kyio.web.id, free tanpa key).
// Yang MASIH JALAN dari VPS (diprobe 2026-11-29): kyioqwents, kyioedgetts,
// kyiogoogletts — ketiganya mengembalikan URL Google TTS yang lalu diunduh.
// Yang DIBUANG: kyioondoku (403 PREMIUM_REQUIRED, butuh key berbayar).
// Format: .<cmd> [suara]|<teks> — suara boleh nama/voice id atau kode bahasa.
// Hasil dikirim sebagai voice note (opus via ffmpeg, fallback mp3).
const axios = require('axios')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFile } = require('child_process')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const KYIO = 'https://api.kyio.web.id'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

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
  const chunks = chunkText(text)
  const parts = []
  for (const c of chunks) {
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

// Ambil URL audio dari respons Kyio (JSON berisi URL Google TTS).
async function kyioTtsUrl (path, params) {
  const qs = new URLSearchParams(params || {})
  const r = await axios.get(KYIO + path + '?' + qs.toString(), { timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status === 429) throw new Error('KYIO_LIMIT')
  if (r.status === 403) throw new Error('KYIO_PREMIUM')
  const d = typeof r.data === 'string' ? JSON.parse(r.data) : r.data
  const url = d?.result?.result || d?.result?.url || (typeof d?.result === 'string' ? d.result : '') || d?.url || ''
  if (!url || !/^https?:\/\//.test(url)) throw new Error('Kyio tidak mengembalikan audio')
  return url
}

const config = {
  name: 'kyiotts',
  alias: ['kyioqwents', 'kyioedgetts', 'kyiogoogletts', 'kts', 'kydg', 'kygg'],
  category: 'tts',
  description: 'Kyio TTS: Qwen, Edge, Google (voice note)',
  usage: '.kyiogoogletts [suara]|<teks>'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'kts': 'kyioqwents', 'kydg': 'kyioedgetts', 'kygg': 'kyiogoogletts' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { text, command, usedPrefix } = ctx
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  const q = queryOf(m, text)
  const guide = `🔊 *Kyio TTS — ${cmd}*\n\nFormat: ${prefix}${cmd} [suara]|<teks>\nContoh: ${prefix}${cmd} halo dunia, apa kabar?\n${prefix}${cmd} id-ID-ArdiNeural|halo dunia`
  if (!q) return m.reply(guide)
  if (!sock) return m.reply('❌ Tidak bisa kirim audio (sock tidak tersedia).')
  let voice = ''
  let txt = q
  if (q.includes('|')) { const i = q.indexOf('|'); voice = q.slice(0, i).trim(); txt = q.slice(i + 1).trim() }
  if (!txt) return m.reply(guide)
  // Suara berupa kode bahasa 2 huruf (id/en/...) dipakai sebagai lang; sisanya diabaikan Kyio/Google.
  const lang = /^[a-z]{2}(-[A-Z]{2})?$/.test(voice) ? voice.slice(0, 2) : 'id'
  try {
    let audioUrl = ''
    try {
      if (cmd === 'kyioqwents') audioUrl = await kyioTtsUrl('/api/v2/ai/qwen-tts', { q: txt, voice: voice || 'Adik' })
      else if (cmd === 'kyioedgetts') audioUrl = await kyioTtsUrl('/api/v2/ai/edge-tts', { q: txt, voice: voice || 'id-ID-ArdiNeural', lang: 'id' })
      else audioUrl = await kyioTtsUrl('/api/v2/ai/google-tts', { q: txt, lang })
    } catch (e) {
      if (String(e?.message || '') === 'KYIO_LIMIT') return m.reply('❌ Limit Kyio tercapai (10/menit per server). Tunggu 1 menit lalu coba lagi.')
      if (String(e?.message || '') === 'KYIO_PREMIUM') return m.reply('❌ Endpoint ini premium di Kyio (butuh API key berbayar).')
      audioUrl = '' // jatuh ke Google TTS langsung
    }
    if (audioUrl) {
      const mp3 = await fetchBuf(audioUrl)
      if (!mp3 || mp3.length < 500) throw new Error('TTS kosong')
      let audio = mp3
      let opus = false
      try { const r = await toVoiceNote(mp3); audio = r.buf; opus = r.opus } catch {}
      await sock.sendMessage(chatOf(m), { audio, mimetype: opus ? 'audio/ogg; codecs=opus' : 'audio/mpeg', ptt: true }, { quoted: m })
    } else {
      await sendVoice(sock, m, txt, lang)
    }
  } catch (e) {
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['kyioqwents', 'kyioedgetts', 'kyiogoogletts', 'kts', 'kydg', 'kygg']
handler.help = ['kyioqwents [suara]|<teks>', 'kyioedgetts [suara]|<teks>', 'kyiogoogletts [suara]|<teks>']
handler.tags = ['tts']

module.exports = handler