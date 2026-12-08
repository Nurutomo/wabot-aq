// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audiofun.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audiofun.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audiofun.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audiofx.js): .audiofun <efek> (reply
// audio/vn) — 25 efek suara via ffmpeg, hasil dikirim sebagai voice note.
// Tabel efek (nama -> rantai filter ffmpeg) ditulis ulang dari perilaku;
// filter ffmpeg adalah fakta teknis standar, bukan kode sumber.
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')

const run = promisify(execFile)
const MAX_IN = 20 * 1024 * 1024

const EFFECTS = {
  bass: { filter: 'bass=g=20:f=110:w=0.6', desc: 'Bass boost' },
  blown: { filter: 'acrusher=level_in=4:level_out=5:bits=8:mode=log:aa=1', desc: 'Distortion' },
  deep: { filter: 'asetrate=44100*0.7,atempo=1.3', desc: 'Suara berat' },
  earrape: { filter: 'volume=10,bass=g=30:f=80:w=0.6,acrusher=level_in=8:level_out=12:bits=4:mode=log:aa=1', desc: 'Earrape' },
  echo: { filter: 'aecho=0.8:0.88:60:0.4', desc: 'Echo/gema' },
  fast: { filter: 'atempo=1.5', desc: 'Percepat 1.5x' },
  fat: { filter: 'bass=g=15:f=60:w=0.8,lowpass=f=3000,volume=1.5', desc: 'Thick bass' },
  nightcore: { filter: 'asetrate=44100*1.25,atempo=0.9', desc: 'Nightcore' },
  reverse: { filter: 'areverse', desc: 'Putar mundur' },
  robot: { filter: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75", desc: 'Suara robot' },
  slow: { filter: 'atempo=0.8,asetrate=44100*0.9', desc: 'Slowed' },
  smooth: { filter: 'lowpass=f=4000,bass=g=3:f=100,treble=g=-2:f=3000,aecho=0.8:0.88:60:0.4', desc: 'Mellow' },
  tupai: { filter: 'asetrate=44100*1.5,atempo=0.8', desc: 'Chipmunk' },
  superfast: { filter: 'atempo=2.0', desc: 'Percepat 2x' },
  superslow: { filter: 'atempo=0.5', desc: 'Perlambat 2x' },
  tremolo: { filter: 'tremolo=f=8:d=0.7', desc: 'Tremolo / getar' },
  vibrato: { filter: 'vibrato=f=7:d=0.5', desc: 'Vibrato' },
  phone: { filter: 'highpass=f=300,lowpass=f=3400,volume=1.5', desc: 'Suara telepon' },
  cave: { filter: 'aecho=0.8:0.9:500:0.3,aecho=0.8:0.9:1000:0.2', desc: 'Gema gua' },
  radio: { filter: 'highpass=f=300,lowpass=f=3000,acrusher=level_in=2:level_out=3:bits=12:mode=log:aa=1', desc: 'Suara radio' },
  demon: { filter: 'asetrate=44100*0.5,atempo=1.5,aecho=0.8:0.88:200:0.5', desc: 'Suara iblis' },
  underwater: { filter: 'lowpass=f=500,tremolo=f=2:d=0.4', desc: 'Bawah air' },
  concert: { filter: 'aecho=0.8:0.88:40:0.4,aecho=0.8:0.88:80:0.3,treble=g=3:f=4000', desc: 'Live concert' },
  '8bit': { filter: 'acrusher=level_in=3:level_out=4:bits=4:mode=log:aa=0,aresample=8000', desc: '8-bit retro' },
  helium: { filter: 'asetrate=44100*2.0,atempo=0.6', desc: 'Suara helium' }
}

async function quotedAudio(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const mime = String(q.mimetype || q.msg?.mimetype || '')
    const mt = String(q.mtype || '')
    if (/audio|video/i.test(mime) || /audio|ptt|video/.test(mt)) {
      const buf = await q.download()
      if (Buffer.isBuffer(buf) && buf.length > 100) return buf
    }
  }
  if (m.isMedia && typeof m.download === 'function') {
    const buf = await m.download()
    if (Buffer.isBuffer(buf) && buf.length > 100) return buf
  }
  return null
}

const config = {
  name: 'audiofun',
  alias: ['dfn'],
  category: 'tools',
  description: 'Efek suara ffmpeg (25 efek) untuk audio/vn',
  usage: '.audiofun <efek> (reply audio)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const name = String(ctx.text ?? m.text ?? '').trim().toLowerCase().split(/\s+/)[0] || ''
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const names = Object.keys(EFFECTS)
  if (!name || name === 'list') {
    const list = names.map((n) => `  ${n} - ${EFFECTS[n].desc}`).join('\n')
    return m.reply(`🎧 *Audio Fun — 25 Efek*\n\n${list}\n\nCara: reply audio/vn lalu ${p}audiofun <efek>\nContoh: ${p}audiofun nightcore`)
  }
  const fx = EFFECTS[name]
  if (!fx) return m.reply(`❌ Efek "${name}" tidak ada.\n\nEfek: ${names.join(', ')}\nLihat daftar: ${p}audiofun list`)
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply(`🎧 Reply audio/voice note yang mau diberi efek ${name}.`)
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audiofun-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(inPath, src)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-af', fx.filter, '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    await m.reply(`🎧 *Audio Fun: ${name}* (${fx.desc})`)
  } catch (e) {
    await m.reply(`🎧 *Audio Fun*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audiofun', 'dfn']
handler.help = ['audiofun <efek> (reply audio)']
handler.tags = ['tools']

module.exports = handler