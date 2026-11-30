// [Stage 16 Batch B 2026-11-29] lib/sticker-pack.cjs — Lib bersama kirim
// WhatsApp Sticker Pack (stickerPackMessage): upload terenkripsi ke server WA
// (media_conn + hkdf, pola yang sama dipakai xorizn-bot img2sp.js /
// stickpack.js / RYO telegram.js — ISC/GPL-3.0, ditulis ulang ke kontrak target).
// `raw` = socket Baileys mentah (conn.sock), BUKAN LegacyClient: butuh
// raw.query / raw.generateMessageTag / raw.relayMessage.
// Item pack: { buffer, ext, mimetype, isAnimated, isLottie }.
'use strict'

const crypto = require('crypto')
const https = require('https')
const JSZip = require('jszip')

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest()
}

function toB64Url(buffer) {
  return Buffer.from(buffer).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function isWebP(buffer) {
  return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP'
}

function isAnimatedWebP(buffer) {
  if (!isWebP(buffer)) return false
  let offset = 12
  while (offset < buffer.length - 8) {
    const chunk = buffer.toString('ascii', offset, offset + 4)
    const size = buffer.readUInt32LE(offset + 4)
    if (chunk === 'VP8X' && (buffer[offset + 8] & 0x02)) return true
    if (chunk === 'ANIM' || chunk === 'ANMF') return true
    offset += 8 + size + (size % 2)
  }
  return false
}

function requireSharp() {
  try {
    return require('sharp')
  } catch {
    throw new Error('Install sharp dulu:\nnpm i sharp')
  }
}

// Item pack membawa buffer sebagai string base64 (format simpan xorizn /
// stickpack, karena lowdb JSON) ATAU Buffer (aliran in-memory img2sp).
// Normalisasi di sini supaya semua pemanggil cukup mengirim salah satunya.
function toBuffer(value) {
  if (Buffer.isBuffer(value)) return value
  if (typeof value === 'string') return Buffer.from(value, 'base64')
  if (value && value.type === 'Buffer' && Array.isArray(value.data)) return Buffer.from(value.data)
  throw new Error('Format buffer tidak dikenali')
}

async function makeTrayWebp(buffer) {
  const sharp = requireSharp()
  return await sharp(toBuffer(buffer), { animated: false }).resize(252, 252, { fit: 'cover' }).webp().toBuffer()
}

async function makeBlankTrayWebp() {
  const sharp = requireSharp()
  return await sharp({ create: { width: 252, height: 252, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).webp().toBuffer()
}

async function makeThumbnailJpeg(buffer) {
  const sharp = requireSharp()
  return await sharp(toBuffer(buffer)).resize(252, 252, { fit: 'cover' }).jpeg().toBuffer()
}

async function uploadToServer(raw, buffer, { hkdf, mediaPath, mediaKey = crypto.randomBytes(32) }) {
  buffer = toBuffer(buffer)
  const expanded = Buffer.from(crypto.hkdfSync('sha256', mediaKey, Buffer.alloc(32), Buffer.from(hkdf), 112))
  const iv = expanded.subarray(0, 16)
  const cipherKey = expanded.subarray(16, 48)
  const macKey = expanded.subarray(48, 80)
  const cipher = crypto.createCipheriv('aes-256-cbc', cipherKey, iv)
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()])
  const mac = crypto.createHmac('sha256', macKey).update(iv).update(encrypted).digest().subarray(0, 10)
  const encBuffer = Buffer.concat([encrypted, mac])
  const fileSha256 = sha256(buffer)
  const fileEncSha256 = sha256(encBuffer)
  const iq = await raw.query({
    tag: 'iq',
    attrs: { id: raw.generateMessageTag?.() ?? Date.now().toString(), to: 's.whatsapp.net', type: 'set', xmlns: 'w:m' },
    content: [{ tag: 'media_conn', attrs: {} }],
  })
  const mediaConn = iq.content?.find(v => v.tag === 'media_conn')
  if (!mediaConn) throw new Error('media_conn tidak ditemukan')
  const auth = mediaConn.attrs?.auth
  if (!auth) throw new Error('auth media_conn tidak ditemukan')
  const hosts = (mediaConn.content || []).filter(v => v.tag === 'host').map(v => v.attrs?.hostname).filter(Boolean)
  if (!hosts.length) throw new Error('host upload tidak ditemukan')
  const token = encodeURIComponent(fileEncSha256.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, ''))
  let lastError
  for (const host of hosts) {
    try {
      const json = await new Promise((resolve, reject) => {
        const url = new URL(`https://${host}${mediaPath}/${token}?auth=${encodeURIComponent(auth)}&token=<redacted>`)
        const req = https.request({
          hostname: url.hostname, port: 443, path: url.pathname + url.search, method: 'POST',
          headers: { Origin: 'https://web.whatsapp.com', Referer: 'https://web.whatsapp.com/', 'Content-Type': 'application/octet-stream', 'Content-Length': encBuffer.length },
        }, (res) => {
          let body = ''
          res.on('data', c => body += c)
          res.on('end', () => {
            if (res.statusCode < 200 || res.statusCode >= 300) return reject(new Error(`Upload gagal ${res.statusCode}: ${body}`))
            try { resolve(JSON.parse(body)) } catch { reject(new Error(`Response bukan JSON: ${body}`)) }
          })
        })
        req.on('error', reject)
        req.write(encBuffer)
        req.end()
      })
      const directPath = json.direct_path ?? json.directPath ?? json.url ?? json.path
      if (!directPath) throw new Error('directPath tidak ditemukan')
      return { mediaKey, fileLength: buffer.length, fileSha256, fileEncSha256, directPath, ...json }
    } catch (e) {
      lastError = e
    }
  }
  throw lastError ?? new Error('Semua host upload gagal')
}

async function sendCustomStickerPack(raw, m, pack, { name, publisher, description } = {}) {
  const zip = new JSZip()
  const stickersMetadata = []
  for (const item of pack) {
    const buf = toBuffer(item.buffer)
    const fileName = `${toB64Url(sha256(buf))}.${item.ext}`
    zip.file(fileName, buf)
    stickersMetadata.push({ fileName, isAnimated: item.isAnimated, emojis: [''], accessibilityLabel: '', isLottie: item.isLottie, mimetype: item.mimetype })
  }
  const trayIconFileName = 'tray_icon.webp'
  const traySource = pack.find(v => !v.isLottie)?.buffer
  const trayBuffer = traySource ? await makeTrayWebp(toBuffer(traySource)) : await makeBlankTrayWebp()
  zip.file(trayIconFileName, trayBuffer)
  const archive = await zip.generateAsync({ type: 'nodebuffer', compression: 'STORE' })
  const packUpload = await uploadToServer(raw, archive, { hkdf: 'WhatsApp Sticker Pack Keys', mediaPath: '/mms/sticker-pack' })
  const thumbnailBuffer = await makeThumbnailJpeg(trayBuffer)
  const thumbUpload = await uploadToServer(raw, thumbnailBuffer, { hkdf: 'WhatsApp Sticker Pack Thumbnail Keys', mediaPath: '/mms/thumbnail-sticker-pack', mediaKey: packUpload.mediaKey })
  await raw.relayMessage(m.chat, {
    messageContextInfo: { messageSecret: crypto.randomBytes(32) },
    stickerPackMessage: {
      stickerPackId: 'Pack_' + crypto.randomBytes(8).toString('hex'),
      name, publisher, packDescription: description || 'WhatsApp bot using Baileys',
      stickers: stickersMetadata,
      fileLength: packUpload.fileLength, fileSha256: packUpload.fileSha256, fileEncSha256: packUpload.fileEncSha256,
      mediaKey: packUpload.mediaKey, directPath: packUpload.directPath,
      mediaKeyTimestamp: Math.floor(Date.now() / 1000), stickerPackSize: packUpload.fileLength, stickerPackOrigin: 2,
      trayIconFileName, thumbnailDirectPath: thumbUpload.directPath,
      thumbnailSha256: thumbUpload.fileSha256, thumbnailEncSha256: thumbUpload.fileEncSha256,
      thumbnailHeight: 252, thumbnailWidth: 252, imageDataHash: thumbUpload.fileSha256.toString('base64'),
    },
  }, { quoted: m })
}

// Video (webm/mp4) -> webp animasi 512x512 via ffmpeg-static (atau ffmpeg sistem).
async function videoToWebp(buffer) {
  const { spawn } = require('child_process')
  const fs = require('fs')
  const os = require('os')
  const path = require('path')
  let ffmpegPath = 'ffmpeg'
  try { ffmpegPath = require('ffmpeg-static') || 'ffmpeg' } catch {}
  const id = crypto.randomBytes(6).toString('hex')
  const inputPath = path.join(os.tmpdir(), `wabot-v2w-${id}.mp4`)
  const outputPath = path.join(os.tmpdir(), `wabot-v2w-${id}.webp`)
  await fs.promises.writeFile(inputPath, buffer)
  try {
    await new Promise((resolve, reject) => {
      const proc = spawn(ffmpegPath, ['-y', '-i', inputPath, '-vcodec', 'libwebp', '-vf', 'fps=15,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,setsar=1', '-loop', '0', '-preset', 'default', '-an', '-vsync', '0', outputPath])
      let stderr = ''
      proc.stderr.on('data', d => stderr += d)
      proc.on('error', reject)
      proc.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}: ${stderr}`)))
    })
    return await fs.promises.readFile(outputPath)
  } finally {
    await fs.promises.unlink(inputPath).catch(() => {})
    await fs.promises.unlink(outputPath).catch(() => {})
  }
}

module.exports = { sha256, toB64Url, isWebP, isAnimatedWebP, makeTrayWebp, makeBlankTrayWebp, makeThumbnailJpeg, uploadToServer, sendCustomStickerPack, videoToWebp }
