// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-photoA.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-photoA.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-photoA.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (semua via sharp, terinstal di bot): photoascii —
// gambar jadi ASCII art; photocaption — tambah teks caption; photocollage —
// kolase dari gambar; photofilter — efek filter; photometadata — baca metadata
// foto; photostamp — stempel tanggal/teks; phototools — kompres/convert/
// resize/crop/border/mirror/rotate/grayscale/invert/tint/extend;
// photowatermark — watermark teks. Semua logika sharp ditulis dari nol.
// CATATAN kolase: WA hanya bisa me-reply 1 gambar, jadi kolase dibuat dari
// kuadran gambar yang di-reply (layout grid/vertikal/horizontal).
const sharp = require('sharp')

const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
function getSock(m, ctx) { return ctx?.sock || ctx?.conn?.sock || (ctx?.conn && typeof ctx.conn.sendMessage === 'function' ? ctx.conn : null) }
async function getMedia(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') { try { const b = await q.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  if (typeof m.download === 'function') { try { const b = await m.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  return null
}
function svgText(text, width, height, opts = {}) {
  const size = opts.size || 28
  const fill = opts.fill || '#ffffff'
  const anchor = opts.anchor || 'middle'
  const x = opts.x ?? width / 2
  const y = opts.y ?? height / 2
  const stroke = opts.stroke ? ` stroke="${opts.stroke}" stroke-width="4" paint-order="stroke"` : ''
  const safe = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return Buffer.from(`<svg width="${width}" height="${height}"><text x="${x}" y="${y}" font-family="sans-serif" font-size="${size}" font-weight="bold" fill="${fill}" text-anchor="${anchor}"${stroke}>${safe}</text></svg>`)
}
const POSITIONS = ['topleft', 'top', 'topright', 'left', 'center', 'right', 'bottomleft', 'bottom', 'bottomright']
function posXY(pos, W, H, margin = 16) {
  const y = pos.startsWith('top') ? margin + 20 : pos.startsWith('bottom') ? H - margin : H / 2
  const x = pos.endsWith('left') ? margin : pos.endsWith('right') ? W - margin : W / 2
  const anchor = pos.endsWith('left') ? 'start' : pos.endsWith('right') ? 'end' : 'middle'
  return { x, y, anchor }
}

const config = {
  name: 'photoascii',
  alias: ['photoascii', 'photocaption', 'photocollage', 'photofilter', 'photometadata', 'photostamp', 'phototools', 'photowatermark', 'pht', 'phtc', 'phe', 'phtf', 'phtm', 'phts', 'phtt', 'phtw'],
  category: 'tools',
  description: 'Edit foto lokal: ASCII, caption, kolase, filter, metadata, stamp, tools, watermark',
  usage: '.photoascii [lebar] (reply gambar) | .photocaption <posisi>|<teks> | .photocollage <layout> | .photofilter <efek> | .photometadata | .photostamp [posisi|<teks>] | .phototools <cmd> | .photowatermark <posisi>|<teks>'
}
const FILTERS = {
  grayscale: { label: 'Grayscale (hitam putih)' }, sepia: { label: 'Sepia' }, invert: { label: 'Invert (negatif)' },
  blur: { label: 'Blur' }, sharpen: { label: 'Sharpen' }, vintage: { label: 'Vintage' },
  warm: { label: 'Warm (hangat)' }, cool: { label: 'Cool (dingin)' }, bw: { label: 'Black & White kontras' }
}
const PHOTOTOOLS = {
  compress: { desc: 'Kompres ukuran file gambar', usage: '.phototools compress [quality 1-100]', extra: 'Default quality: 60' },
  convert: { desc: 'Konversi format (jpg, png, webp, avif)', usage: '.phototools convert <format>', extra: 'Format: jpg, png, webp, avif' },
  resize: { desc: 'Resize dimensi gambar', usage: '.phototools resize <width> [height]', extra: 'Contoh: resize 512 | resize 800 600' },
  crop: { desc: 'Crop gambar (aspect ratio)', usage: '.phototools crop <ratio>', extra: 'Ratio: 1:1, 4:3, 3:4, 16:9, 9:16' },
  border: { desc: 'Tambah border berwarna', usage: '.phototools border <warna> [tebal]', extra: 'Contoh: border red 20 | border #0000ff 10' },
  mirror: { desc: 'Mirror/flip gambar', usage: '.phototools mirror <arah>', extra: 'Arah: horizontal, vertical, both' },
  rotate: { desc: 'Rotasi gambar', usage: '.phototools rotate <derajat>', extra: 'Derajat: 90, 180, 270' },
  grayscale: { desc: 'Convert ke hitam putih', usage: '.phototools grayscale', extra: '' },
  invert: { desc: 'Invert/negatif warna', usage: '.phototools invert', extra: '' },
  tint: { desc: 'Tint warna', usage: '.phototools tint <warna>', extra: 'Contoh: tint red | tint #ff0000' },
  extend: { desc: 'Extend aspect ratio', usage: '.phototools extend <ratio> [mode]', extra: 'Ratio: 16:9, 4:3, 3:2 | Mode: blur (default), solid <warna>' }
}
const ASCII_CHARS = ' .:-=+*#%@'
async function toAscii(buf, width = 60) {
  const { data, info } = await sharp(buf).resize(width).grayscale().raw().toBuffer({ resolveWithObject: true })
  const h = info.height
  let out = ''
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < width; x++) {
      const v = data[y * width + x]
      out += ASCII_CHARS[Math.min(ASCII_CHARS.length - 1, Math.floor((v / 256) * ASCII_CHARS.length))]
    }
    out += '\n'
  }
  return out
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'phe': 'photocollage', 'pht': 'photoascii', 'phtc': 'photocaption', 'phtf': 'photofilter', 'phtm': 'photometadata', 'phts': 'photostamp', 'phtt': 'phototools', 'phtw': 'photowatermark' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')
  const sock = getSock(m, ctx)
  const needSock = async () => { if (!sock) throw new Error('sock tidak tersedia') }
  const sendImg = async (buf, caption) => { await needSock(); await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m }) }

  if (cmd === 'photoascii') {
    const width = Math.min(100, Math.max(20, parseInt(text, 10) || 60))
    const buf = await getMedia(m)
    if (!buf) return m.reply('🔤 *Photo ASCII*\n\nReply gambar yang mau diubah jadi ASCII art.\n\n' + p + 'photoascii [lebar 20-100]')
    try {
      const art = await toAscii(buf, width)
      return m.reply('🔤 *Photo ASCII*\n\n```\n' + art.slice(0, 3500) + '\n```')
    } catch { return m.reply('🔤 Gagal convert ASCII.') }
  }

  if (cmd === 'photocaption') {
    if (!text || text.toLowerCase() === 'list') {
      return m.reply('🖼️ *Photo Caption*\n\nPosisi: top, bottom\n\n' + p + 'photocaption <posisi> | <teks> (reply gambar)\nContoh: ' + p + 'photocaption bottom | Liburan di pantai!')
    }
    const [posRaw, ...txtParts] = text.split('|')
    const pos = (posRaw || 'bottom').trim().toLowerCase()
    const cap = txtParts.join('|').trim()
    if (!['top', 'bottom'].includes(pos)) return m.reply('🖼️ Posisi harus top atau bottom.')
    if (!cap) return m.reply('🖼️ Tulis teks captionnya.')
    if (cap.length > 200) return m.reply('🖼️ Text terlalu panjang (max 200 karakter)')
    const buf = await getMedia(m)
    if (!buf) return m.reply('🖼️ Reply gambar dulu.')
    try {
      const img = sharp(buf)
      const meta = await img.metadata()
      const W = meta.width || 512; const H = meta.height || 512
      const barH = 70
      const bar = await sharp({ create: { width: W, height: barH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.85 } } }).png().toBuffer()
      const label = await sharp(svgText(cap.slice(0, 60), W, barH, { size: 30, y: 44 })).png().toBuffer()
      const barWithText = await sharp(bar).composite([{ input: label, top: 0, left: 0 }]).png().toBuffer()
      const out = await sharp(buf).extend({ top: pos === 'top' ? barH : 0, bottom: pos === 'bottom' ? barH : 0, background: { r: 0, g: 0, b: 0, alpha: 1 } }).composite([{ input: barWithText, top: pos === 'top' ? 0 : H, left: 0 }]).jpeg({ quality: 90 }).toBuffer()
      await sendImg(out, '🖼️ Caption ditambahkan (' + pos + ')')
      return null
    } catch { return m.reply('🖼️ Gagal processing caption.') }
  }

  if (cmd === 'photocollage') {
    const layout = (text.split(/\s+/)[0] || 'grid').toLowerCase()
    const layouts = ['grid', 'vertical', 'horizontal']
    if (text.toLowerCase() === 'list') return m.reply('🧩 *Photo Collage*\n\nLayout: ' + layouts.join(', ') + '\n\n' + p + 'photocollage <layout> (reply gambar)')
    if (!layouts.includes(layout)) return m.reply('🧩 Layout tidak dikenal: ' + layout + '\nLayout: ' + layouts.join(', '))
    const buf = await getMedia(m)
    if (!buf) return m.reply('🧩 *Photo Collage*\n\nReply gambar dulu.\n\n' + p + 'photocollage <layout> (reply gambar)')
    try {
      const meta = await sharp(buf).metadata()
      const W = meta.width || 512; const H = meta.height || 512
      const halfW = Math.floor(W / 2); const halfH = Math.floor(H / 2)
      const tiles = [
        await sharp(buf).extract({ left: 0, top: 0, width: halfW, height: halfH }).resize(halfW, halfH).toBuffer(),
        await sharp(buf).extract({ left: halfW, top: 0, width: W - halfW, height: halfH }).resize(halfW, halfH).grayscale().toBuffer(),
        await sharp(buf).extract({ left: 0, top: halfH, width: halfW, height: H - halfH }).resize(halfW, halfH).modulate({ saturation: 1.5 }).toBuffer(),
        await sharp(buf).extract({ left: halfW, top: halfH, width: W - halfW, height: H - halfH }).resize(halfW, halfH).negate().toBuffer()
      ]
      let out
      if (layout === 'grid') {
        out = await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
          .composite([
            { input: tiles[0], top: 0, left: 0 }, { input: tiles[1], top: 0, left: halfW },
            { input: tiles[2], top: halfH, left: 0 }, { input: tiles[3], top: halfH, left: halfW }
          ]).jpeg({ quality: 90 }).toBuffer()
      } else if (layout === 'vertical') {
        const strip = await sharp(buf).resize(W, Math.floor(H / 4)).toBuffer()
        const strip2 = await sharp(buf).resize(W, Math.floor(H / 4)).grayscale().toBuffer()
        const strip3 = await sharp(buf).resize(W, Math.floor(H / 4)).modulate({ saturation: 1.6 }).toBuffer()
        const strip4 = await sharp(buf).resize(W, H - 3 * Math.floor(H / 4)).negate().toBuffer()
        out = await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
          .composite([
            { input: strip, top: 0, left: 0 }, { input: strip2, top: Math.floor(H / 4), left: 0 },
            { input: strip3, top: 2 * Math.floor(H / 4), left: 0 }, { input: strip4, top: 3 * Math.floor(H / 4), left: 0 }
          ]).jpeg({ quality: 90 }).toBuffer()
      } else {
        const col = await sharp(buf).resize(Math.floor(W / 4), H).toBuffer()
        const col2 = await sharp(buf).resize(Math.floor(W / 4), H).grayscale().toBuffer()
        const col3 = await sharp(buf).resize(Math.floor(W / 4), H).modulate({ saturation: 1.6 }).toBuffer()
        const col4 = await sharp(buf).resize(W - 3 * Math.floor(W / 4), H).negate().toBuffer()
        out = await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
          .composite([
            { input: col, top: 0, left: 0 }, { input: col2, top: 0, left: Math.floor(W / 4) },
            { input: col3, top: 0, left: 2 * Math.floor(W / 4) }, { input: col4, top: 0, left: 3 * Math.floor(W / 4) }
          ]).jpeg({ quality: 90 }).toBuffer()
      }
      await sendImg(out, '🧩 Kolase ' + layout + ' (dari kuadran gambar — WA hanya bisa reply 1 gambar)')
      return null
    } catch { return m.reply('🧩 Gagal bikin nih collage.') }
  }

  if (cmd === 'photofilter') {
    if (!text || text.toLowerCase() === 'list') {
      const lines = Object.entries(FILTERS).map(([k, v]) => '• ' + k + ' — ' + v.label)
      return m.reply('🎨 *Photo Filter*\n\n' + lines.join('\n') + '\n\n' + p + 'photofilter <efek> (reply gambar)')
    }
    const fx = text.toLowerCase().split(/\s+/)[0]
    if (!FILTERS[fx]) return m.reply('🎨 Efek tidak dikenal: ' + fx + '\n\nEfek: ' + Object.keys(FILTERS).join(', '))
    const buf = await getMedia(m)
    if (!buf) return m.reply('🎨 Reply gambar dulu.')
    try {
      let img = sharp(buf)
      if (fx === 'grayscale' || fx === 'bw') img = img.grayscale()
      else if (fx === 'sepia') img = img.recomb([[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]])
      else if (fx === 'invert') img = img.negate()
      else if (fx === 'blur') img = img.blur(8)
      else if (fx === 'sharpen') img = img.sharpen()
      else if (fx === 'vintage') img = img.modulate({ brightness: 1.05, saturation: 0.7 }).recomb([[0.9, 0.1, 0], [0.05, 0.9, 0.05], [0, 0.1, 0.85]])
      else if (fx === 'warm') img = img.modulate({ brightness: 1.05, saturation: 1.2, hue: -10 })
      else if (fx === 'cool') img = img.modulate({ brightness: 1.0, saturation: 1.1, hue: 15 })
      const out = await img.jpeg({ quality: 90 }).toBuffer()
      await sendImg(out, '🎨 Filter: ' + FILTERS[fx].label)
      return null
    } catch { return m.reply('🎨 Gagal processing filter. Format gambar tidak didukung.') }
  }

  if (cmd === 'photometadata') {
    const buf = await getMedia(m)
    if (!buf) return m.reply('🔍 *Photo Metadata*\n\nReply gambar dulu.')
    try {
      const meta = await sharp(buf).metadata()
      const lines = [
        'Format: ' + (meta.format || '-'),
        'Dimensi: ' + (meta.width || '-') + ' x ' + (meta.height || '-') + ' px',
        'Ukuran file: ' + (buf.length / 1024).toFixed(1) + ' KB',
        'Channels: ' + (meta.channels || '-'),
        'Color space: ' + (meta.space || '-'),
        'Density: ' + (meta.density || '-') + ' dpi',
        'EXIF: ' + (meta.exif ? 'ada (tersimpan di file)' : 'tidak ada'),
        'ICC: ' + (meta.icc ? 'ada' : 'tidak ada')
      ]
      if (!meta.exif) lines.push('(Biasanya screenshot, download, atau sudah di-compress)')
      return m.reply('🔍 *Photo Metadata*\n\n' + lines.join('\n'))
    } catch { return m.reply('🔍 Gagal membaca metadata foto.') }
  }

  if (cmd === 'photostamp') {
    if (!text || text.toLowerCase() === 'list') {
      return m.reply('🕐 *Photo Stamp*\n\nPosisi: ' + POSITIONS.join(', ') + '\n\n' + p + 'photostamp [posisi] (reply gambar) — stempel tanggal & jam\n' + p + 'photostamp custom <teks> (reply gambar)')
    }
    const buf = await getMedia(m)
    if (!buf) return m.reply('🕐 Reply gambar dulu.')
    let stampText, pos = 'bottomright'
    if (text.toLowerCase().startsWith('custom')) {
      stampText = esc(text.slice(6))
      if (!stampText) return m.reply('🕐 Text custom tidak boleh kosong')
    } else {
      const parts = text.split(/\s+/)
      if (parts[0] && POSITIONS.includes(parts[0].toLowerCase())) pos = parts[0].toLowerCase()
      const now = new Date(Date.now() + 7 * 3600 * 1000)
      stampText = now.toISOString().slice(0, 10) + ' ' + now.toISOString().slice(11, 16) + ' WIB'
    }
    if (stampText.length > 80) return m.reply('🕐 Text terlalu panjang (max 80 karakter)')
    try {
      const meta = await sharp(buf).metadata()
      const W = meta.width || 512; const H = meta.height || 512
      const { x, y, anchor } = posXY(pos, W, H)
      const overlay = svgText(stampText, W, H, { size: Math.max(20, Math.floor(W / 25)), x, y, anchor, stroke: '#000000' })
      const out = await sharp(buf).composite([{ input: overlay, top: 0, left: 0 }]).jpeg({ quality: 90 }).toBuffer()
      await sendImg(out, '🕐 Stamp ditambahkan: ' + stampText)
      return null
    } catch { return m.reply('🕐 Gagal processing stamp.') }
  }

  if (cmd === 'phototools') {
    const [subRaw, ...restArr] = text.split(' ')
    const sub = (subRaw || '').toLowerCase()
    const arg = esc(restArr.join(' '))
    if (!sub || sub === 'list') {
      const lines = Object.entries(PHOTOTOOLS).map(([k, v]) => '• ' + k + ' — ' + v.desc + '\n  ' + v.usage + (v.extra ? ' (' + v.extra + ')' : ''))
      return m.reply('🧰 *Photo Tools*\n\n' + lines.join('\n'))
    }
    if (!PHOTOTOOLS[sub]) return m.reply('🧰 Command tidak dikenal: ' + sub + '\n\nKetik ' + p + 'phototools list')
    const buf = await getMedia(m)
    if (!buf) return m.reply('🧰 Reply gambar dulu.')
    try {
      let img = sharp(buf)
      if (sub === 'compress') {
        const q = Math.min(100, Math.max(1, parseInt(arg, 10) || 60))
        const out = await img.jpeg({ quality: q }).toBuffer()
        await sendImg(out, '🧰 Compress (quality ' + q + '): ' + (buf.length / 1024).toFixed(0) + ' KB → ' + (out.length / 1024).toFixed(0) + ' KB')
        return null
      }
      if (sub === 'convert') {
        const fmt = (arg || 'jpg').toLowerCase()
        if (!['jpg', 'png', 'webp', 'avif'].includes(fmt)) return m.reply('🧰 Format: jpg, png, webp, avif')
        const out = await img.toFormat(fmt).toBuffer()
        await sendImg(out, '🧰 Convert ke ' + fmt.toUpperCase())
        return null
      }
      if (sub === 'resize') {
        const [w, h] = arg.split(/\s+/).map((x) => parseInt(x, 10))
        if (!w) return m.reply('🧰 Contoh: ' + p + 'phototools resize 512 | resize 800 600')
        const out = await img.resize(w, h || null).jpeg({ quality: 90 }).toBuffer()
        await sendImg(out, '🧰 Resize ke ' + w + (h ? 'x' + h : ''))
        return null
      }
      if (sub === 'crop') {
        const ratio = arg || '1:1'
        const [a, b] = ratio.split(':').map(Number)
        if (!a || !b) return m.reply('🧰 Ratio: 1:1, 4:3, 3:4, 16:9, 9:16')
        const meta = await img.metadata()
        const W = meta.width || 512; const H = meta.height || 512
        const target = a / b
        let cw = W; let ch = Math.round(W / target)
        if (ch > H) { ch = H; cw = Math.round(H * target) }
        const out = await img.extract({ left: Math.floor((W - cw) / 2), top: Math.floor((H - ch) / 2), width: cw, height: ch }).jpeg({ quality: 90 }).toBuffer()
        await sendImg(out, '🧰 Crop ' + ratio)
        return null
      }
      if (sub === 'border') {
        const [color, thick] = arg.split(/\s+/)
        const t = Math.min(100, Math.max(1, parseInt(thick, 10) || 10))
        const out = await img.extend({ top: t, bottom: t, left: t, right: t, background: color || 'white' }).jpeg({ quality: 90 }).toBuffer()
        await sendImg(out, '🧰 Border ' + (color || 'white') + ' ' + t + 'px')
        return null
      }
      if (sub === 'mirror') {
        const dir = (arg || 'horizontal').toLowerCase()
        if (dir === 'horizontal') img = img.flop()
        else if (dir === 'vertical') img = img.flip()
        else if (dir === 'both') img = img.flop().flip()
        else return m.reply('🧰 Arah: horizontal, vertical, both')
        const out = await img.jpeg({ quality: 90 }).toBuffer()
        await sendImg(out, '🧰 Mirror ' + dir)
        return null
      }
      if (sub === 'rotate') {
        const deg = parseInt(arg, 10)
        if (![90, 180, 270].includes(deg)) return m.reply('🧰 Derajat: 90, 180, 270')
        const out = await img.rotate(deg).jpeg({ quality: 90 }).toBuffer()
        await sendImg(out, '🧰 Rotate ' + deg + '°')
        return null
      }
      if (sub === 'grayscale') { const out = await img.grayscale().jpeg({ quality: 90 }).toBuffer(); await sendImg(out, '🧰 Grayscale'); return null }
      if (sub === 'invert') { const out = await img.negate().jpeg({ quality: 90 }).toBuffer(); await sendImg(out, '🧰 Invert'); return null }
      if (sub === 'tint') {
        const color = arg || 'red'
        const out = await img.tint(color).jpeg({ quality: 90 }).toBuffer()
        await sendImg(out, '🧰 Tint ' + color)
        return null
      }
      if (sub === 'extend') {
        const [ratio, mode, modeArg] = arg.split(/\s+/)
        const [a, b] = (ratio || '16:9').split(':').map(Number)
        if (!a || !b) return m.reply('🧰 Ratio: 16:9, 4:3, 3:2')
        const meta = await img.metadata()
        const W = meta.width || 512; const H = meta.height || 512
        const target = a / b
        let nW = W; let nH = Math.round(W / target)
        if (nH < H) { nH = H; nW = Math.round(H * target) }
        const padT = Math.floor((nH - H) / 2); const padL = Math.floor((nW - W) / 2)
        let out
        if (mode === 'solid') {
          out = await img.extend({ top: padT, bottom: nH - H - padT, left: padL, right: nW - W - padL, background: modeArg || 'white' }).jpeg({ quality: 90 }).toBuffer()
        } else {
          const bg = await sharp(buf).resize(nW, nH).blur(20).toBuffer()
          out = await sharp(bg).composite([{ input: buf, top: padT, left: padL }]).jpeg({ quality: 90 }).toBuffer()
        }
        await sendImg(out, '🧰 Extend ' + ratio + ' (' + (mode === 'solid' ? 'solid' : 'blur') + ')')
        return null
      }
    } catch { return m.reply('🧰 Gagal processing. Coba gambar lain.') }
  }

  if (cmd === 'photowatermark') {
    if (!text || text.toLowerCase() === 'list') {
      return m.reply('💧 *Photo Watermark*\n\nPosisi: ' + POSITIONS.join(', ') + '\n\n' + p + 'photowatermark <teks> (reply gambar)\n' + p + 'photowatermark <pos> | <teks>')
    }
    let pos = 'bottomright'; let wm = text
    if (text.includes('|')) {
      const [posRaw, ...t] = text.split('|')
      if (POSITIONS.includes(posRaw.trim().toLowerCase())) { pos = posRaw.trim().toLowerCase(); wm = t.join('|').trim() }
    }
    if (!wm) return m.reply('💧 Tulis teks watermarknya.')
    if (wm.length > 100) return m.reply('💧 Text terlalu panjang (max 100 karakter)')
    const buf = await getMedia(m)
    if (!buf) return m.reply('💧 Reply gambar dulu.')
    try {
      const meta = await sharp(buf).metadata()
      const W = meta.width || 512; const H = meta.height || 512
      const { x, y, anchor } = posXY(pos, W, H)
      const overlay = svgText(wm, W, H, { size: Math.max(22, Math.floor(W / 22)), x, y, anchor, fill: '#ffffff', stroke: '#000000' })
      const out = await sharp(buf).composite([{ input: overlay, top: 0, left: 0 }]).jpeg({ quality: 90 }).toBuffer()
      await sendImg(out, '💧 Watermark ditambahkan')
      return null
    } catch { return m.reply('💧 Gagal processing watermark.') }
  }

  return m.reply('🖼️ *Photo Tools*\n\n' + p + 'photoascii [lebar] (reply gambar)\n' + p + 'photocaption <posisi>|<teks>\n' + p + 'photocollage <layout>\n' + p + 'photofilter <efek>\n' + p + 'photometadata (reply gambar)\n' + p + 'photostamp [posisi]\n' + p + 'phototools <cmd>\n' + p + 'photowatermark <teks>')
}

handler.command = ['photoascii', 'photocaption', 'photocollage', 'photofilter', 'photometadata', 'photostamp', 'phototools', 'photowatermark', 'phe', 'pht', 'phtc', 'phtf', 'phtm', 'phts', 'phtt', 'phtw']
handler.help = ['photoascii [lebar]', 'photocaption <posisi>|<teks>', 'photocollage <layout>', 'photofilter <efek>', 'photometadata', 'photostamp [posisi]', 'phototools <cmd>', 'photowatermark <teks>']
handler.tags = ['tools']
module.exports = handler