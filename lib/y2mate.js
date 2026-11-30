// lib/y2mate.js — ditulis ulang 2026-11-29 (perbaikan .ytmp3/.ytmp4/.play)
// ALASAN: backend lama www.y2mate.com mati total — DNS ENOTFOUND dari VPS
// (getent hosts gagal; domain lain resolve normal). Dari VM pun resolver
// hanya mengembalikan 198.18.240.254 (sinkhole). Semua endpoint
// y2mate.com/mates/*/analyze/ajax + /convert tidak bisa dijangkau lagi.
// BACKEND BARU: savetube (media.savetube.vip + CDN acak) — alur yang sama
// dengan plugins-foreign/richbot/plugins/download/ytsave.js (Stage 9),
// terbukti live dari VPS 2026-11-29: Shorts gDae4pTN-7E → audio 128kbps,
// HEAD 200, content-length 1.374.956 byte, audio/mpeg.
// ANTARMUKA TIDAK BERUBAH: exports {yt, ytIdRegex, yta, ytv, servers} dan
// bentuk return {dl_link, thumb, title, filesizeF, filesize} sama persis,
// jadi plugins/downloader/yta.js, ytv.js, dan play.js tidak perlu diubah.
// Argumen `server` (id4/en60/en61/en68, khas y2mate) dipertahankan demi
// kompatibilitas pemanggil, tapi diabaikan backend baru.
// KUALITAS VIDEO (2026-11-29, permintaan owner: minimal 1080p ke atas —
// video 360p sebelumnya burik): ytv() meminta 1080p; bila tersedia format
// di atas 1080 (1440/2160), diambil yang tertinggi; bila 1080 tidak ada,
// diambil format tertinggi yang ada (mis. 720) agar tidak gagal total;
// bila satu kualitas gagal diunduh, dicoba kualitas di bawahnya.
// SATUAN FILESIZE: KB (bukan byte) — ketiga pemanggil membandingkan
// `(limit) * 1024 < filesize` dengan asumsi KB (lib y2mate lama:
// "2.08 MB" → 2080). Limit itu sendiri sudah dihapus owner 2026-11-29
// (isLimit = false di ketiga plugin), tapi satuan KB dipertahankan.
// Backup backend lama: lib/y2mate.js.bak.y2mate-dead
// H.264 OTOMATIS (2026-11-29, permintaan owner): video dari savetube
// 1080p memakai codec AV1 — WhatsApp Status TIDAK mendukung AV1 (hanya
// H.264), jadi .ytmp4 yang diunduh tidak bisa dijadikan status. yt()
// kini mem-probe codec dl_link (ffprobe, murah) dan HANYA bila bukan
// h264, mengunduh + transcode ke H.264 (ffmpeg libx264 veryfast CRF 28,
// audio copy, faststart) lalu mengembalikan path lokal di field `file`.
// Bila sumber sudah h264 (mis. 360p itag 18) atau transcode gagal,
// `file` = null dan pemanggil mengirim dl_link seperti biasa (fallback).
// File temp dihapus pemanggil setelah terkirim (finally). Biaya transcode
// ~50 dtk untuk video 86 dtk di VPS 2c (diukur 2026-11-29).
const crypto = require('crypto')
const { execFile } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { promisify } = require('util')
const { pipeline } = require('stream/promises')
const execFileAsync = promisify(execFile)

async function probeVideoCodec(url) {
  try {
    const { stdout } = await execFileAsync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', url], { timeout: 30000 })
    return (stdout || '').trim().toLowerCase()
  } catch { return '' }
}

async function transcodeToH264(url, ytId) {
  const tag = `yt-${ytId}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`
  const src = path.join(os.tmpdir(), tag + '.src.mp4')
  const out = path.join(os.tmpdir(), tag + '.mp4')
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(300000) })
    if (!res.ok || !res.body) throw new Error('Unduhan gagal: HTTP ' + res.status)
    await pipeline(res.body, fs.createWriteStream(src))
    await execFileAsync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-c:a', 'copy', '-movflags', '+faststart', out], { timeout: 600000 })
    return out
  } catch (e) {
    try { fs.unlinkSync(out) } catch {}
    throw e
  } finally {
    try { fs.unlinkSync(src) } catch {}
  }
}

const AES_KEY = Buffer.from('C5D58EF67A7584E4A29F6C35BBC4EB12', 'hex')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36'
const HOST = 'https://save-tube.com'
const CDN_FINDER = 'https://media.savetube.vip/api/random-cdn'

function hdr() {
  return { 'Content-Type': 'application/json', 'User-Agent': UA, Origin: HOST, Referer: HOST + '/' }
}

function decryptPayload(b64) {
  const raw = Buffer.from(String(b64).replace(/\s/g, ''), 'base64')
  if (raw.length < 17) throw new Error('Payload terenkripsi tidak valid.')
  const decipher = crypto.createDecipheriv('aes-128-cbc', AES_KEY, raw.subarray(0, 16))
  return JSON.parse(Buffer.concat([decipher.update(raw.subarray(16)), decipher.final()]).toString('utf8'))
}

async function getJson(url, opt) {
  const res = await fetch(url, { ...opt, signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`)
  return res.json()
}

function formatSize(bytes) {
  if (!bytes || bytes <= 0) return '-'
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  return (bytes / 1024).toFixed(0) + ' KB'
}

async function headSize(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(15000) })
    const len = parseInt(res.headers.get('content-length') || '0', 10)
    return isNaN(len) ? 0 : len
  } catch { return 0 }
}

const ytIdRegex = /(?:http(?:s|):\/\/|)(?:(?:www\.|)?youtube(?:\-nocookie|)\.com\/(?:shorts\/)?(?:watch\?.*(?:|\&)v=|embed\/|v\/)?|youtu\.be\/)([-_0-9A-Za-z]{11})/

/**
 * Download YouTube via savetube (pengganti y2mate yang sudah mati)
 * @param {String} url YouTube URL (watch/shorts/embed/youtu.be)
 * @param {String} quality (audio: `128kbps`, video: `144p`/`240p`/`360p`/`480p`/`720p`/`1080p` — video: target minimal, lihat ytv)
 * @param {String} type (avaiable: `mp3`, `mp4`)
 * @param {String} bitrate (audio: `128`, video: `144`/`240`/`360`/`480`/`720`/`1080` — target minimal)
 * @param {String} server (diabaikan — dipertahankan demi kompatibilitas pemanggil y2mate)
 */
async function yt(url, quality, type, bitrate, server = 'en68') {
  if (!ytIdRegex.test(url)) throw 'Invalid URL'
  const ytId = ytIdRegex.exec(url)[1]
  url = 'https://youtu.be/' + ytId
  const audio = type === 'mp3'
  const cdnRes = await getJson(CDN_FINDER, { headers: hdr() })
  const cdn = cdnRes?.cdn
  if (!cdn) throw new Error('CDN savetube tidak tersedia.')
  const info = await getJson(`https://${cdn}/v2/info`, {
    method: 'POST', headers: hdr(), body: JSON.stringify({ url })
  })
  if (!info.status || !info.data) throw new Error(info.message || 'Video tidak ditemukan atau tidak didukung.')
  const meta = decryptPayload(info.data)

  let dlLink
  if (audio) {
    const dl = await getJson(`https://${cdn}/download`, {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({ downloadType: 'audio', quality: '128', key: meta.key })
    })
    dlLink = dl?.data?.downloadUrl
    if (!dl.status || !dlLink) throw new Error('Server savetube sedang antre/sibuk atau kualitas tidak tersedia. Coba lagi.')
  } else {
    // Video: target minimal 1080p (permintaan owner 2026-11-29).
    // Ambil format tertinggi yang tersedia; utamakan yang >= target
    // (1080/1440/2160), lalu turun bila satu kualitas gagal diunduh.
    const want = parseInt(String(bitrate || quality || '1080').replace(/[^0-9]/g, ''), 10) || 1080
    const available = [...new Set((meta.video_formats || [])
      .map(f => parseInt(f.quality || f.height, 10))
      .filter(n => n > 0))].sort((a, b) => b - a)
    let cands = available.length ? available : [want]
    const high = cands.filter(n => n >= want)
    if (high.length) cands = high
    let lastErr = null
    for (const q of cands) {
      try {
        const dl = await getJson(`https://${cdn}/download`, {
          method: 'POST', headers: hdr(),
          body: JSON.stringify({ downloadType: 'video', quality: String(q), key: meta.key })
        })
        if (dl.status && dl?.data?.downloadUrl) { dlLink = dl.data.downloadUrl; break }
        lastErr = new Error('Server savetube sedang antre/sibuk atau kualitas tidak tersedia. Coba lagi.')
      } catch (e) { lastErr = e }
    }
    if (!dlLink) throw lastErr || new Error('Server savetube sedang antre/sibuk atau kualitas tidak tersedia. Coba lagi.')
  }

  const filesizeBytes = await headSize(dlLink)
  // H.264 otomatis (2026-11-29): bila video bukan h264 (savetube 1080p
  // = AV1), transcode ke H.264 agar bisa jadi Status WhatsApp.
  let localFile = null
  if (!audio) {
    const codec = await probeVideoCodec(dlLink)
    if (codec && codec !== 'h264') {
      try { localFile = await transcodeToH264(dlLink, ytId) } catch { localFile = null }
    }
  }
  const finalSizeBytes = localFile ? fs.statSync(localFile).size : filesizeBytes
  return {
    dl_link: dlLink,
    // Path lokal file H.264 bila ditranscode; null bila sumber sudah
    // h264 / audio / transcode gagal (pemanggil kirim dl_link, lalu
    // hapus file ini setelah terkirim).
    file: localFile,
    thumb: meta.thumbnail || `https://i.ytimg.com/vi/${ytId}/maxresdefault.jpg`,
    title: meta.title || 'YouTube',
    filesizeF: formatSize(finalSizeBytes),
    // PENTING: filesize dalam KB, bukan byte — ketiga pemanggil
    // (yta.js/ytv.js/play.js) membandingkan `(limit) * 1024 < filesize`
    // dengan asumsi filesize KB (lib y2mate lama: "2.08 MB" → 2080).
    filesize: Math.round(finalSizeBytes / 1024)
  }
}

module.exports = {
  yt,
  ytIdRegex,
  /**
   * Download YouTube Video as Audio via savetube (dulu y2mate)
   * @param {String} url YouTube Video URL
   * @param {String} server (diabaikan — kompatibilitas)
   */
  yta(url, server = 'en68') { return yt(url, '128kbps', 'mp3', '128', server) },
  /**
   * Download YouTube Video as Video via savetube (dulu y2mate)
   * Minimal 1080p (permintaan owner 2026-11-29); lebih tinggi bila tersedia.
   * @param {String} url YouTube Video URL
   * @param {String} server (diabaikan — kompatibilitas)
   */
  ytv(url, server = 'en68') { return yt(url, '1080p', 'mp4', '1080', server) },
  servers: ['id4', 'en60', 'en61', 'en68']
}
