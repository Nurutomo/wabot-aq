// [Stage 16 Batch B 2026-11-29] plugins/sticker/meledak.js — Port xorizn-bot src/plugins/maker/meledak.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient):
// - kontrak engine '{name,command,run}' + akses pesan mentah Baileys -> handler CJS target;
//   deteksi media + unduh via smsg (m.quoted/m.download), bukan downloadMediaMessage.
// - paket baileys fork tidak lagi dipakai (unduh via smsg);
//   pino tidak dipakai lagi.
// - loadImage(URL) -> fetch dulu jadi Buffer (lebih andal); kirim + react via raw sock.
// - removeBg via api2.pixelcut.app (live saat audit); gagal -> pakai gambar asli.
'use strict'

const { createCanvas, loadImage } = require('@napi-rs/canvas')

const rawSock = (conn) => (conn && conn.sock) || conn
async function react(conn, m, emoji) {
  try { await rawSock(conn).sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

const BACKGROUND_URL = 'https://raw.githubusercontent.com/himanackerman/Image/refs/heads/main/anu/10a1fe0d21270e01da6efa113c26203b.jpg'

async function removeBgNet(buffer) {
  const blob = new Blob([buffer], { type: 'image/png' })
  const form = new FormData()
  form.append('image', blob, 'image.png')
  form.append('format', 'png')
  form.append('model', 'v1')

  const res = await fetch('https://api2.pixelcut.app/image/matte/v1', {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      'x-client-version': 'web:pixa.com:4a5b0af2'
    },
    body: form
  })

  if (!res.ok) throw new Error(`Status ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}


async function fetchBuffer(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } })
  if (!res.ok) throw new Error(`Gagal fetch ${url}: ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

const handler = async (m, { conn, text, usedPrefix }) => {
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || ''
  const isMedia = /image|sticker/.test(mime)
  if (!isMedia) {
    return m.reply(`❌ *Cara Penggunaan:*\nKirim atau reply gambar/stiker dengan *${usedPrefix}meledak*`)
  }

  const raw = rawSock(conn)
  try { await raw.sendMessage(m.chat, { react: { text: '🕒', key: m.key } }) } catch {}

  let mediaBuffer
  try {
    mediaBuffer = typeof q.download === 'function' ? await q.download() : null
  } catch {}
  if (!mediaBuffer) return m.reply('Gagal mengunduh gambar/stiker.')

  let transparentBuffer
  try {
    transparentBuffer = await removeBgNet(mediaBuffer)
  } catch (err) {
    console.log('[MELEDAK] removeBg gagal, pakai original', err.message)
    transparentBuffer = mediaBuffer
  }

  let targetImg = await loadImage(transparentBuffer)
  let bgImg
  try {
    bgImg = await loadImage(await fetchBuffer(BACKGROUND_URL))
  } catch (e) {
    return m.reply('Gagal memuat mentahan background.')
  }

  const canvasWidth = bgImg.width
  const canvasHeight = bgImg.height
  const canvas = createCanvas(canvasWidth, canvasHeight)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(bgImg, 0, 0, canvasWidth, canvasHeight)

  let scale
  const isPortrait = targetImg.height > targetImg.width
  if (isPortrait) {
    scale = canvasHeight / targetImg.height
  } else {
    scale = (canvasWidth * 0.75) / targetImg.width
  }
  let fgWidth = targetImg.width * scale
  let fgHeight = targetImg.height * scale
  if (fgWidth > canvasWidth * 0.85) {
    scale = (canvasWidth * 0.85) / targetImg.width
    fgWidth = targetImg.width * scale
    fgHeight = targetImg.height * scale
  }
  const fgX = canvasWidth - fgWidth
  const fgY = canvasHeight - fgHeight
  ctx.drawImage(targetImg, fgX, fgY, fgWidth, fgHeight)

  const buffer = canvas.toBuffer('image/png')
  await raw.sendMessage(m.chat, { image: buffer }, { quoted: m })
  try { await raw.sendMessage(m.chat, { react: { text: '💥', key: m.key } }) } catch {}
}

handler.help = ['meledak (reply/kirim gambar)']
handler.tags = ['maker']
handler.command = ['meledak', 'mel']
handler.limit = true

module.exports = handler
