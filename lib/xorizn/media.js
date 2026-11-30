// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/features/media.js -> lib/xorizn/media.js.
// Format sumber: lib/other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch G 2026-11-29] Adaptasi src/features/media.js xorizn-bot.
// Helper media bersama untuk plugin audio: ambil media dari pesan / balasan,
// jalankan ffmpeg, konversi audio, baca info media.
// Perubahan dari sumber:
// - Impor bot inti (config/path) dan ffmpegPath dari sticker.js sumber
//   dibuang: tmp memakai os.tmpdir(), ffmpeg memakai paket ffmpeg-static
//   yang sudah terinstall (fallback ke ffmpeg sistem bila path kosong).
// - kindOf/mediaFrom ditulis ulang untuk m target: jenis dari m.mtype
//   (bukan msg.type), mimetype dari m.msg.mimetype, unduhan via
//   m.download()/m.quoted.download() target; src dibungkus dengan download().
// - Sisa fungsi (transcode/toMp3/toVoiceNote/audioFilter/probe/fmt*/parseTime)
//   dipertahankan apa adanya (murni, tanpa dependensi bot sumber).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const ffmpegStatic = require('ffmpeg-static');

const FFMPEG = ffmpegStatic || 'ffmpeg'

const KIND = {
  image: ['imageMessage'],
  video: ['videoMessage'],
  audio: ['audioMessage'],
  sticker: ['stickerMessage'],
  document: ['documentMessage', 'documentWithCaptionMessage']
}

/** Jenis media sebuah pesan (image/video/audio/sticker), termasuk dokumen berdasarkan mimetype. */
function kindOf(msg) {
  if (!msg) return null
  const type = msg.mtype || msg.type
  if (!type) return null
  for (const [k, types] of Object.entries(KIND)) if (types.includes(type) && k !== 'document') return k
  if (KIND.document.includes(type)) {
    const mt = String(msg.msg?.mimetype || msg.mimetype || '')
    if (mt.startsWith('image/')) return 'image'
    if (mt.startsWith('video/')) return 'video'
    if (mt.startsWith('audio/')) return 'audio'
    return 'document'
  }
  return null
}

/** Media dari pesan itu sendiri atau yang di-reply, sesuai jenis yang diminta. */
function mediaFrom(m, kinds = ['image', 'video', 'audio']) {
  const cands = [
    { src: m, download: () => m.download() },
    m.quoted ? { src: m.quoted, download: () => m.quoted.download() } : null
  ].filter(Boolean)
  for (const c of cands) {
    const src = c.src
    const k = kindOf(src)
    if (k && kinds.includes(k)) {
      return {
        src: { download: c.download, msg: src.msg || {}, mimetype: src.msg?.mimetype || src.mimetype || '' },
        kind: k,
        ptt: !!src.msg?.ptt,
        seconds: Number(src.msg?.seconds || 0),
        mimetype: src.msg?.mimetype || src.mimetype || ''
      }
    }
  }
  return null
}

const tmpFile = (ext) => path.join(os.tmpdir(), `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`)

/** Jalankan ffmpeg dengan batas waktu. Resolve { stderr }. */
function ffmpeg(args, timeoutMs = 180000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(FFMPEG, ['-hide_banner', '-y', ...args], { windowsHide: true })
    let err = ''
    proc.stderr.on('data', (d) => (err += d))
    const timer = setTimeout(() => {
      proc.kill('SIGKILL')
      reject(Object.assign(new Error('Proses media terlalu lama.'), { code: 'TIMEOUT' }))
    }, timeoutMs)
    proc.on('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
    proc.on('close', (code) => {
      clearTimeout(timer)
      code === 0 ? resolve({ stderr: err }) : reject(new Error(err.split('\n').filter((l) => /error|invalid|failed/i.test(l)).slice(-2).join(' ') || `ffmpeg keluar dengan kode ${code}`))
    })
  })
}

/** Buffer masuk → ffmpeg → buffer keluar. argsFn(input, output) mengembalikan argumen ffmpeg. */
async function transcode(buffer, inExt, outExt, argsFn, timeoutMs) {
  const input = tmpFile(inExt || 'bin')
  const output = tmpFile(outExt)
  fs.writeFileSync(input, buffer)
  try {
    await ffmpeg(argsFn(input, output), timeoutMs)
    const out = fs.readFileSync(output)
    if (!out.length) throw new Error('Hasil konversi kosong.')
    return out
  } finally {
    fs.rmSync(input, { force: true })
    fs.rmSync(output, { force: true })
  }
}

const extOf = (mimetype, fallback = 'bin') => {
  const mt = String(mimetype || '').split(';')[0]
  return { 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/webm': 'webm', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/x-matroska': 'mkv', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[mt] || fallback
}

const MP3 = ['-c:a', 'libmp3lame', '-b:a', '160k']
const OPUS = ['-c:a', 'libopus', '-b:a', '64k', '-ac', '1', '-ar', '48000', '-application', 'voip']

/** Audio / video → MP3. */
const toMp3 = (buffer, mimetype, maxSec = 600) => transcode(buffer, extOf(mimetype), 'mp3', (i, o) => ['-t', String(maxSec), '-i', i, '-vn', '-map_metadata', '-1', ...MP3, o], 240000)

/** Audio / video → voice note (OGG Opus, mono). */
const toVoiceNote = (buffer, mimetype, maxSec = 600) => transcode(buffer, extOf(mimetype), 'ogg', (i, o) => ['-t', String(maxSec), '-i', i, '-vn', '-map_metadata', '-1', ...OPUS, o], 240000)

/** Terapkan filter audio. ptt=true → keluaran voice note, selain itu MP3. */
function audioFilter(buffer, mimetype, filter, { ptt = false, maxSec = 600, pre = [] } = {}) {
  return transcode(buffer, extOf(mimetype), ptt ? 'ogg' : 'mp3', (i, o) => ['-t', String(maxSec), ...pre, '-i', i, '-vn', '-map_metadata', '-1', ...(filter ? ['-af', filter] : []), ...(ptt ? OPUS : MP3), o], 240000)
}

/** Info media dari keluaran ffmpeg: durasi (detik), kanal audio, ada video atau tidak. */
async function probe(buffer, mimetype) {
  const input = tmpFile(extOf(mimetype))
  fs.writeFileSync(input, buffer)
  try {
    const err = await new Promise((resolve) => {
      const p = spawn(FFMPEG, ['-hide_banner', '-i', input], { windowsHide: true })
      let e = ''
      p.stderr.on('data', (d) => (e += d))
      p.on('close', () => resolve(e))
      p.on('error', () => resolve(''))
    })
    const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(err)
    const audio = /Stream #.*Audio: ([^,\s]+)[^\n]*?(\d+) Hz, (mono|stereo|[\d.]+ channels?)/.exec(err)
    return {
      duration: d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : 0,
      hasVideo: /Stream #.*Video:/.test(err),
      audio: audio ? { codec: audio[1], rate: Number(audio[2]), channels: audio[3] === 'mono' ? 1 : audio[3] === 'stereo' ? 2 : parseInt(audio[3], 10) || 2 } : null,
      size: buffer.length
    }
  } finally {
    fs.rmSync(input, { force: true })
  }
}

const fmtTime = (s) => {
  s = Math.max(0, Math.round(s || 0))
  const h = Math.floor(s / 3600)
  const mm = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`
}
const fmtSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

/** "30", "0:30", "1:02:03" → detik (null bila tidak valid). */
function parseTime(s) {
  if (s === undefined || s === null || s === '') return null
  const parts = String(s).trim().split(':').map(Number)
  if (!parts.length || parts.some((x) => !Number.isFinite(x) || x < 0)) return null
  return parts.reduce((acc, x) => acc * 60 + x, 0)
}

module.exports = { kindOf, mediaFrom, tmpFile, ffmpeg, transcode, extOf, toMp3, toVoiceNote, audioFilter, probe, fmtTime, fmtSize, parseTime };
