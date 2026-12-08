/**
 * Helper bersama Stage 16 Batch A (sticker/maker) — Wave 4.
 *
 * Menjembatani kontrak plugin asing (xorizn/richbot/RYO: m.args, m.react,
 * sock.sendMedia/sendImageAsSticker/sendStickerPack, config repo asal,
 * hsAsset/getAssetBuffer) ke kontrak target wabot-aq v2.7.0 (Baileys 7 +
 * LegacyClient, lihat lib/wa/legacy.js + lib/wa/normalize.js):
 * - target `m` TIDAK punya m.react / m.args / m.isImage / m.isVideo /
 *   m.prefix / m.command — yang ada: m.reply, m.download, m.quoted
 *   ({mtype, msg, mimetype, download}), m.mtype, m.msg, m.isMedia,
 *   m.pushName, m.sender, m.chat, m.key, m.text (teks penuh).
 * - konteks handler target: { conn (LegacyClient), text (argumen saja),
 *   args, usedPrefix, command, ... }. Plugin asing ESM dilewatkan bridge
 *   lib/plugin-compat.js yang menyediakan m.text/m.args/m.prefix dari ctx
 *   dan sock = LegacyClient.
 * - LegacyClient TIDAK punya sendMedia / sendImageAsSticker /
 *   sendVideoAsSticker / sendStickerPack / profilePictureUrl — yang ada:
 *   sendMessage, sendFile, getProfilePicture, downloadMedia, sock mentah
 *   di .sock (untuk react + relay mentah).
 */
'use strict'
const fs = require('fs')
const path = require('path')
const os = require('os')
const axios = require('axios')
const sharp = require('sharp')
const stickerLib = require('./sticker.js')
const exifLib = require('./sticker-exif.js')

// Raw socket Baileys (untuk react); LegacyClient menyimpan socket di .sock.
function rawSock(client) {
  return (client && client.sock) || client
}

/**
 * Kirim reaksi emoji ke pesan m. Diam bila gagal (react tidak kritis).
 * LegacyClient.sendMessage tidak bisa membawa {react} (buildContent akan
 * mengubahnya jadi teks kosong), jadi pakai socket mentah.
 */
async function react(client, m, emoji) {
  try {
    if (!m || !m.key || !emoji) return
    await rawSock(client).sendMessage(m.chat, { react: { text: emoji, key: m.key } })
  } catch {}
}

/** true bila pesan (m / m.quoted) adalah gambar. */
function isImage(x) {
  if (!x) return false
  if (x.mtype === 'imageMessage') return true
  const mt = x.mimetype || (x.msg && x.msg.mimetype) || ''
  return /image/.test(mt)
}

/** true bila pesan (m / m.quoted) adalah video. */
function isVideo(x) {
  if (!x) return false
  if (x.mtype === 'videoMessage') return true
  const mt = x.mimetype || (x.msg && x.msg.mimetype) || ''
  return /video/.test(mt)
}

/** URL foto profil; LegacyClient.getProfilePicture, fallback socket mentah. */
async function getProfilePictureUrl(client, jid) {
  try {
    if (client && typeof client.getProfilePicture === 'function') {
      return await client.getProfilePicture(jid)
    }
  } catch {}
  try {
    const raw = rawSock(client)
    if (raw && typeof raw.profilePictureUrl === 'function') {
      return await raw.profilePictureUrl(jid, 'image')
    }
  } catch {}
  return null
}

let _defaultAvatar = null
/** Avatar fallback 256x256 (lingkaran abu + '?') bila PP tidak bisa diambil. */
function defaultAvatarBuffer() {
  if (_defaultAvatar) return _defaultAvatar
  const { createCanvas } = require('@napi-rs/canvas')
  const c = createCanvas(256, 256)
  const x = c.getContext('2d')
  x.fillStyle = '#2b2b2b'
  x.fillRect(0, 0, 256, 256)
  x.fillStyle = '#3a3a3a'
  x.beginPath()
  x.arc(128, 128, 110, 0, Math.PI * 2)
  x.fill()
  x.fillStyle = '#888888'
  x.font = 'bold 130px sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText('?', 128, 138)
  _defaultAvatar = c.toBuffer('image/png')
  return _defaultAvatar
}

/**
 * Cache aset unduhan (pengganti hsAsset.file / getAssetBuffer repo asal).
 * Simpan di <repo>/assets/cache/<key yang disanitasi> supaya konsisten
 * dengan plugin lain yang menulis assets/ di bawah process.cwd().
 * @returns {String} path lokal file (sudah ada atau baru diunduh)
 */
async function assetFile(key, url) {
  const safe = String(key || 'asset').replace(/[^A-Za-z0-9._-]/g, '_')
  const dir = path.join(process.cwd(), 'assets', 'cache')
  fs.mkdirSync(dir, { recursive: true })
  const dest = path.join(dir, safe)
  if (fs.existsSync(dest) && fs.statSync(dest).size > 0) return dest
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': 'Mozilla/5.0' } })
  fs.writeFileSync(dest, Buffer.from(res.data))
  return dest
}

/** Unduh URL apa adanya menjadi Buffer. */
async function downloadBuffer(url) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 20000,
    headers: { 'User-Agent': 'Mozilla/5.0' },
  })
  return Buffer.from(res.data)
}

/** Ubah gambar apa pun jadi stiker webp 512x512 (latar transparan). */
async function toWebpSticker(buffer) {
  return sharp(buffer)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 80 })
    .toBuffer()
}

/**
 * Kirim banyak stiker satu per satu (pengganti sock.sendStickerPack yang
 * tidak ada di LegacyClient). Tiap stiker diberi exif packname/author.
 * @returns {Number} jumlah stiker yang berhasil terkirim
 */
async function sendPackAsStickers(client, chat, buffers, m, { packname = '', author = '' } = {}) {
  let sent = 0
  for (const buf of buffers) {
    try {
      let out = buf
      try { out = await exifLib.addExif(buf, packname, author) } catch {}
      await client.sendMessage(chat, { sticker: out }, { quoted: m })
      sent++
      await new Promise(r => setTimeout(r, 500))
    } catch { /* lanjut ke stiker berikut */ }
  }
  return sent
}

/**
 * Kirim satu gambar/video sebagai stiker (pengganti sock.sendImageAsSticker
 * / sendVideoAsSticker). Konversi lewat lib/sticker.js target (ffmpeg /
 * ImageMagick) + exif packname/author. Panggil sebagai method modul
 * (sticker() memakai this.support) — di sini sudah begitu.
 */
async function sendImageAsSticker(client, chat, buffer, m, { packname = '', author = '' } = {}) {
  const webp = await stickerLib.sticker(buffer, null, packname || global.packname || '', author || global.author || '')
  await client.sendMessage(chat, { sticker: webp }, { quoted: m })
}

/** Escape teks pengguna untuk disisipkan aman ke SVG (dipakai kolasenama). */
function escapeXml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

module.exports = {
  rawSock,
  react,
  isImage,
  isVideo,
  getProfilePictureUrl,
  defaultAvatarBuffer,
  assetFile,
  downloadBuffer,
  toWebpSticker,
  sendPackAsStickers,
  sendImageAsSticker,
  escapeXml,
}
