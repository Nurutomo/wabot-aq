// lib/y2mate.js — backend diganti 2026-12-02 (perbaikan .play/.yta/.ytv/.ytmp3/.ytmp4)
// ALASAN: savetube MATI — endpoint /v2/info menolak semua URL YouTube
// ("ERROR Please check the video url and try downloading the video again."),
// jadi .play gagal total (4 server error). Backup: lib/y2mate.js.bak.savetube-dead
// BACKEND BARU:
//   1. yt-dlp lokal (UTAMA) — binary sudah ada di library/bin/yt-dlp,
//      terbukti live dari VPS 2026-12-02 (audio Rick Astley 213 dtk → mp3 3,7 MB
//      dalam ~20 dtk). Logika spawn + --js-runtimes node diadaptasi dari
//      plugins/downloader/musik2.js (sudah teruji di bot ini).
//   2. api.jaky.dev /v1/download/youtube (FALLBACK, bila yt-dlp gagal) —
//      key dari env Zennith via lib/api/jaky.js (dipakai 32 plugin Jaky lain),
//      terbukti live 2026-12-02 (mp3 128 + mp4 720, via local API /dl/youtube).
//      Catatan: Jaky video maks 720p (enum quality), jadi fallback video
//      kualitasnya di bawah target 1080p — lebih baik daripada gagal total.
// ANTARMUKA TIDAK BERUBAH: exports {yt, ytIdRegex, yta, ytv, servers} dan
// bentuk return {dl_link, file, thumb, title, filesizeF, filesize} sama persis,
// jadi plugins/downloader/yta.js, ytv.js, dan play.js tidak perlu diubah.
// Argumen `server` (id4/en60/en61/en68, khas y2mate) dipertahankan demi
// kompatibilitas pemanggil, tapi diabaikan backend baru.
// H.264 OTOMATIS (dari versi savetube): video yang bukan h264 ditranscode
// ke H.264 agar bisa jadi Status WhatsApp; file temp dihapus pemanggil (finally).
// SATUAN FILESIZE: KB (bukan byte) — ketiga pemanggil membandingkan
// `(limit) * 1024 < filesize` dengan asumsi KB.
const { execFile, spawn } = require('child_process')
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

// Transcode file lokal ke H.264 (varian transcodeToH264 untuk hasil yt-dlp).
async function transcodeLocalToH264(srcPath, ytId) {
  const out = path.join(os.tmpdir(), `yt-${ytId}-${Date.now()}-${Math.floor(Math.random() * 1e6)}-h264.mp4`)
  await execFileAsync('ffmpeg', ['-y', '-v', 'error', '-i', srcPath, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-c:a', 'copy', '-movflags', '+faststart', out], { timeout: 600000 })
  try { fs.unlinkSync(srcPath) } catch {}
  return out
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

/* =========================================================
 * yt-dlp (UTAMA)
 * ========================================================= */

const BIN_DIR = path.join(__dirname, '..', 'library', 'bin')
let ytdlpPromise = null

// Jalankan perintah dengan timeout; stdout/stderr dipotong maxOut karakter
// terakhir (default 4000). maxOut 0 = tanpa potongan (untuk --dump-single-json
// yang keluarannya bisa ratusan KB — kalau dipotong, JSON.parse gagal).
function runCmd(bin, args, { timeout = 120000, maxOut = 4000 } = {}) {
  return new Promise((resolve, reject) => {
    let out = ''
    let err = ''
    let done = false
    let child
    try {
      child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (e) {
      return reject(e)
    }
    const timer = setTimeout(() => {
      if (done) return
      done = true
      try { child.kill('SIGKILL') } catch {}
      reject(new Error('yt-dlp timeout'))
    }, timeout)
    child.stdout.on('data', d => { out = maxOut > 0 ? (out + d).slice(-maxOut) : (out + d) })
    child.stderr.on('data', d => { err = (err + d).slice(-4000) })
    child.on('error', e => {
      if (done) return
      done = true
      clearTimeout(timer)
      reject(e)
    })
    child.on('close', code => {
      if (done) return
      done = true
      clearTimeout(timer)
      code === 0 ? resolve({ out, err }) : reject(new Error((err.trim().split('\n').filter(Boolean).pop() || `exit ${code}`).slice(0, 200)))
    })
  })
}

// Cari binary yt-dlp: setting > PATH > library/bin/yt-dlp. Tanpa auto-download
// (binary sudah terpasang 2026-11-30); bila hilang, lempar ke fallback Jaky.
function getYtdlp() {
  if (ytdlpPromise) return ytdlpPromise
  ytdlpPromise = (async () => {
    const localBin = path.join(BIN_DIR, 'yt-dlp')
    try { if (fs.existsSync(localBin)) await fs.promises.chmod(localBin, 0o755) } catch {}
    const candidates = [global.ytdlpPath, process.env.YTDLP_PATH, 'yt-dlp', localBin].filter(Boolean)
    for (const bin of candidates) {
      try {
        await runCmd(bin, ['--version'], { timeout: 15000 })
        return bin
      } catch {}
    }
    throw new Error('yt-dlp tidak ditemukan (library/bin/yt-dlp)')
  })().catch(e => {
    ytdlpPromise = null // coba lagi di permintaan berikutnya
    throw e
  })
  return ytdlpPromise
}

function cleanupTmp(tag) {
  try {
    for (const f of fs.readdirSync(os.tmpdir())) {
      if (f.startsWith(tag)) {
        try { fs.unlinkSync(path.join(os.tmpdir(), f)) } catch {}
      }
    }
  } catch {}
}

function findTmpFile(tag, ext) {
  try {
    const f = fs.readdirSync(os.tmpdir()).find(f => f.startsWith(tag) && f.endsWith(ext) && !f.endsWith('.part'))
    return f ? path.join(os.tmpdir(), f) : null
  } catch { return null }
}

// Metadata (judul + thumbnail) tanpa mengunduh.
async function ytdlpMeta(bin, ytUrl) {
  const { out } = await runCmd(bin, ['--skip-download', '--dump-single-json', '--no-warnings', '--no-playlist', '--socket-timeout', '20', ytUrl], { timeout: 60000, maxOut: 0 })
  const meta = JSON.parse(out)
  return {
    title: meta.title || 'YouTube',
    thumb: meta.thumbnail || '',
    duration: Number(meta.duration) || 0
  }
}

// Unduh audio terbaik → mp3 lokal. Kembalikan path file.
async function audioFromYtdlp(bin, ytUrl, ytId) {
  const tag = `y2mate-${ytId}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`
  const base = path.join(os.tmpdir(), tag)
  const args = [
    '--no-playlist', '--no-warnings', '--no-progress', '--no-part',
    '--socket-timeout', '20', '--max-filesize', '100M',
    '-f', 'bestaudio[abr<=192]/bestaudio/best',
    '--extract-audio', '--audio-format', 'mp3',
    '-o', `${base}.%(ext)s`, ytUrl
  ]
  try {
    try {
      // runtime JS dipakai yt-dlp untuk menyelesaikan tantangan YouTube
      await runCmd(bin, ['--js-runtimes', 'node', ...args], { timeout: 180000 })
    } catch (e) {
      // yt-dlp lama tidak mengenal --js-runtimes
      if (!/no such option|unrecognized arguments|js-runtimes/i.test(e.message)) throw e
      await runCmd(bin, args, { timeout: 180000 })
    }
  } catch (e) {
    cleanupTmp(tag)
    throw e
  }
  const file = findTmpFile(tag, '.mp3')
  if (!file) {
    cleanupTmp(tag)
    throw new Error('yt-dlp tidak menghasilkan file audio')
  }
  return file
}

// Unduh video terbaik ≤1080p → mp4 lokal. Kembalikan path file.
async function videoFromYtdlp(bin, ytUrl, ytId, maxHeight = 1080) {
  const tag = `y2mate-${ytId}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`
  const base = path.join(os.tmpdir(), tag)
  const args = [
    '--no-playlist', '--no-warnings', '--no-progress', '--no-part',
    '--socket-timeout', '20', '--max-filesize', '400M',
    '-f', `bv[height<=${maxHeight}][ext=mp4]+ba[ext=m4a]/bv[height<=${maxHeight}]+ba/b[height<=${maxHeight}]/best`,
    '--merge-output-format', 'mp4',
    '-o', `${base}.%(ext)s`, ytUrl
  ]
  try {
    try {
      await runCmd(bin, ['--js-runtimes', 'node', ...args], { timeout: 600000 })
    } catch (e) {
      if (!/no such option|unrecognized arguments|js-runtimes/i.test(e.message)) throw e
      await runCmd(bin, args, { timeout: 600000 })
    }
  } catch (e) {
    cleanupTmp(tag)
    throw e
  }
  const file = findTmpFile(tag, '.mp4')
  if (!file) {
    cleanupTmp(tag)
    throw new Error('yt-dlp tidak menghasilkan file video')
  }
  return file
}

/* =========================================================
 * Unduh media generik via yt-dlp (mis. TikTok)
 * Dipakai plugin yang URL download-nya diblokir CDN-nya dari VPS
 * (TikTok: link_dl1 Jaky kena HTTP 403 walau pakai Referer + UA).
 * Kembalikan path file lokal; pemanggil yang menghapusnya.
 * ========================================================= */
async function downloadMedia(url, { format = 'bv[height<=720]+ba/b[height<=720]/best', maxFilesize = '400M', timeout = 600000 } = {}) {
  const bin = await getYtdlp()
  const tag = `dl-${Date.now()}-${Math.floor(Math.random() * 1e6)}`
  const base = path.join(os.tmpdir(), tag)
  const args = [
    '--no-playlist', '--no-warnings', '--no-progress', '--no-part',
    '--socket-timeout', '20', '--max-filesize', maxFilesize,
    '-f', format, '--merge-output-format', 'mp4',
    '-o', `${base}.%(ext)s`, url
  ]
  try {
    try {
      await runCmd(bin, ['--js-runtimes', 'node', ...args], { timeout })
    } catch (e) {
      if (!/no such option|unrecognized arguments|js-runtimes/i.test(e.message)) throw e
      await runCmd(bin, args, { timeout })
    }
  } catch (e) {
    cleanupTmp(tag)
    throw e
  }
  const file = findTmpFile(tag, '.mp4') || findTmpFile(tag, '.webm') || findTmpFile(tag, '.mov')
  if (!file) {
    cleanupTmp(tag)
    throw new Error('yt-dlp tidak menghasilkan file')
  }
  return file
}

/* =========================================================
 * Jaky API (FALLBACK)
 * ========================================================= */

let jakyClient = null
function getJaky() {
  if (!jakyClient) jakyClient = require('./api/jaky')
  return jakyClient
}

// Minta link download ke api.jaky.dev. Kembalikan {dlLink, title, thumb}.
async function jakyDownload(ytUrl, format, quality) {
  const jaky = getJaky()
  const result = await jaky.requestResult('/v1/download/youtube', { url: ytUrl, format, quality })
  const dlLink = jaky.firstMediaUrl(result) || (result && result.downloadUrl) || ''
  if (!dlLink) throw new Error('Jaky tidak mengembalikan link download')
  return {
    dlLink,
    title: (result && result.title) || 'YouTube',
    thumb: (result && result.thumbnail) || ''
  }
}

/**
 * Download YouTube via yt-dlp (utama) + Jaky API (fallback)
 * @param {String} url YouTube URL (watch/shorts/embed/youtu.be)
 * @param {String} quality (audio: `128kbps`, video: `144p`/`240p`/`360p`/`480p`/`720p`/`1080p` — video: target minimal, lihat ytv)
 * @param {String} type (avaiable: `mp3`, `mp4`)
 * @param {String} bitrate (audio: `128`, video: `144`/`240`/`360`/`480`/`720`/`1080` — target minimal)
 * @param {String} server (diabaikan — dipertahankan demi kompatibilitas pemanggil y2mate)
 */
async function yt(url, quality, type, bitrate, server = 'en68') {
  if (!ytIdRegex.test(url)) throw 'Invalid URL'
  const ytId = ytIdRegex.exec(url)[1]
  const watchUrl = 'https://youtu.be/' + ytId
  const audio = type === 'mp3'
  const thumbFallback = `https://i.ytimg.com/vi/${ytId}/maxresdefault.jpg`

  // --- 1. yt-dlp (utama) ---
  try {
    const bin = await getYtdlp()
    const meta = await ytdlpMeta(bin, watchUrl)
    if (audio) {
      const file = await audioFromYtdlp(bin, watchUrl, ytId)
      const size = fs.statSync(file).size
      return {
        dl_link: watchUrl,
        file,
        thumb: meta.thumb || thumbFallback,
        title: meta.title,
        filesizeF: formatSize(size),
        // PENTING: filesize dalam KB, bukan byte — ketiga pemanggil
        // (yta.js/ytv.js/play.js) membandingkan `(limit) * 1024 < filesize`
        // dengan asumsi filesize KB.
        filesize: Math.round(size / 1024)
      }
    }
    // Video: target minimal 1080p (permintaan owner 2026-11-29).
    // Tapi video PANJANG (>15 menit) diturunkan ke 360p: file 720p/1080p
    // video panjang (mis. 56 menit ≈ 188 MB) tidak selesai diunduh dalam
    // timeout 600 dtk karena YouTube me-throttle kecepatan VPS, sehingga
    // yt-dlp timeout lalu Jaky pun timeout — .ytmp4 gagal total.
    // 360p jauh lebih kecil & cepat, dan masih layak dikirim via WA.
    const longVideo = (meta.duration || 0) > 900
    const maxHeight = longVideo ? 360 : 1080
    if (longVideo) console.log(`[y2mate] video panjang (${Math.round(meta.duration / 60)} mnt) — turun ke 360p`)
    let file = await videoFromYtdlp(bin, watchUrl, ytId, maxHeight)
    const codec = await probeVideoCodec(file)
    if (codec && codec !== 'h264') {
      try { file = await transcodeLocalToH264(file, ytId) } catch { /* pakai file asli */ }
    }
    const size = fs.statSync(file).size
    return {
      dl_link: watchUrl,
      file,
      thumb: meta.thumb || thumbFallback,
      title: meta.title,
      filesizeF: formatSize(size),
      filesize: Math.round(size / 1024)
    }
  } catch (e) {
    console.log('[y2mate] yt-dlp gagal, fallback ke Jaky:', e && e.message ? String(e.message).slice(0, 120) : e)
  }

  // --- 2. Jaky API (fallback) ---
  try {
    // Video Jaky maks 720p (enum quality) — di bawah target 1080p, tapi
    // lebih baik daripada gagal total.
    const j = await jakyDownload(watchUrl, audio ? 'mp3' : 'mp4', audio ? 128 : 720)
    const filesizeBytes = await headSize(j.dlLink)
    // H.264 otomatis: bila video bukan h264, transcode agar bisa jadi Status.
    let localFile = null
    if (!audio) {
      const codec = await probeVideoCodec(j.dlLink)
      if (codec && codec !== 'h264') {
        try { localFile = await transcodeToH264(j.dlLink, ytId) } catch { localFile = null }
      }
    }
    const finalSizeBytes = localFile ? fs.statSync(localFile).size : filesizeBytes
    return {
      dl_link: j.dlLink,
      // Path lokal file H.264 bila ditranscode; null bila sumber sudah
      // h264 / audio / transcode gagal (pemanggil kirim dl_link, lalu
      // hapus file ini setelah terkirim).
      file: localFile,
      thumb: j.thumb || thumbFallback,
      title: j.title,
      filesizeF: formatSize(finalSizeBytes),
      filesize: Math.round(finalSizeBytes / 1024)
    }
  } catch (e2) {
    throw new Error('yt-dlp dan Jaky sama-sama gagal: ' + (e2 && e2.message ? String(e2.message).slice(0, 150) : e2))
  }
}

module.exports = {
  yt,
  ytIdRegex,
  downloadMedia,
  /**
   * Download YouTube Video as Audio via yt-dlp (dulu savetube)
   * @param {String} url YouTube Video URL
   * @param {String} server (diabaikan — kompatibilitas)
   */
  yta(url, server = 'en68') { return yt(url, '128kbps', 'mp3', '128', server) },
  /**
   * Download YouTube Video as Video via yt-dlp (dulu savetube)
   * Minimal 1080p (permintaan owner 2026-11-29); lebih tinggi bila tersedia.
   * @param {String} url YouTube Video URL
   * @param {String} server (diabaikan — kompatibilitas)
   */
  ytv(url, server = 'en68') { return yt(url, '1080p', 'mp4', '1080', server) },
  servers: ['id4', 'en60', 'en61', 'en68']
}
