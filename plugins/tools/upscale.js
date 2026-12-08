// plugins/tools/upscale.js — Upscale gambar 2x/4x via iLoveIMG AI.
// Perintah: .upscale [2|4] — balas/reply gambar, atau .upscale <url gambar> [2|4].
//
// Sumber: iLoveIMG Upscale oleh XvnSynC - t.me/luyatiem
// (https://www.iloveimg.com/, channel Telegram https://t.me/aboutvin7x)
// Adaptasi ke plugin wabot-aq (2026-11-30):
// - Blok Example IIFE di akhir file sumber DIBUANG (jangan jalan saat require).
// - resolveImage() sumber (URL mentah via axios / path file lokal) DIBUANG:
//   gambar diambil dari reply (quoted.download) atau URL user yang
//   divalidasi + diunduh via lib/api/http requestMedia (media-guard C9:
//   blokir IP privat/loopback/metadata — anti-SSRF). URL mentah TIDAK
//   pernah di-fetch pakai axios langsung.
// - Hasil dikirim sebagai GAMBAR via conn.sendFile (bukan cuma URL teks);
//   link hasil (cdn.zass.in) dicantumkan di caption. Kalau upload ke
//   zass gagal, gambar tetap dikirim (link tidak dicantumkan).
// - Tanpa API key; token + CSRF di-scrape dari halaman /upscale-image.
// - Error dibalas dengan pesan Indonesia yang jelas, tanpa stack trace.
// - Token/CSRF tidak pernah di-log.
'use strict'

const crypto = require('crypto')
const path = require('path')
const axios = require('axios')
const cheerio = require('cheerio')
const FormData = require('form-data')
const { requestMedia } = require('../../lib/api/http')

const CONFIG = {
  creator: 'XvnSynC - t.me/luyatiem',
  baseUrl: 'https://www.iloveimg.com',
  cdnUrl: 'https://cdn.zass.in',
  timeout: 30000,
  uploadTimeout: 45000,
  upscaleTimeout: 60000,
  cdnTimeout: 60000,
  maxFileSize: 50 * 1024 * 1024, // 50 MB
  scales: [2, 4],
}

const SERVERS = [
  'api1g', 'api2g', 'api3g', 'api8g', 'api9g', 'api10g',
  'api11g', 'api12g', 'api13g', 'api14g', 'api15g', 'api16g',
  'api17g', 'api18g', 'api19g', 'api20g', 'api21g', 'api22g',
  'api24g', 'api25g',
]

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'

function generateTaskId(length = 180) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = crypto.randomBytes(length)
  return Array.from(bytes, (byte) => chars[byte % chars.length]).join('')
}

function randomFilename(ext = 'jpg') {
  return `${crypto.randomBytes(8).toString('hex')}.${ext}`
}

function normalizeScale(scale = 2) {
  const value = Number(scale)
  if (!CONFIG.scales.includes(value)) {
    throw new Error('Scale hanya tersedia 2x atau 4x')
  }
  return value
}

function getRandomServer() {
  return SERVERS[Math.floor(Math.random() * SERVERS.length)]
}

function mimeToExt(mime) {
  if (/png/.test(mime)) return 'png'
  if (/webp/.test(mime)) return 'webp'
  if (/gif/.test(mime)) return 'gif'
  return 'jpg'
}

/**
 * Parse argumen: `.upscale [url] [2|4]`.
 * @returns {{ url: String|null, scale: Number, error?: String }}
 */
function parseUpscaleArgs(text) {
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean)
  let url = null
  let scale = 2
  let scaleGiven = false
  for (const token of tokens) {
    if (/^https?:\/\//i.test(token)) {
      if (url) return { url: null, scale, error: 'Hanya satu URL yang boleh diberikan.' }
      url = token
    } else if (/^\d+$/.test(token)) {
      if (scaleGiven) return { url, scale, error: 'Skala hanya boleh diberikan sekali (2 atau 4).' }
      scaleGiven = true
      const n = Number(token)
      if (n !== 2 && n !== 4) return { url, scale, error: 'Scale hanya tersedia 2x atau 4x.' }
      scale = n
    } else {
      return { url, scale, error: 'Argumen tidak dikenal: ' + token }
    }
  }
  return { url, scale }
}

function createHeaders(token, csrf) {
  return {
    Authorization: `Bearer ${token}`,
    Origin: 'https://www.iloveimg.com',
    Cookie: `_csrf=${csrf}`,
    'User-Agent': USER_AGENT,
  }
}

async function getToken(http = axios) {
  const response = await http.get(
    `${CONFIG.baseUrl}/upscale-image`,
    {
      headers: { 'User-Agent': USER_AGENT },
      timeout: CONFIG.timeout,
    }
  )

  const $ = cheerio.load(response.data)

  const script = $('script')
    .filter((_, element) => $(element).html()?.includes('iloveimgConfig ='))
    .html()

  if (!script) {
    throw new Error('Konfigurasi iLoveIMG tidak ditemukan')
  }

  const match = script.match(/iloveimgConfig\s*=\s*(\{[\s\S]*?\});/)

  if (!match) {
    throw new Error('Gagal membaca konfigurasi iLoveIMG')
  }

  let config
  try {
    config = JSON.parse(match[1])
  } catch {
    throw new Error('Format konfigurasi iLoveIMG tidak valid')
  }

  const csrf = $('meta[name="csrf-token"]').attr('content')

  if (!config?.token || !csrf) {
    throw new Error('Token atau CSRF tidak ditemukan')
  }

  return {
    token: config.token,
    csrf,
  }
}

async function uploadImage(server, headers, buffer, filename, task, http = axios) {
  const form = new FormData()

  form.append('name', filename)
  form.append('chunk', '0')
  form.append('chunks', '1')
  form.append('task', task)
  form.append('preview', '1')
  form.append('file', buffer, filename)

  const response = await http.post(
    `https://${server}.iloveimg.com/v1/upload`,
    form,
    {
      headers: {
        ...headers,
        ...form.getHeaders(),
      },
      timeout: CONFIG.uploadTimeout,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    }
  )

  if (!response.data?.server_filename) {
    throw new Error('Gagal mengunggah gambar ke iLoveIMG')
  }

  return response.data
}

async function upscaleBuffer(buffer, filename, scale = 2, http = axios) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    throw new Error('Buffer gambar tidak valid')
  }

  scale = normalizeScale(scale)

  const task = generateTaskId()
  const { token, csrf } = await getToken(http)
  const server = getRandomServer()
  const headers = createHeaders(token, csrf)

  const upload = await uploadImage(server, headers, buffer, filename, task, http)

  const form = new FormData()

  form.append('task', task)
  form.append('server_filename', upload.server_filename)
  form.append('scale', String(scale))

  const response = await http.post(
    `https://${server}.iloveimg.com/v1/upscale`,
    form,
    {
      headers: {
        ...headers,
        ...form.getHeaders(),
      },
      responseType: 'arraybuffer',
      timeout: CONFIG.upscaleTimeout,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    }
  )

  const result = Buffer.from(response.data)

  if (!result.length) {
    throw new Error('Hasil upscale kosong')
  }

  return result
}

async function uploadToZass(buffer, filename = 'image.jpg', http = axios) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    throw new Error('Buffer gambar kosong')
  }

  const form = new FormData()

  form.append('file', buffer, {
    filename,
    contentType: 'image/jpeg',
  })

  const response = await http.post(
    `${CONFIG.cdnUrl}/upload`,
    form,
    {
      headers: form.getHeaders(),
      timeout: CONFIG.cdnTimeout,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    }
  )

  if (!response.data?.url) {
    throw new Error('URL hasil upload tidak ditemukan')
  }

  return response.data.url
}

/**
 * Alur lengkap dari buffer: upscale iLoveIMG -> upload hasil ke CDN zass.
 * Upload zass NON-FATAL: kalau gagal, gambar tetap dikembalikan (resultUrl null)
 * supaya user tetap menerima hasil upscale-nya.
 */
async function iloveimgUpscaleBuffer(buffer, filename, scale = 2, http = axios) {
  scale = normalizeScale(scale)
  const resultBuffer = await upscaleBuffer(buffer, filename, scale, http)
  let resultUrl = null
  try {
    resultUrl = await uploadToZass(resultBuffer, randomFilename('jpg'), http)
  } catch (e) {
    console.warn('[upscale] Upload hasil ke CDN gagal (gambar tetap dikirim):', e.message)
  }
  return {
    creator: CONFIG.creator,
    status: true,
    resultBuffer,
    resultUrl,
    filename,
    scale,
  }
}

function usageText(usedPrefix, command) {
  return (
    '*UPSCALE (iLoveIMG AI)*\n\n' +
    'Memperbesar resolusi gambar 2x atau 4x.\n\n' +
    'Cara pakai:\n' +
    '• Balas/reply gambar: `' + usedPrefix + command + '` (2x) atau `' + usedPrefix + command + ' 4`\n' +
    '• Lewat URL: `' + usedPrefix + command + ' <url gambar>` atau `' + usedPrefix + command + ' <url> 4`\n\n' +
    'Contoh:\n' +
    '• `' + usedPrefix + command + ' 4` (reply gambar)\n' +
    '• `' + usedPrefix + command + ' https://example.com/gambar.jpg 4`\n\n' +
    'Maksimal 50 MB. Skala hanya 2x atau 4x.'
  )
}

// Pesan error yang aman ditampilkan ke user (tanpa detail internal/token).
function friendlyError(e) {
  const msg = (e && e.message) || String(e || 'Terjadi kesalahan')
  if (/token|csrf/i.test(msg)) return 'Layanan iLoveIMG sedang tidak bisa diakses. Coba lagi nanti.'
  return msg
}

const handler = async (m, { conn, text, usedPrefix, command }) => {
  const args = parseUpscaleArgs(text)
  if (args.error) return m.reply(usageText(usedPrefix, command) + '\n\n' + args.error)

  const quoted = m.quoted ? m.quoted : m
  const mime = (quoted.msg || quoted).mimetype || quoted.mimetype || ''
  const hasQuotedImage = /image\//.test(mime)

  if (!hasQuotedImage && !args.url) return m.reply(usageText(usedPrefix, command))

  let buffer = null
  let filename = 'image.jpg'

  if (hasQuotedImage) {
    let media = null
    if (typeof quoted.download === 'function') media = await quoted.download().catch(() => null)
    if (!media && typeof m.download === 'function') media = await m.download().catch(() => null)
    if (!media) return m.reply('Gagal mengunduh gambar yang di-reply. Coba kirim ulang gambarnya.')
    if (media.length > CONFIG.maxFileSize) return m.reply('Ukuran gambar melebihi batas 50 MB.')
    buffer = media
    filename = 'image.' + mimeToExt(mime)
  } else {
    // URL user: validasi SSRF + tipe + ukuran via requestMedia (media-guard C9).
    // Jangan pernah fetch URL mentah pakai axios langsung.
    try {
      const res = await requestMedia(args.url, { maxBytes: CONFIG.maxFileSize, allowedTypes: ['image/*'] })
      buffer = await res.buffer()
    } catch (e) {
      return m.reply('Gagal mengunduh gambar dari URL: ' + friendlyError(e))
    }
    if (!buffer || !buffer.length) return m.reply('Gambar dari URL kosong.')
    if (buffer.length > CONFIG.maxFileSize) return m.reply('Ukuran gambar melebihi batas 50 MB.')
    try {
      const u = new URL(args.url)
      const base = path.basename(u.pathname)
      filename = base && path.extname(base) ? base : 'image.jpg'
    } catch {
      filename = 'image.jpg'
    }
  }

  try {
    await m.reply('⏳ Meng-upscale gambar ' + args.scale + 'x via iLoveIMG, mohon tunggu...')
  } catch {}

  let out
  try {
    out = await iloveimgUpscaleBuffer(buffer, filename, args.scale)
  } catch (e) {
    return m.reply('Gagal meng-upscale gambar: ' + friendlyError(e))
  }

  const captionLines = [
    '*UPSCALE ' + out.scale + 'x (iLoveIMG AI)*',
    '----------------------------------------',
    '*Skala:* ' + out.scale + 'x',
    '*Status:* Berhasil',
  ]
  if (out.resultUrl) captionLines.push('*Link hasil:* ' + out.resultUrl)
  else captionLines.push('(Link hasil tidak tersedia — upload CDN gagal, tapi gambar tetap dikirim.)')
  captionLines.push('', '© wabot-aq')
  const caption = captionLines.join('\n')

  try {
    await conn.sendFile(m.chat, out.resultBuffer, 'upscale.jpg', caption, m)
  } catch (_) {
    if (out.resultUrl) return m.reply(caption)
    return m.reply('Gagal mengirim gambar hasil upscale. Coba lagi nanti.')
  }
}

handler.help = ['upscale [2|4]']
handler.tags = ['tools']
handler.command = /^(upscale|upscaleimg|upimg)$/i
handler.limit = true

module.exports = handler
// Export fungsi murni untuk tes.
module.exports.normalizeScale = normalizeScale
module.exports.parseUpscaleArgs = parseUpscaleArgs
module.exports.getToken = getToken
module.exports.uploadImage = uploadImage
module.exports.upscaleBuffer = upscaleBuffer
module.exports.uploadToZass = uploadToZass
module.exports.iloveimgUpscaleBuffer = iloveimgUpscaleBuffer
module.exports.CONFIG = CONFIG
