// lib/hd-upscale.js — Upscale gambar lokal (pengganti lib hd xorizn-bot).
//
// xorizn-bot memakai sharp (lanczos3 + penajaman) untuk hdr()/reminiHDFallback();
// sharp TIDAK terpasang di bot ini, jadi dipakai jimp 1.7.0 (bicubic +
// kernel penajaman). Hasilnya murni interpolasi, bukan AI upscale.
// Dipakai plugins/tools/hd.js. API dipertahankan: hdr(buffer, scale),
// reminiHDFallback(buffer).
'use strict'

const { Jimp } = require('jimp')

const SHARPEN_KERNEL = [
  [0, -1, 0],
  [-1, 5, -1],
  [0, -1, 0]
]

async function hdr(buffer, scale = 2) {
  const s = Math.max(1, Math.min(4, Number(scale) || 2))
  const img = await Jimp.read(Buffer.from(buffer))
  img.resize({ w: img.width * s, h: img.height * s, mode: 'bicubicInterpolation' })
  try {
    img.convolute(SHARPEN_KERNEL)
  } catch {}
  return img.getBuffer('image/png')
}

async function reminiHDFallback(buffer) {
  return hdr(buffer, 2)
}

module.exports = { hdr, reminiHDFallback }
