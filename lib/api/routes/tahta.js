const express = require('express')
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas')
const { asyncHandler, requireParam } = require('../errors')

/** Daftarkan font serif sistem (DejaVu) bila tersedia. */
try {
  if (GlobalFonts && typeof GlobalFonts.registerFromPath === 'function') {
    GlobalFonts.registerFromPath('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 'DejaVu Serif')
    GlobalFonts.registerFromPath('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', 'DejaVu Serif')
  }
} catch {
  // Font sistem tidak ada — canvas memakai font bawaan.
}

const FONT = '"DejaVu Serif", serif'

/** Bungkus teks ke beberapa baris sesuai lebar maksimum. */
function wrapText(ctx, text, maxWidth) {
  const lines = []
  for (const para of String(text || '').split('\n')) {
    const words = para.split(/\s+/).filter(Boolean)
    let current = ''
    for (const word of words) {
      const test = current ? `${current} ${word}` : word
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current)
        current = word
      } else {
        current = test
      }
    }
    if (current) lines.push(current)
  }
  return lines.length ? lines : ['']
}

function encodePng(canvas) {
  if (typeof canvas.encodeSync === 'function') return canvas.encodeSync('png')
  return canvas.encode('png')
}

/**
 * Render "Harta Tahta": teks emas di atas latar gelap merah/hitam
 * (tema bot) dengan bingkai emas. Fungsi murni, mudah dites.
 * @param {String} text
 * @returns {Buffer} PNG
 */
function renderTahta(text) {
  const W = 900
  const H = 480
  const canvas = createCanvas(W, H)
  const ctx = canvas.getContext('2d')

  const grad = ctx.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, '#2b0606')
  grad.addColorStop(0.5, '#120202')
  grad.addColorStop(1, '#000000')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = '#d4af37'
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, W - 28, H - 28)
  ctx.lineWidth = 2
  ctx.strokeRect(28, 28, W - 56, H - 56)

  ctx.fillStyle = '#f5d76e'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold 64px ${FONT}`
  const lines = wrapText(ctx, text, W - 140)
  const lineHeight = 78
  const startY = H / 2 - ((lines.length - 1) * lineHeight) / 2
  lines.forEach((line, i) => ctx.fillText(line, W / 2, startY + i * lineHeight))

  return encodePng(canvas)
}

/**
 * /tahta?text=... — plugin tools/tahta2.js mengirim URL API ini langsung
 * ke sendFile, jadi responsnya harus byte gambar (PNG), bukan JSON.
 * path: /tahta
 */
module.exports = {
  name: 'tahta',
  path: '/tahta',
  renderTahta,
  wrapText,
  createRouter() {
    const router = express.Router()
    router.get('/', asyncHandler(async (req, res) => {
      const text = requireParam(req.query.text, 'text')
      const png = renderTahta(text)
      res.setHeader('Content-Type', 'image/png')
      res.send(png)
    }))
    return router
  },
}
