// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-brat.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-brat.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-brat.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: bratwhite, bratcewek, bratpatrick, bratsquidward —
// stiker gaya "brat": latar warna + teks hitam/putih tebal di tengah.
// Asli: brat-canvas (paket npm, TIDAK terpasang di VPS) dan API deline
// (api.deline.web.id tidak terjangkau dari VPS — curl 000 dua kali).
// Di sini digambar sendiri dengan @napi-rs/canvas (sudah terpasang):
// warna latar per varian dipertahankan dari perilaku referensi
// (putih, pink cerah, pink Patrick, biru Squidward).
const { createCanvas } = require('@napi-rs/canvas')
const sharp = require('sharp')

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

const VARIANTS = {
  bratwhite: { bg: '#ffffff', fg: '#000000', label: 'Brat Putih' },
  bratcewek: { bg: '#ff8fb3', fg: '#ffffff', label: 'Brat Cewek' },
  bratpatrick: { bg: '#ff69b4', fg: '#ffffff', label: 'Brat Patrick' },
  bratsquidward: { bg: '#5d8aa8', fg: '#ffffff', label: 'Brat Squidward' }
}

function wrapText (ctx, text, maxWidth) {
  const words = String(text).split(/\s+/)
  const lines = []
  let cur = ''
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w
    if (ctx.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = w } else cur = t
  }
  if (cur) lines.push(cur)
  return lines
}

async function bratPng (text, bg, fg) {
  const S = 512
  const cv = createCanvas(S, S)
  const ctx = cv.getContext('2d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, S, S)
  ctx.fillStyle = fg
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let size = 72
  const maxW = S - 48
  const setFont = (s) => { ctx.font = `bold ${s}px "DejaVu Sans", sans-serif` }
  setFont(size)
  let lines = wrapText(ctx, text, maxW)
  while ((lines.length * size * 1.15 > S - 60 || lines.some((l) => ctx.measureText(l).width > maxW)) && size > 20) {
    size = Math.floor(size * 0.9)
    setFont(size)
    lines = wrapText(ctx, text, maxW)
  }
  try { ctx.filter = 'blur(1px)' } catch {}
  const lh = size * 1.15
  const startY = S / 2 - ((lines.length - 1) * lh) / 2
  lines.forEach((l, i) => ctx.fillText(l, S / 2, startY + i * lh))
  return Buffer.from(await cv.encode('png'))
}

const config = {
  name: 'bratwhite',
  alias: ['bratcewek', 'bratpatrick', 'bratsquidward', 'brtw', 'brk', 'brtp', 'brts'],
  category: 'sticker',
  description: 'Stiker brat (putih, cewek, Patrick, Squidward)',
  usage: '.bratwhite <teks>'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'brk': 'bratcewek', 'brtp': 'bratpatrick', 'brts': 'bratsquidward', 'brtw': 'bratwhite' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { text, command, usedPrefix } = ctx
  const cmd = String(command || '').toLowerCase()
  const v = VARIANTS[cmd] || VARIANTS.bratwhite
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  const q = queryOf(m, text)
  if (!q) return m.reply(`💡 Tulis teks brat-nya.\nContoh: ${prefix}${cmd} halo dunia`)
  if (!sock) return m.reply('❌ Tidak bisa kirim stiker (sock tidak tersedia).')
  try {
    const png = await bratPng(q.slice(0, 120), v.bg, v.fg)
    const webp = await sharp(png).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90 }).toBuffer()
    await sock.sendMessage(chatOf(m), { sticker: webp }, { quoted: m })
  } catch (e) {
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['bratwhite', 'bratcewek', 'bratpatrick', 'bratsquidward', 'brk', 'brtp', 'brts', 'brtw']
handler.help = ['bratwhite <teks>', 'bratcewek <teks>', 'bratpatrick <teks>', 'bratsquidward <teks>']
handler.tags = ['sticker']

module.exports = handler