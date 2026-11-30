// plugins/tools/potongsound.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/engine/aurora/plugins/tools/potongsound.js (inti) + src/plugins/tools/potongsound.js (stub delegasi)
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: potongsound, cutsound, trimsound, potongvn, cutvn
// Adaptasi: runtime engine aurora (lib/baileys-compat, sock.downloadAndSaveMediaMessage,
// tmp di process.cwd()) -> handler CJS target; unduh via quoted.download(); tmp di os.tmpdir();
// ffmpeg via @ffmpeg-installer/ffmpeg + fluent-ffmpeg (sudah terinstall di VPS).
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg')
const ffmpeg = require('fluent-ffmpeg')
ffmpeg.setFfmpegPath(ffmpegInstaller.path)

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

function getAudioDuration(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err)
      const duration = metadata && metadata.format && metadata.format.duration
      if (!duration) return reject(new Error('Durasi tidak ditemukan'))
      resolve(parseFloat(duration))
    })
  })
}
function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  const ms = Math.round((seconds - Math.floor(seconds)) * 1000)
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(ms).padStart(3, '0')
}
function parseTime(input) {
  input = String(input).trim()
  if (input.includes(':')) {
    const parts = input.split(':')
    let totalSec = 0
    if (parts.length === 3) totalSec = (parseFloat(parts[0]) || 0) * 3600 + (parseFloat(parts[1]) || 0) * 60 + (parseFloat(parts[2]) || 0)
    else if (parts.length === 2) totalSec = (parseFloat(parts[0]) || 0) * 60 + (parseFloat(parts[1]) || 0)
    else totalSec = parseFloat(parts[parts.length - 1]) || 0
    return isNaN(totalSec) ? NaN : totalSec
  }
  const dotParts = input.split('.')
  const n = dotParts.length
  if (n === 1) return parseFloat(dotParts[0]) || 0
  if (n === 2) return (parseInt(dotParts[0], 10) || 0) * 60 + (parseInt(dotParts[1].padEnd(2, '0').slice(0, 2), 10) || 0)
  if (n === 3) return (parseInt(dotParts[0], 10) || 0) * 60 + (parseInt(dotParts[1], 10) || 0) + (parseInt(dotParts[2].padEnd(3, '0').slice(0, 3), 10) || 0) / 1000
  if (n === 4) return (parseInt(dotParts[0], 10) || 0) * 3600 + (parseInt(dotParts[1], 10) || 0) * 60 + (parseInt(dotParts[2], 10) || 0) + (parseInt(dotParts[3].padEnd(3, '0').slice(0, 3), 10) || 0) / 1000
  return NaN
}
function humanSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}
const HELP_TEXT = (pref, cmd) =>
  '*POTONGSOUND*\n\nReply audio/VN lalu ketik:\n*' + pref + cmd + ' <awal> <akhir> [fadein|fadeout|fadeall]*\n\n' +
  'Opsi fade: `fadein`, `fadeout`, `fadeall`, atau `fadein:300` (ms, 50-10000).\n' +
  'Format waktu: `HH:MM:SS.mmm`, `MM:SS`, `SS.mmm`, `MM.SS`, atau detik.\n' +
  'Contoh: `' + pref + cmd + ' 0:30 1:15` / `' + pref + cmd + ' 0:30 1:15 fadein`'
const handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const pref = usedPrefix || '.'
  const cmd = command || 'potongsound'
  const a = (args && args.length ? args : (text || '').trim().split(/\s+/).filter(Boolean))
  if (!a.length || a[0] === 'help' || a[0] === 'bantuan') return m.reply(HELP_TEXT(pref, cmd))
  const quoted = m.quoted
  if (!quoted) { await react(conn, m, '❌'); return m.reply('Reply ke audio atau voice note dulu. Ketik `' + pref + cmd + ' help` untuk panduan.') }
  const quotedType = (quoted.mtype || quoted.type || '') + ' ' + ((quoted.msg || {}).mimetype || quoted.mimetype || '')
  if (!/audio/.test(quotedType)) { await react(conn, m, '❌'); return m.reply('Yang di-reply bukan audio/VN (terdeteksi: `' + (quotedType.trim() || 'unknown') + '`).') }
  const isVoiceNote = !!((quoted.msg || {}).audioMessage && (quoted.msg || {}).audioMessage.ptt)
  const FADE_DEFAULT_MS = 500
  const FADE_RE = /^(fadein|fadeout|fadeall)(?::(\d+))?$/i
  const fadeFlagIndex = a.findIndex(x => FADE_RE.test(x))
  let fadeMode = null
  let fadeMsRaw = FADE_DEFAULT_MS
  if (fadeFlagIndex !== -1) {
    const match = a[fadeFlagIndex].match(FADE_RE)
    fadeMode = match[1].toLowerCase()
    fadeMsRaw = match[2] ? Math.max(50, Math.min(10000, parseInt(match[2], 10))) : FADE_DEFAULT_MS
  }
  const timeArgs = a.filter((_, i) => i !== fadeFlagIndex)
  if (timeArgs.length < 2) { await react(conn, m, '❌'); return m.reply(HELP_TEXT(pref, cmd)) }
  const startSec = parseTime(timeArgs[0])
  const endSec = parseTime(timeArgs[1])
  if (isNaN(startSec) || isNaN(endSec)) { await react(conn, m, '❌'); return m.reply('Format waktu tidak valid. Awal: `' + timeArgs[0] + '`, akhir: `' + timeArgs[1] + '`.') }
  if (startSec < 0 || startSec >= endSec) { await react(conn, m, '❌'); return m.reply('Waktu awal harus lebih kecil dari waktu akhir.') }
  await react(conn, m, '⏳')
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wabot-ps-'))
  const ts = Date.now()
  const inputPath = path.join(tmpDir, 'ps_in_' + ts + '.ogg')
  const outExt = isVoiceNote ? 'ogg' : 'mp3'
  const outMime = isVoiceNote ? 'audio/ogg; codecs=opus' : 'audio/mpeg'
  const outputPath = path.join(tmpDir, 'ps_out_' + ts + '.' + outExt)
  try {
    const audioBuffer = typeof quoted.download === 'function' ? await quoted.download() : null
    if (!audioBuffer || !audioBuffer.length) throw new Error('Gagal mengunduh audio.')
    const originalSize = audioBuffer.length
    fs.writeFileSync(inputPath, audioBuffer)
    const totalDuration = await getAudioDuration(inputPath)
    if (startSec >= totalDuration || endSec > totalDuration) {
      return m.reply('Durasi melebihi panjang audio! Durasi audio: `' + formatDuration(totalDuration) + '`, diminta sampai `' + formatDuration(endSec) + '`.')
    }
    const cutDuration = endSec - startSec
    const FADE_DUR = Math.min(fadeMsRaw / 1000, cutDuration * 0.30)
    const doFadeIn = fadeMode === 'fadein' || fadeMode === 'fadeall'
    const doFadeOut = fadeMode === 'fadeout' || fadeMode === 'fadeall'
    await new Promise((resolve, reject) => {
      const cmdFfmpeg = ffmpeg(inputPath).setStartTime(startSec).setDuration(cutDuration)
      const audioFilters = []
      if (doFadeIn) audioFilters.push('afade=t=in:st=0:d=' + FADE_DUR.toFixed(4))
      if (doFadeOut) audioFilters.push('afade=t=out:st=' + (cutDuration - FADE_DUR).toFixed(4) + ':d=' + FADE_DUR.toFixed(4))
      if (audioFilters.length) cmdFfmpeg.audioFilters(audioFilters)
      if (isVoiceNote) cmdFfmpeg.outputOptions(['-c:a', 'libopus', '-b:a', '64k']).toFormat('ogg')
      else cmdFfmpeg.outputOptions(['-c:a', 'libmp3lame', '-b:a', '128k']).toFormat('mp3')
      cmdFfmpeg.on('end', resolve).on('error', reject).save(outputPath)
    })
    const resultBuffer = fs.readFileSync(outputPath)
    await react(conn, m, '✅')
    const caption = '*POTONGSOUND*\n\nTipe: ' + (isVoiceNote ? 'Voice Note' : 'Audio') + ' (' + outExt.toUpperCase() + ')\n' +
      'Durasi asli: `' + formatDuration(totalDuration) + '`\nPotongan: `' + formatDuration(startSec) + '` - `' + formatDuration(endSec) + '` (' + formatDuration(cutDuration) + ', ' + ((cutDuration / totalDuration) * 100).toFixed(1) + '%)\n' +
      'Ukuran: ' + humanSize(originalSize) + ' -> ' + humanSize(resultBuffer.length)
    await sock.sendMessage(m.chat, { audio: resultBuffer, mimetype: outMime, ptt: isVoiceNote, caption }, { quoted: m })
  } catch (e) {
    console.error('[potongsound]', e.message)
    await react(conn, m, '❌')
    return m.reply('Gagal memotong audio: ' + (e.message || e))
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
  }
}
handler.help = ['potongsound <awal> <akhir> [fade]']
handler.tags = ['tools']
handler.command = ['potongsound', 'cutsound', 'trimsound', 'potongvn', 'cutvn', 'pot', 'cut', 'trim', 'poto']
handler.limit = true
module.exports = handler
