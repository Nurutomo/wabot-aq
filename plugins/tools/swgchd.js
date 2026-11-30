/**
 * Status WhatsApp Group HD — migrasi dari plugins-foreign/bochiteam/swhd.js (ESM) ke CJS.
 * Perintah: .swgchd / .uphd — BUKAN .swhd (itu plugins/tools/swhd.js, fitur beda:
 * document -> media, tetap dipakai, jangan digabung).
 * Fungsi: enhance video 2x ala Remini (ffmpeg) lalu upload ke Status Grup (SWGC).
 * Requirements : axios, cheerio, baileys, ffmpeg (system binary).
 * Migrasi 2026-11-30 (Wave 2, bochiteam): import -> require, export default -> module.exports.
 */

const fs = require('fs')
const os = require('os')
const path = require('path')
const crypto = require('crypto')
const { spawn, spawnSync } = require('child_process')
const axios = require('axios')
const cheerio = require('cheerio')
const { generateWAMessageContent } = require('baileys')

const TARGET_URL = 'https://play.google.com/store/apps/details?id=com.bigwinepot.nwdn.international'
const APP_ID = 'com.bigwinepot.nwdn.international'
const DEFAULT_FEATURE = 'AI Video Enhancer'
const DEFAULT_STATUS_NAME = 'wabot-aq — Azaelve'
const DEFAULT_STATUS_EMOJI = '✨'

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
const BENIGN_UA =
  'Mozilla/5.0 (Linux; Android 13; SM-S901B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'

const TMP_DIR = path.join(os.tmpdir(), 'swhd-video')

const FETCH_ATTEMPTS = Number(process.env.REMINI_V2_FETCH_ATTEMPTS || 3)
const ENHANCE_ATTEMPTS = Number(process.env.REMINI_V2_ENHANCE_ATTEMPTS || 3)
const FFMPEG_TIMEOUT_MS = Number(process.env.REMINI_V2_FFMPEG_TIMEOUT || 15 * 60 * 1000)
const MAX_URL_SIZE = 300 * 1024 * 1024

const VIDEO_EXT_RE = /\.(mp4|mov|m4v|webm|mkv|flv|avi|wmv|ts|3gp|mpeg|mpg)$/i
const emojiRe = /^\p{Extended_Pictographic}/u

/* ---------------------------------------------------------------- util */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function localTime() {
  return new Date().toISOString().replace('T', ' ').replace(/\..+/, 'Z')
}

function log(tag, msg) {
  console.error(`[${localTime()}][swhd][${tag}] ${msg}`)
}

function fmtBytes(bytes) {
  const b = Number(bytes) || 0
  if (b >= 1073741824) return `${(b / 1073741824).toFixed(2)} GB`
  if (b >= 1048576) return `${(b / 1048576).toFixed(2)} MB`
  return `${(b / 1024).toFixed(2)} KB`
}

function fmtMmss(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

function fmtFps(rational) {
  if (!rational) return null
  const s = String(rational).trim()
  const m = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (m) {
    const den = Number(m[2]) || 1
    if (den <= 0) return null
    const v = Number(m[1]) / den
    return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null
  }
  const v = Number(s)
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null
}

function mkJobId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${crypto.randomBytes(4).toString('hex')}`
}

function formatName(probeFormat, filename) {
  const f = String(probeFormat || '').toLowerCase()
  if (f.includes('webm')) return 'webm'
  if (f.includes('mkv')) return 'mkv'
  if (f.includes('avi')) return 'avi'
  if (/mp4|m4v|mov|3gp|mj2/.test(f)) {
    const ext = path.extname(String(filename || '')).toLowerCase().replace('.', '')
    return ['.mp4', '.m4v', '.mov', '.3gp'].includes(`.${ext}`) ? ext : 'mp4'
  }
  return f.split(',')[0] || 'mp4'
}

/* ----------------------------------------------------- status helpers */

async function buildMedia(conn, payload) {
  return generateWAMessageContent(payload, { upload: conn.waUploadToServer })
}

const statusContext = (listName, listEmoji) => ({
  expiration: 86400,
  disappearingMode: { initiator: 0 },
  featureEligibilities: {
    cannotBeRanked: false,
    canBeReshared: true,
    canReceiveMultiReact: true
  },
  statusSourceType: 4,
  statusAttributions: [{ type: 10 }],
  isGroupStatus: true,
  statusAudienceMetadata: {
    audienceType: 2,
    listName,
    listEmoji
  }
})

/* ------------------------------------------------------- axios + retry */

function axiosClient(timeout, ua) {
  return axios.create({
    timeout,
    maxRedirects: 5,
    maxContentLength: MAX_URL_SIZE,
    headers: {
      'User-Agent': ua || DEFAULT_UA,
      'Accept-Language': 'en-US,en;q=0.9',
      Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
      'Cache-Control': 'no-cache'
    }
  })
}

async function withRetry(label, attempts, fn) {
  let lastErr = null
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn(i)
    } catch (e) {
      lastErr = e
      if (i < attempts) {
        const wait = 1200 * i
        log('retry', `${label} gagal (${i}/${attempts}): ${e?.message || e} -> tunggu ${wait}ms`)
        await sleep(wait)
      }
    }
  }
  throw lastErr || new Error(`${label} failed`)
}

/* -------------------------------------------------- play store scraper */

async function fetchPage(url, { attempts = FETCH_ATTEMPTS, timeout = 30000 } = {}) {
  const modes = [
    { ua: DEFAULT_UA, host: url },
    { ua: BENIGN_UA, host: url },
    { ua: BENIGN_UA, host: `${url}&gl=US&hl=en` }
  ]
  let lastErr = null
  for (let m = 0; m < modes.length; m++) {
    try {
      return await withRetry(`fetchPage[${m}]`, attempts, async () => {
        const http = axiosClient(timeout, modes[m].ua)
        const res = await http.get(modes[m].host, {
          responseType: 'text',
          validateStatus: () => true
        })
        const html = typeof res.data === 'string' ? res.data : String(res.data || '')
        if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
        if (!html || html.length < 5000) throw new Error(`Page terlalu kecil (${html.length}b)`)
        return { html, status: res.status }
      })
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr || new Error('Page fetch failed')
}

function parseProjectJson(html) {
  try {
    const $ = cheerio.load(html)
    const raw = $('script[type="application/ld+json"]').first().html()
    if (raw) return JSON.parse(raw)
  } catch {}
  const m = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]{20,}?)<\/script>/i)
  if (m) {
    try {
      return JSON.parse(m[1])
    } catch {}
  }
  return null
}

function detectFeature(name, description, extra) {
  const hay = `${name || ''} ${description || ''} ${extra || ''}`
  if (/video\s*enhanc|enhanc[a-z]*\s*video|video\s*enhancer|remini\s*video/i.test(hay)) {
    return 'AI Video Enhancer'
  }
  const m = hay.match(/AI Photo Enhancer|Photo Enhancer|AI Enhancer/i)
  return m ? `${m[0]}` : DEFAULT_FEATURE
}

async function scrapeReminiApp(targetUrl = TARGET_URL, opts = {}) {
  const { html, status } = await fetchPage(targetUrl, opts)
  const ld = parseProjectJson(html) || {}

  const $ = cheerio.load(html)
  const name =
    ld.name ||
    $('span[itemprop="name"]').first().text().trim() ||
    ($('meta[property="og:title"]').attr('content') || '')
      .replace(/ - Apps on Google Play$/i, '')
      .trim() ||
    null

  const description =
    ld.description ||
    $('div[itemprop="description"]').first().text().trim() ||
    ($('meta[name="description"]').attr('content') || '').trim() ||
    null

  if (!name && !description) {
    throw new Error('Empty app data (page layout changed)')
  }

  return {
    package: APP_ID,
    url: ld.url || targetUrl,
    http_code: status,
    name,
    feature: detectFeature(name, description)
  }
}

/* ------------------------------------------------------ video metadata */

function findBin(name, envKey) {
  if (process.env[envKey] && fs.existsSync(process.env[envKey])) return process.env[envKey]
  try {
    const w = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], {
      encoding: 'utf8',
      shell: process.platform !== 'win32'
    })
    const hit = (w.stdout || '')
      .split('\n')
      .map((s) => s.trim())
      .find((s) => s && fs.existsSync(s))
    if (hit) return hit
  } catch {}

  const cands =
    process.platform === 'android'
      ? ['/data/data/com.termux/files/usr/bin']
      : [process.env.PREFIX, '/data/data/com.termux/files/usr/bin']
          .filter(Boolean)
          .map((p) => path.join(p, 'bin'))
  cands.push(path.join(os.tmpdir(), 'bin'))

  for (const dir of cands) {
    const p = path.join(dir, name)
    try {
      if (fs.existsSync(p)) return p
    } catch {}
  }
  return null
}

let ffprobeBin = null

function parseMp4Fallback(file) {
  const buf = fs.readFileSync(file)
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  const be32 = (o) => view.getUint32(o, false)
  const be64 = (o) => Number(view.getBigUint64(o, false))
  const type = (o) => String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3])
  const out = {}

  function find(boot, want, end) {
    let p = boot
    while (p + 8 <= end) {
      const size = be32(p)
      const t = type(p + 4)
      if (size === 1 || size === 0) break
      if (t === want) return p
      p += size
    }
    return -1
  }

  const moov = find(0, 'moov', buf.length)
  if (moov < 0) return null
  const moovEnd = moov + be32(moov)

  const mvhd = find(moov + 8, 'mvhd', moovEnd)
  if (mvhd >= 0) {
    const ver = buf[mvhd + 8]
    if (ver === 0) {
      out.timescale = be32(mvhd + 20)
      out.duration = be32(mvhd + 24)
    } else {
      out.timescale = be32(mvhd + 28)
      out.duration = be64(mvhd + 32)
    }
  }

  let p = moov + 8
  while (p + 8 <= moovEnd) {
    const size = be32(p)
    if (type(p + 4) === 'trak') {
      const trakEnd = p + size
      const hdlr = find(p + 8, 'hdlr', trakEnd)
      const tkhd = find(p + 8, 'tkhd', trakEnd)
      const mdhd = find(p + 8, 'mdhd', trakEnd)
      const handlerType = hdlr >= 0 ? buf.subarray(hdlr + 16, hdlr + 20).toString('latin1') : ''

      if (handlerType === 'vide') {
        if (tkhd >= 0) {
          out.width = be32(tkhd + size - 8) / 65536
          out.height = be32(tkhd + size - 4) / 65536
        }
        if (mdhd >= 0) {
          const ver = buf[mdhd + 8]
          out.trackTimescale = ver === 0 ? be32(mdhd + 20) : be32(mdhd + 28)
          out.trackDuration = ver === 0 ? be32(mdhd + 24) : be64(mdhd + 32)
        }
        const stts = find(p + 8, 'stts', trakEnd)
        if (stts >= 0) {
          const cnt = be32(stts + 12)
          let samples = 0
          for (let e = 0; e < cnt; e++) {
            const off = stts + 16 + e * 8
            if (off + 8 > stts + size) break
            samples += be32(off)
          }
          if (samples && out.trackTimescale && out.trackDuration) {
            out.fps = samples / (out.trackDuration / out.trackTimescale)
          }
        }
        const stsd = find(p + 8, 'stsd', trakEnd)
        if (stsd >= 0 && stsd + 24 <= stsd + size) {
          out.codec = buf.subarray(stsd + 20, stsd + 24).toString('latin1')
        }
      } else if (handlerType === 'soun') {
        out.hasAudioTrack = true
      }

      p = trakEnd
      continue
    }
    p += size || 8
  }

  if (!out.width || !out.height || !out.duration) return null
  const seconds = out.duration / (out.timescale || 1000)
  return {
    width: Math.round(out.width),
    height: Math.round(out.height),
    duration: seconds,
    fps: out.fps ? Math.round(out.fps * 100) / 100 : null,
    codec: out.codec || 'unknown',
    audio: !!out.hasAudioTrack,
    format: 'mp4',
    probe: 'js-mp4'
  }
}

function runFfprobe(bin, file) {
  return new Promise((resolve, reject) => {
    const args = [
      '-v', 'error',
      '-show_entries', 'stream=index,codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate,duration,bit_rate',
      '-show_entries', 'format=format_name,duration,size,bit_rate',
      '-of', 'json',
      file
    ]
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', reject)

    const kill = setTimeout(() => {
      try {
        child.kill('SIGKILL')
      } catch {}
      reject(new Error('ffprobe timeout'))
    }, 60000)

    child.on('close', () => {
      clearTimeout(kill)
      try {
        const j = JSON.parse(out || '{}')
        const streams = j.streams || []
        const v = streams.find((s) => s.codec_type === 'video') || null
        const hasAudio = streams.some((s) => s.codec_type === 'audio')
        if (!v) throw new Error('tidak ada video stream')
        resolve({
          width: Number(v.width) || null,
          height: Number(v.height) || null,
          duration: Number(Number(v.duration) || Number(j.format?.duration) || 0) || null,
          fps: fmtFps(v.avg_frame_rate) || fmtFps(v.r_frame_rate) || null,
          codec: v.codec_name || null,
          audio: hasAudio,
          format: String(j.format?.format_name || 'mp4').split(',')[0],
          size: Number(j.format?.size) || null,
          probe: 'ffprobe'
        })
      } catch (e) {
        reject(new Error(`ffprobe parse: ${e.message} / ${err.slice(0, 120)}`))
      }
    })
  })
}

async function probeVideoFile(inputPath) {
  const bin = ffprobeBin || findBin('ffprobe', 'FFPROBE_PATH')
  if (bin) {
    ffprobeBin = bin
    try {
      return await withRetry('ffprobe', 2, async () => {
        const meta = await runFfprobe(bin, inputPath)
        if (!meta || !meta.width || !meta.duration) throw new Error('probe kosong/tidak valid')
        return meta
      })
    } catch (e) {
      log('probe', `ffprobe gagal: ${e.message} -> fallback parser MP4 JS`)
    }
  }

  const js = parseMp4Fallback(inputPath)
  if (!js) {
    throw new Error(
      `Tidak bisa membaca metadata video: ${path.basename(inputPath)} (pasang ffmpeg/ffprobe di sistem)`
    )
  }
  return js
}

/* ------------------------------------------------------ video enhancer */

function runFfmpegFilter(bin, inputPath, outPath, filter, meta) {
  return new Promise((resolve, reject) => {
    const args = [
      '-y',
      '-hide_banner',
      '-nostdin',
      '-loglevel', 'warning',
      '-stats',
      '-i', inputPath,
      '-vf', filter,
      '-vsync', 'cfr',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '20',
      '-pix_fmt', 'yuv420p',
      ...(meta?.audio ? ['-c:a', 'aac', '-b:a', '128k'] : ['-an']),
      '-movflags', '+faststart',
      outPath
    ]
    const child = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    let lastTick = 0

    child.stderr.on('data', (d) => {
      err += d
      const line = String(d)
      const m = line.match(/time=\s*(\d+):(\d+):(\d+\.?\d*)/g)
      const last = m && m[m.length - 1]
      const now = Date.now()
      if (last && now - lastTick > 3000) {
        lastTick = now
        log('ffmpeg', `progress ${last.trim()}`)
      }
    })

    child.on('error', reject)
    const kill = setTimeout(() => {
      try {
        child.kill('SIGKILL')
      } catch {}
      reject(new Error(`FFmpeg timeout (${Math.round(FFMPEG_TIMEOUT_MS / 1000)}s)`))
    }, FFMPEG_TIMEOUT_MS)

    child.on('close', (code) => {
      clearTimeout(kill)
      if (code === 0 && fs.existsSync(outPath) && fs.statSync(outPath).size > 1024) {
        resolve()
      } else {
        const reason = (err.match(/Error[^\n]*/) || [err.slice(-200)])[0].slice(0, 200)
        reject(new Error(`FFmpeg exit ${code}: ${reason}`))
      }
    })
  })
}

async function localEnhanceVideo(inputPath, outPath, meta) {
  const bin = findBin('ffmpeg', 'FFMPEG_PATH')
  if (!bin) {
    throw new Error(
      'Binary ffmpeg tidak ditemukan di sistem. Install terlebih dahulu (apt install ffmpeg / pkg install ffmpeg).'
    )
  }

  const chains = [
    'scale=iw*2:ih*2:flags=lanczos,hqdn3d=1:0.8:6:6,unsharp=5:5:0.8:5:5:0.4,eq=contrast=1.06:saturation=1.10:brightness=0.02',
    'scale=iw*2:ih*2:flags=lanczos,unsharp=5:5:0.8:5:5:0.4',
    'scale=iw*2:ih*2:flags=bicubic'
  ]

  let lastErr = null
  for (let i = 0; i < chains.length; i++) {
    try {
      log('engine', `ffmpeg upscale 2x (filter #${i + 1})`)
      await runFfmpegFilter(bin, inputPath, outPath, chains[i], meta)
      return { engine: 'ffmpeg', filter: chains[i].split(',')[0] }
    } catch (e) {
      lastErr = e
      log('engine', `filter #${i + 1} gagal: ${e.message}`)
      try {
        if (fs.existsSync(outPath)) fs.unlinkSync(outPath)
      } catch {}
    }
  }
  throw lastErr || new Error('Semua filter FFmpeg gagal')
}

/* ------------------------------------------------------------ pipeline */

async function prepareInput(source, jobId) {
  fs.mkdirSync(TMP_DIR, { recursive: true })

  if (Buffer.isBuffer(source)) {
    const dest = path.join(TMP_DIR, `${jobId}_in.mp4`)
    fs.writeFileSync(dest, source)
    return { inputPath: dest, originalUrl: null }
  }

  if (typeof source === 'string' && /^https?:\/\//i.test(source)) {
    const urlObj = new URL(source)
    let fname = path.basename(urlObj.pathname).split('?')[0] || 'download.mp4'
    if (!VIDEO_EXT_RE.test(fname)) fname = `${fname}.mp4`
    const dest = path.join(TMP_DIR, `${jobId}_${fname}`)

    await withRetry('download', 3, async () => {
      const http = axiosClient(180000)
      const res = await http.get(source, {
        responseType: 'arraybuffer',
        maxContentLength: MAX_URL_SIZE
      })
      const size = res.data ? Buffer.byteLength(res.data) : 0
      if (size < 4096) throw new Error('File video dari URL terlalu kecil atau kosong')
      fs.writeFileSync(dest, Buffer.from(res.data))
    })

    return { inputPath: dest, originalUrl: source }
  }

  throw new Error('Sumber input tidak valid (harus berupa Buffer media atau URL video)')
}

async function processEnhance(source, opts = {}) {
  const started = Date.now()
  const jobId = mkJobId('swhd')
  let inputPath = null
  let outPath = null

  try {
    let app = null
    try {
      app = await withRetry('scrapeReminiApp', 2, () =>
        scrapeReminiApp(TARGET_URL, { attempts: opts.appAttempts || 2 })
      )
    } catch (e) {
      log('scrape', `Fallback metadata: ${e.message}`)
    }

    const prep = await prepareInput(source, jobId)
    inputPath = prep.inputPath
    if (!fs.existsSync(inputPath)) throw new Error('File input tidak tersedia')

    const inStat = fs.statSync(inputPath)
    const meta = await probeVideoFile(inputPath)
    log(
      'probe',
      `original: ${meta.width}x${meta.height} @${meta.fps || '?'}fps ${fmtMmss(meta.duration)} (${fmtBytes(inStat.size)})`
    )

    const original_filename = path.basename(inputPath)
    const output_filename = `${original_filename.replace(/\.[^.]+$/, '')}_hd.mp4`
    outPath = path.join(TMP_DIR, output_filename)
    try {
      if (fs.existsSync(outPath)) fs.unlinkSync(outPath)
    } catch {}

    await withRetry('enhance', ENHANCE_ATTEMPTS, async (i) => {
      log('enhance', `percobaan ${i}/${ENHANCE_ATTEMPTS}`)
      return localEnhanceVideo(inputPath, outPath, meta)
    })

    if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 1024) {
      throw new Error('Output video kosong atau tidak valid')
    }
    const outStat = fs.statSync(outPath)
    const outMeta = await probeVideoFile(outPath)
    if (!outMeta.width || !outMeta.height) throw new Error('Output video tidak dapat di-probe')
    if (outMeta.width <= meta.width) throw new Error('Output video gagal di-upscale')

    return {
      status: true,
      feature: /video/i.test(app?.feature || '') ? app.feature : DEFAULT_FEATURE,
      inputPath,
      outPath,
      original_filename,
      output_filename,
      original_size: fmtBytes(inStat.size),
      output_size: fmtBytes(outStat.size),
      original_resolution: `${meta.width}x${meta.height}`,
      output_resolution: `${outMeta.width}x${outMeta.height}`,
      original_duration: fmtMmss(meta.duration),
      output_duration: fmtMmss(outMeta.duration),
      original_fps: meta.fps ?? null,
      output_fps: outMeta.fps ?? null,
      output_format: formatName(outMeta.format, output_filename),
      enhancement_scale: `${Math.round((outMeta.width / meta.width) * 100) / 100}x`,
      processing_time: `${((Date.now() - started) / 1000).toFixed(1)}s`,
      job_id: jobId
    }
  } catch (e) {
    try {
      if (inputPath && fs.existsSync(inputPath)) fs.unlinkSync(inputPath)
      if (outPath && fs.existsSync(outPath)) fs.unlinkSync(outPath)
    } catch {}
    throw e
  }
}

/* ----------------------------------------------------- BochiTeam Handler */

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const quoted = m.quoted || m
  const mime = (quoted.msg || quoted).mimetype || quoted.mediaType || ''
  const hasVideo = /video/i.test(mime)

  const args = (text || '')
    .split('|')
    .map((v) => v.trim())
    .filter(Boolean)

  let videoUrl = ''
  let target = ''
  let emoji = ''
  const plainTexts = []

  for (const v of args) {
    if (/chat\.whatsapp\.com\//i.test(v) || /@g\.us$/.test(v) || /^\d{10,}$/.test(v)) {
      target = v
    } else if (/^https?:\/\//i.test(v) && !videoUrl) {
      videoUrl = v
    } else if (!emoji && emojiRe.test(v)) {
      emoji = v
    } else {
      plainTexts.push(v)
    }
  }

  if (!hasVideo && !videoUrl) {
    return m.reply(
      `Kirim atau reply video dengan caption *${usedPrefix + command}*, atau sertakan link video.\n\n` +
      `Contoh penggunaan:\n` +
      `• *${usedPrefix + command}* (reply video)\n` +
      `• *${usedPrefix + command}* Caption status|😂|NamaStatus\n` +
      `• *${usedPrefix + command}* Caption status|😂|NamaStatus|linkgrup atau groupid\n` +
      `• *${usedPrefix + command}* https://example.com/video.mp4|Caption|✨|NamaStatus`
    )
  }

  let jid = m.chat
  if (target) {
    if (/chat\.whatsapp\.com\//i.test(target)) {
      const code = target.split('chat.whatsapp.com/')[1].split(/[?\s]/)[0]
      try {
        const info = await conn.groupGetInviteInfo(code)
        jid = info.id
      } catch {
        return m.reply('❌ Link grup tidak valid atau bot belum bergabung ke grup tersebut.')
      }
    } else {
      jid = /^\d+$/.test(target) ? `${target}@g.us` : target
    }
  }

  if (!jid.endsWith('@g.us')) {
    return m.reply('❌ Perintah ini hanya bisa digunakan di dalam grup atau dengan menyertakan link/ID grup tujuan.')
  }

  const quotedCaption = quoted.caption || ''
  let teks = ''
  let nama = ''

  if (plainTexts.length >= 2) {
    teks = plainTexts[0]
    nama = plainTexts[1]
  } else if (plainTexts.length === 1) {
    if (quotedCaption) {
      nama = plainTexts[0]
    } else {
      teks = plainTexts[0]
    }
  }

  const caption = teks || quotedCaption || ''
  const finalEmoji = emoji || DEFAULT_STATUS_EMOJI
  const finalNama = nama || DEFAULT_STATUS_NAME

  let res = null
  try {
    if (m.react) await m.react('⏳').catch(() => {})
    await m.reply('⏳ Sedang meningkatkan kualitas video ke HD (2x upscale) dan mengunggah ke Status Grup...')

    let source
    if (hasVideo) {
      source = await quoted.download()
      if (!source || !Buffer.isBuffer(source)) {
        throw new Error('Gagal mengunduh media video dari pesan.')
      }
    } else {
      source = videoUrl
    }

    res = await processEnhance(source)

    const contextInfo = statusContext(finalNama, finalEmoji)
    const id = crypto.randomBytes(16).toString('hex').toUpperCase()
    const opts = {
      messageId: id,
      additionalNodes: [{ tag: 'meta', attrs: { is_group_status: 'true' } }]
    }
    const messageContextInfo = { messageSecret: crypto.randomBytes(32) }

    const content = await buildMedia(conn, {
      video: { url: res.outPath },
      caption
    })
    const media = content.videoMessage
    media.contextInfo = { ...(media.contextInfo || {}), ...contextInfo }

    await conn.relayMessage(jid, { videoMessage: media, messageContextInfo }, opts)

    if (m.react) await m.react('✅').catch(() => {})
    return m.reply(
      [
        `*✅ Sukses Upload Status Grup HD!*`,
        ``,
        `• *GroupID:* ${jid}`,
        `• *Resolusi:* ${res.original_resolution} ➔ ${res.output_resolution} (${res.enhancement_scale})`,
        `• *Ukuran:* ${res.original_size} ➔ ${res.output_size}`,
        `• *Durasi:* ${res.output_duration}`,
        `• *Waktu Proses:* ${res.processing_time}`
      ].join('\n')
    )
  } catch (e) {
    log('handler', e?.stack || e?.message || String(e))
    if (m.react) await m.react('❌').catch(() => {})
    return m.reply(`❌ Gagal upload status HD:\n${e?.message || e}`)
  } finally {
    try {
      if (res?.inputPath && fs.existsSync(res.inputPath)) fs.unlinkSync(res.inputPath)
      if (res?.outPath && fs.existsSync(res.outPath)) fs.unlinkSync(res.outPath)
    } catch {}
  }
}

handler.help = ['swgchd', 'uphd']
handler.tags = ['status', 'tools']
handler.command = /^(swgchd|uphd)$/i
handler.owner = false
handler.limit = true

module.exports = handler
