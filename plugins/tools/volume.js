// Migrated from plugins-foreign/rara-rewrite/rara-otherB-volume.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-volume.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-volume.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/misc/volume.js): Balas audio dengan .volume/.vol <1-100>: ubah volume audio itu via ffmpeg lalu kirim kembali sebagai audio (PTT tetap dipertahankan).
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Referensi memakai execSync dengan interpolasi shell; rewrite ini memakai execFile (tanpa shell) + file temp yang selalu dibersihkan.

const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const config = {
  name: 'volume',
  alias: ['volume', 'vol'],
  category: 'misc',
  description: 'Ubah volume audio (reply audio)',
  usage: '.volume <1-100> (reply audio)'
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', args, { timeout: 60000 }, (err) => (err ? reject(err) : resolve()))
  })
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const quoted = m.quoted
  const isAudio = quoted && (quoted.mtype === 'audioMessage' || (quoted.message && quoted.message.audioMessage))
  if (!isAudio) return m.reply('🎚️ *Volume*\n\nReply audio yang ingin diubah volumenya!\nContoh: .volume 50 (reply audio)')
  const vol = parseInt(String((ctx.text || '').trim().split(/\s+/)[0] || '50'), 10)
  if (!vol || vol < 1 || vol > 200) return m.reply('❌ Volume harus 1-200 (100 = normal).')
  let buf = null
  try { buf = await quoted.download() } catch {}
  if (!buf || !buf.length) return m.reply('❌ Gagal mengunduh audio!')
  const tag = Date.now() + '_' + Math.random().toString(16).slice(2)
  const tmpIn = path.join(os.tmpdir(), 'raraB_vol_in_' + tag + '.ogg')
  const tmpOut = path.join(os.tmpdir(), 'raraB_vol_out_' + tag + '.mp3')
  try {
    fs.writeFileSync(tmpIn, buf)
    await runFfmpeg(['-y', '-i', tmpIn, '-filter:a', 'volume=' + (vol / 100), tmpOut])
    const out = fs.readFileSync(tmpOut)
    if (!out || out.length < 500) throw new Error('hasil ffmpeg kosong')
    const ptt = !!(quoted.message?.audioMessage?.ptt || quoted.ptt)
    await sock.sendMessage(m.chat, { audio: out, mimetype: 'audio/mpeg', ptt }, { quoted: m })
  } catch (e) {
    await m.reply('❌ Gagal mengubah volume: ' + String(e?.message || e).slice(0, 180))
  } finally {
    for (const f of [tmpIn, tmpOut]) { try { fs.unlinkSync(f) } catch {} }
  }
}

handler.command = ['vol', 'volume']
handler.help = ['volume <1-100> (reply audio)']
handler.tags = ['misc']
module.exports = handler