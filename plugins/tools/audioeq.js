// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audioeq.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audioeq.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audioeq.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audioeq.js): .audioeq <bass> <mid>
// <treble> (reply audio) — EQ 3 band (-12..+12 dB) via ffmpeg equalizer;
// .audioeq preset <nama> / .audioeq list — 12 preset (flat, bass, treble,
// vocal, rock, pop, jazz, club, speech, warm, bright, night).
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')

const run = promisify(execFile)
const MAX_IN = 20 * 1024 * 1024

const PRESETS = {
  flat: { bass: 0, mid: 0, treble: 0, desc: 'Flat (neutral)' },
  bass: { bass: 10, mid: 0, treble: 0, desc: 'Bass boost' },
  treble: { bass: 0, mid: 0, treble: 10, desc: 'Treble boost' },
  vocal: { bass: -3, mid: 5, treble: 3, desc: 'Vocal forward' },
  rock: { bass: 6, mid: -2, treble: 7, desc: 'Rock' },
  pop: { bass: 2, mid: 3, treble: 5, desc: 'Pop' },
  jazz: { bass: 4, mid: -1, treble: 4, desc: 'Jazz' },
  club: { bass: 8, mid: 2, treble: 5, desc: 'Club' },
  speech: { bass: -5, mid: 4, treble: 6, desc: 'Speech optimized' },
  warm: { bass: 5, mid: 3, treble: -3, desc: 'Warm' },
  bright: { bass: -2, mid: 2, treble: 8, desc: 'Bright' },
  night: { bass: 8, mid: -4, treble: -6, desc: 'Night mode' }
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

function eqFilter(bass, mid, treble) {
  return [
    `equalizer=f=100:width_type=h:width=200:g=${bass}`,
    `equalizer=f=1000:width_type=h:width=300:g=${mid}`,
    `equalizer=f=8000:width_type=h:width=1000:g=${treble}`
  ].join(',')
}

const config = {
  name: 'audioeq',
  alias: ['auq'],
  category: 'tools',
  description: 'EQ 3-band audio (bass/mid/treble) + preset',
  usage: '.audioeq <bass> <mid> <treble> (reply audio)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/).filter(Boolean)
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const sub = (args[0] || '').toLowerCase()
  if (!sub || sub === 'list' || (sub === 'preset' && !args[1])) {
    const list = Object.entries(PRESETS).map(([k, v]) => `  ${k} - ${v.desc}`).join('\n')
    return m.reply(`🎚️ *Audio EQ — Preset*\n\n${list}\n\nCara: reply audio lalu ${p}audioeq preset rock\nAtau manual: ${p}audioeq 5 -2 8`)
  }
  let bass
  let mid
  let treble
  let label
  if (sub === 'preset' || sub === 'p') {
    const preset = PRESETS[(args[1] || '').toLowerCase()]
    if (!preset) return m.reply(`❌ Preset tidak ada.\n\nPreset: ${Object.keys(PRESETS).join(', ')}`)
    bass = preset.bass; mid = preset.mid; treble = preset.treble
    label = `preset ${args[1].toLowerCase()} (${preset.desc})`
  } else {
    bass = parseFloat(args[0]); mid = parseFloat(args[1]); treble = parseFloat(args[2])
    if ([bass, mid, treble].some((v) => Number.isNaN(v))) {
      return m.reply(`🎚️ *Audio EQ*\n\nFormat: ${p}audioeq <bass> <mid> <treble> (reply audio)\nContoh: ${p}audioeq 5 -2 8\nAtau preset: ${p}audioeq preset rock`)
    }
    if ([bass, mid, treble].some((v) => v < -12 || v > 12)) return m.reply('❌ Setiap gain harus -12 sampai +12 dB.')
    label = `bass ${bass} / mid ${mid} / treble ${treble} dB`
  }
  const src = await quotedAudio(m).catch(() => null)
  if (!src) return m.reply('🎚️ Reply audio yang mau di-EQ.')
  if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-audioeq-'))
  try {
    const inPath = path.join(dir, 'in.bin')
    const outPath = path.join(dir, 'out.ogg')
    fs.writeFileSync(inPath, src)
    await run('ffmpeg', ['-y', '-v', 'error', '-i', inPath, '-af', eqFilter(bass, mid, treble), '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 120000 })
    const out = fs.readFileSync(outPath)
    if (!out.length) throw new Error('hasil ffmpeg kosong')
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
    await m.reply(`🎚️ *Audio EQ* — ${label}`)
  } catch (e) {
    await m.reply(`🎚️ *Audio EQ*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['audioeq', 'auq']
handler.help = ['audioeq <bass> <mid> <treble> (reply audio)']
handler.tags = ['tools']

module.exports = handler