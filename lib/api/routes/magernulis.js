const express = require('express')
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas')
const { asyncHandler } = require('../errors')

/** Daftarkan font serif sistem (DejaVu) bila tersedia. */
try {
  if (GlobalFonts && typeof GlobalFonts.registerFromPath === 'function') {
    GlobalFonts.registerFromPath('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', 'DejaVu Serif')
    GlobalFonts.registerFromPath('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf', 'DejaVu Serif')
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
 * Render "magernulis": teks miring di atas kertas bergaris (kertas folio)
 * dengan header Nama/Kelas. Fungsi murni, mudah dites.
 * Catatan: VPS tidak punya font tulisan tangan — dipakai DejaVu Serif miring
 * sebagai pendekatan; hasilnya rapi tapi tidak seperti tulisan tangan asli.
 * @param {{text: String, nama: String, kelas: String}} opts
 * @returns {Buffer} PNG
 */
function renderNulis({ text = '', nama = '', kelas = '' }) {
  const W = 1000
  const H = 1400
  const canvas = createCanvas(W, H)
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#fffef5'
  ctx.fillRect(0, 0, W, H)

  // Garis margin merah
  ctx.strokeStyle = '#e57373'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(90, 0)
  ctx.lineTo(90, H)
  ctx.stroke()

  // Garis biru kertas bergaris
  ctx.strokeStyle = '#90caf9'
  ctx.lineWidth = 1
  for (let y = 180; y < H; y += 64) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }

  ctx.fillStyle = '#1a237e'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `36px ${FONT}`
  ctx.fillText(`Nama  : ${nama || '-'}`, 120, 90)
  ctx.fillText(`Kelas : ${kelas || '-'}`, 120, 140)

  ctx.font = `italic 40px ${FONT}`
  const lines = wrapText(ctx, text, W - 120 - 60)
  lines.forEach((line, i) => {
    ctx.fillText(line, 120, 180 + i * 64)
  })

  return encodePng(canvas)
}

const SUBPATHS = ['/']

/**
 * /magernulis[1-6]?text=&nama=&kelas= — plugin tools/magernulis.js
 * mengirim URL API ini langsung ke sendFile, jadi responsnya harus byte
 * gambar (PNG), bukan JSON. Semua varian 1-6 memakai render yang sama.
 * Path berupa regex karena plugin memanggil '/magernulis3' (tanpa garis
 * miring) — mount string '/magernulis' tidak akan menangkap itu.
 * path: /magernulis[1-6]
 */
module.exports = {
  name: 'magernulis',
  path: /^\/magernulis[1-6]?$/,
  renderNulis,
  wrapText,
  createRouter() {
    const router = express.Router()
    const handler = asyncHandler(async (req, res) => {
      const png = renderNulis({
        text: req.query.text || '',
        nama: req.query.nama || '',
        kelas: req.query.kelas || '',
      })
      res.setHeader('Content-Type', 'image/png')
      res.send(png)
    })
    for (const p of SUBPATHS) router.get(p, handler)
    return router
  },
}
