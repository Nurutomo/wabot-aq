// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-audiomerge.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-audiomerge.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-audiomerge.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/convert/audiomerge.js): .audiomerge add
// (reply audio) | list | go | clear | gap <detik> | remove <nomor> —
// antrean audio per chat lalu gabung jadi satu voice note (ffmpeg concat).
// Antrean disimpan di memori proses + file sementara di os.tmpdir (hilang
// saat bot restart — sama seperti referensi yang memakai DB bot asal).
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')

const run = promisify(execFile)
const MAX_IN = 20 * 1024 * 1024
const MAX_QUEUE = 10

// chat -> { files: [path], gap: detik }
const QUEUES = new Map()

function queueDir(chat) {
  const safe = String(chat || 'unknown').replace(/[^A-Za-z0-9]/g, '_').slice(0, 40)
  const d = path.join(os.tmpdir(), 'rara-toolsB-audiomerge', safe)
  fs.mkdirSync(d, { recursive: true })
  return d
}

function getQueue(chat) {
  if (!QUEUES.has(chat)) QUEUES.set(chat, { files: [], gap: 0 })
  return QUEUES.get(chat)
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
  name: 'audiomerge',
  alias: ['dm'],
  category: 'tools',
  description: 'Gabung beberapa audio jadi satu (antrean per chat)',
  usage: '.audiomerge add (reply audio) | list | go | clear | gap <detik>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = String(ctx.text ?? m.text ?? '').trim().split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const chat = m.chat || 'unknown'
  const q = getQueue(chat)
  const help = `🔗 *Audio Merge*\n\n${p}audiomerge add — tambah audio (reply audio)\n${p}audiomerge list — lihat antrean\n${p}audiomerge go — gabung semua jadi satu\n${p}audiomerge gap <detik> — jeda antar audio (0-10)\n${p}audiomerge remove <nomor> — hapus dari antrean\n${p}audiomerge clear — bersihkan antrean`
  if (!sub || sub === 'help') return m.reply(help)
  try {
    if (sub === 'add') {
      if (q.files.length >= MAX_QUEUE) return m.reply(`❌ Antrean penuh (maks ${MAX_QUEUE} audio). Ketik ${p}audiomerge go atau clear.`)
      const src = await quotedAudio(m).catch(() => null)
      if (!src) return m.reply(`🔗 Reply audio yang mau digabung. Lalu ketik ${p}audiomerge add`)
      if (src.length > MAX_IN) return m.reply('❌ Audio terlalu besar (maks 20 MB).')
      const dir = queueDir(chat)
      const file = path.join(dir, `part${Date.now()}_${q.files.length}.ogg`)
      const tmpIn = path.join(dir, `tmp${Date.now()}.bin`)
      fs.writeFileSync(tmpIn, src)
      await run('ffmpeg', ['-y', '-v', 'error', '-i', tmpIn, '-c:a', 'libopus', '-b:a', '64k', file], { timeout: 120000 })
      try { fs.unlinkSync(tmpIn) } catch { /* abaikan */ }
      q.files.push(file)
      return m.reply(`🔗 Audio ${q.files.length} ditambahkan ke antrean.\n\nKetik ${p}audiomerge list untuk melihat, ${p}audiomerge go untuk gabung.`)
    }
    if (sub === 'list') {
      if (!q.files.length) return m.reply(`🔗 Queue kosong.\nTambah dengan ${p}audiomerge add (reply audio).`)
      const lines = [`🔗 *Audio Merge — Queue (${q.files.length})*`, '']
      q.files.forEach((f, i) => {
        let kb = 0
        try { kb = Math.round(fs.statSync(f).size / 1024) } catch { /* abaikan */ }
        lines.push(`${i + 1}. audio ${kb} KB`)
      })
      lines.push('', `Gap: ${q.gap} detik`)
      return m.reply(lines.join('\n'))
    }
    if (sub === 'clear') {
      for (const f of q.files) { try { fs.unlinkSync(f) } catch { /* abaikan */ } }
      q.files = []
      return m.reply('🔗 Queue dibersihkan.')
    }
    if (sub === 'gap') {
      const sec = parseFloat(args[1])
      if (Number.isNaN(sec) || sec < 0 || sec > 10) return m.reply(`❌ Gap 0-10 detik.\nContoh: ${p}audiomerge gap 1`)
      q.gap = sec
      return m.reply(`🔗 Jeda antar audio diatur ke ${sec} detik.`)
    }
    if (sub === 'remove') {
      const idx = parseInt(args[1], 10) - 1
      if (Number.isNaN(idx) || idx < 0 || idx >= q.files.length) return m.reply(`❌ Nomor tidak valid.\nCara: ${p}audiomerge remove <nomor>`)
      const [removed] = q.files.splice(idx, 1)
      try { fs.unlinkSync(removed) } catch { /* abaikan */ }
      return m.reply(`🔗 Audio ${idx + 1} dihapus dari queue.`)
    }
    if (sub === 'go') {
      if (q.files.length < 2) return m.reply(`🔗 Minimal 2 audio. Tambah dengan ${p}audiomerge add`)
      const dir = queueDir(chat)
      const listPath = path.join(dir, `list${Date.now()}.txt`)
      const outPath = path.join(dir, `merged${Date.now()}.ogg`)
      const lines = []
      for (const f of q.files) {
        lines.push(`file '${f.replace(/'/g, "'\\''")}'`)
        if (q.gap > 0) lines.push(`file '${path.join(dir, 'silence.ogg')}'`)
      }
      if (q.gap > 0) {
        const silence = path.join(dir, 'silence.ogg')
        if (!fs.existsSync(silence)) {
          await run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`, '-t', String(q.gap), '-c:a', 'libopus', silence], { timeout: 60000 })
        }
      }
      fs.writeFileSync(listPath, lines.join('\n'))
      await run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listPath, '-c:a', 'libopus', '-b:a', '64k', outPath], { timeout: 180000 })
      const out = fs.readFileSync(outPath)
      if (!out.length) throw new Error('hasil gabung kosong')
      await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
      await m.reply(`🔗 *Audio Merge* — ${q.files.length} audio digabung.`)
      for (const f of q.files) { try { fs.unlinkSync(f) } catch { /* abaikan */ } }
      q.files = []
      try { fs.unlinkSync(listPath); fs.unlinkSync(outPath) } catch { /* abaikan */ }
      return
    }
    return m.reply(`❌ Sub-perintah tidak dikenal: ${sub}\n\n${help}`)
  } catch (e) {
    await m.reply(`🔗 *Audio Merge*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['audiomerge', 'dm']
handler.help = ['audiomerge add|list|go|clear|gap']
handler.tags = ['tools']

module.exports = handler