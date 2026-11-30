// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-text.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-text.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-text.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: palette (tools/palette.js) — palet warna dari hex;
// passwordgen (tools/passwordgen.js) — generator password acak;
// textcase (tools/textcase.js) — ubah case teks; tocase (convert/tocase.js) —
// ubah plugin handler jadi bentuk case; tocode (convert/tocode.js) —
// bungkus pesan yang di-reply jadi file kode; txttopdf (tools/txttopdf.js) —
// teks jadi PDF (sub aicv/aiporto diisi template lokal, bukan AI —
// AI-nya butuh key); word2pdf (tools/word2pdf.js) — .docx jadi PDF
// (docx dibaca via jszip yang terinstal, bukan mammoth yang tidak ada);
// sppd (tools/sppd.js) — surat perjalanan dinas jadi PDF via template.
// PDF via pdfkit (terinstal). Ditulis dari nol.
const PDFDocument = require('pdfkit')
const { randomInt } = require('node:crypto')
const JSZip = require('jszip')

const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
function getSock(m, ctx) { return ctx?.sock || ctx?.conn?.sock || (ctx?.conn && typeof ctx.conn.sendMessage === 'function' ? ctx.conn : null) }
function pdfBuffer(title, bodyText, opts = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 })
    const chunks = []
    doc.on('data', (c) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    doc.fontSize(16).text(title, { align: 'center' })
    doc.moveDown()
    doc.fontSize(opts.fontSize || 11).text(bodyText, { align: 'left' })
    doc.end()
  })
}
function hexToRgb(hex) {
  const h = hex.replace('#', '')
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) }
}
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase()
}
function hsl(h, s, l) {
  s /= 100; l /= 100
  const k = (n) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255)
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b); const min = Math.min(r, g, b)
  let h = 0; const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60
    else if (max === g) h = ((b - r) / d + 2) * 60
    else h = ((r - g) / d + 4) * 60
  }
  return { h, s: s * 100, l: l * 100 }
}
const CASES = {
  upper: (t) => t.toUpperCase(),
  lower: (t) => t.toLowerCase(),
  title: (t) => t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
  sentence: (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(),
  camel: (t) => t.toLowerCase().replace(/[^a-z0-9]+(.)/g, (_, c) => c.toUpperCase()).replace(/^[A-Z]/, (c) => c.toLowerCase()),
  pascal: (t) => t.toLowerCase().replace(/[^a-z0-9]+(.)/g, (_, c) => c.toUpperCase()).replace(/^[a-z]/, (c) => c.toUpperCase()),
  snake: (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
  kebab: (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  reverse: (t) => [...t].reverse().join(''),
  alternating: (t) => [...t.toLowerCase()].map((c, i) => (i % 2 ? c.toUpperCase() : c)).join(''),
  mocking: (t) => [...t.toLowerCase()].map((c) => (Math.random() > 0.5 ? c.toUpperCase() : c)).join('')
}

function extractHandlerBody(src) {
  const idx = src.search(/async\s+function\s+handler|handler\s*=\s*async/)
  if (idx < 0) return null
  const open = src.indexOf('{', idx)
  if (open < 0) return null
  let depth = 0
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') { depth--; if (depth === 0) return src.slice(open + 1, i) }
  }
  return null
}
const config = {
  name: 'palette',
  alias: ['palette', 'passwordgen', 'textcase', 'tocase', 'tocode', 'txttopdf', 'word2pdf', 'sppd', 'pal', 'pssw', 'txtc', 'txtt', 'wrd2'],
  category: 'tools',
  description: 'Text tools: palet warna, password, case, plugin→case, teks→kode, teks/docx→PDF, SPPD',
  usage: '.palette <#hex> | .passwordgen [panjang] [opsi] | .textcase <mode> <teks> | .tocase (reply plugin) | .tocode <nama> (reply pesan) | .txttopdf <teks>|aicv <info>|aiporto <info> | .word2pdf (reply .docx) | .sppd <nama, NIP, tujuan, maksud, tanggal, anggaran>'
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'pal': 'palette', 'pssw': 'passwordgen', 'txtc': 'textcase', 'txtt': 'txttopdf', 'wrd2': 'word2pdf' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')
  const sock = getSock(m, ctx)

  if (cmd === 'palette') {
    let hex = text || ('#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'))
    if (!/^#?[0-9a-fA-F]{6}$/.test(hex)) return m.reply('🎨 *Palette*\n\nFormat hex tidak valid.\n\nContoh: ' + p + 'palette #FF5733')
    hex = '#' + hex.replace('#', '').toUpperCase()
    const { r, g, b } = hexToRgb(hex)
    const { h, s, l } = rgbToHsl(r, g, b)
    const comp = hsl((h + 180) % 360, s, l)
    const ana1 = hsl((h + 30) % 360, s, l)
    const ana2 = hsl((h + 330) % 360, s, l)
    const tri1 = hsl((h + 120) % 360, s, l)
    const tri2 = hsl((h + 240) % 360, s, l)
    const shade = rgbToHex(r * 0.6, g * 0.6, b * 0.6)
    const tint = rgbToHex(r + (255 - r) * 0.5, g + (255 - g) * 0.5, b + (255 - b) * 0.5)
    const lines = [
      'Warna dasar: ' + hex + ' (RGB ' + r + ', ' + g + ', ' + b + ')',
      '',
      'Komplementer: ' + comp,
      'Analogous: ' + ana1 + ' • ' + ana2,
      'Triadic: ' + tri1 + ' • ' + tri2,
      'Shade (gelap): ' + shade,
      'Tint (terang): ' + tint
    ]
    return m.reply('🎨 *Color Palette*\n\n' + lines.join('\n'))
  }

  if (cmd === 'passwordgen') {
    const parts = text.split(/\s+/)
    const len = Math.min(64, Math.max(4, parseInt(parts[0], 10) || 16))
    const opts = parts.slice(1).join(' ').toLowerCase()
    const noSymbols = opts.includes('nosymbol') || opts.includes('no-symbol')
    const noDigits = opts.includes('nodigit') || opts.includes('no-digit')
    const noUpper = opts.includes('noupper') || opts.includes('no-upper')
    let pool = 'abcdefghijklmnopqrstuvwxyz'
    if (!noUpper) pool += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    if (!noDigits) pool += '0123456789'
    if (!noSymbols) pool += '!@#$%^&*()-_=+[]{};:,.<>?'
    let pass = ''
    for (let i = 0; i < len; i++) pass += pool[randomInt(pool.length)]
    const strength = len >= 16 && !noSymbols && !noDigits ? 'Kuat 💪' : len >= 12 ? 'Sedang 🙂' : 'Lemah ⚠️'
    return m.reply('🔐 *Password Generator*\n\nPassword: `' + pass + '`\nPanjang: ' + len + ' karakter\nKekuatan: ' + strength + '\n\nOpsi: nosymbol, nodigit, noupper\n\n_Jangan bagikan password ini ke siapa pun._')
  }

  if (cmd === 'textcase') {
    const parts = text.split(/\s+/)
    const mode = (parts[0] || '').toLowerCase()
    const input = parts.slice(1).join(' ')
    if (!mode) {
      const lines = Object.keys(CASES).map((k) => '• ' + k)
      return m.reply('🔠 *TextCase*\n\nMode:\n' + lines.join('\n') + '\n\nContoh: ' + p + 'textcase upper halo dunia')
    }
    if (!input) return m.reply('🔠 Teks tidak boleh kosong!')
    if (!CASES[mode]) return m.reply('🔠 Mode tidak dikenal!\nKetik ' + p + 'textcase untuk lihat daftar mode')
    return m.reply('🔠 *Text Case (' + mode + ')*\n\n' + CASES[mode](input))
  }

  if (cmd === 'tocase') {
    const quoted = m.quoted?.text || m.quoted?.caption || ''
    if (!quoted) return m.reply('🔧 *ToCase*\n\nReply ke plugin handler (ESM/CJS) yang mau diubah jadi case.')
    const cmdMatch = quoted.match(/command\s*[:=]\s*\[([^\]]+)\]/) || quoted.match(/handler\.command\s*=\s*\[([^\]]+)\]/)
    const body = extractHandlerBody(quoted)
    if (!cmdMatch || !body) return m.reply('❌ Tidak bisa mendeteksi struktur command atau isi fungsi.')
    const names = [...cmdMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1])
    if (!names.length) return m.reply('❌ Tidak ada command yang terdeteksi.')
    const bodyIndented = body.trim().split('\n').slice(0, 40).map((ln) => '    ' + ln).join('\n')
    const result = 'switch (command) {\n' + names.map((n) => '  case \'' + n + '\':\n' + bodyIndented + '\n    break;').join('\n') + '\n  default:\n    break;\n}'
    if (sock) {
      await sock.sendMessage(m.chat, { document: Buffer.from(result, 'utf8'), fileName: 'case.js', mimetype: 'text/javascript', caption: '✅ Berikut hasil konversi (' + names.length + ' command)' }, { quoted: m })
      return null
    }
    return m.reply('✅ Berikut hasil konversi:\n\n```js\n' + result.slice(0, 3000) + '\n```')
  }

  if (cmd === 'tocode') {
    const name = text.split(/\s+/)[0] || 'code'
    const quoted = m.quoted?.text || m.quoted?.caption || ''
    if (!text && !m.quoted) return m.reply('📄 *ToCode*\n\nReply sesuatu, lalu ketik nama file.\n\nContoh: ' + p + 'tocode yaya (reply pesan)')
    if (!quoted) return m.reply('📄 Reply pesan yang mau dijadikan plugin code.')
    const result = '// ' + name + '\n// Dibuat dari pesan via .tocode\n\n' + quoted
    if (sock) {
      await sock.sendMessage(m.chat, { document: Buffer.from(result, 'utf8'), fileName: name.replace(/[^a-zA-Z0-9_-]/g, '') + '.js', mimetype: 'text/javascript', caption: '✅ Berikut hasil code: ' + name }, { quoted: m })
      return null
    }
    return m.reply('✅ Berikut hasil code:\n\n```js\n' + result.slice(0, 3000) + '\n```')
  }

  if (cmd === 'txttopdf') {
    const parts = text.split(/\s+/)
    const sub = (parts[0] || '').toLowerCase()
    if (sub === 'aicv' || sub === 'aiporto') {
      const info = parts.slice(1).join(' ')
      if (!info) return m.reply('📄 *TxtToPDF ' + (sub === 'aicv' ? 'CV' : 'Portofolio') + '*\n\nKasih info buat ' + (sub === 'aicv' ? 'CV' : 'portofolio') + '!\n\nContoh: ' + p + 'txttopdf ' + sub + ' Nama Andi, pengalaman cafe 2 thn, skill: masak, pelayanan pelanggan')
      const title = sub === 'aicv' ? 'Curriculum Vitae' : 'Portofolio'
      const body = title + '\n\n' + info + '\n\n(Dokumen dibuat dari template lokal — isi sesuai info yang diberikan.)'
      try {
        const buf = await pdfBuffer(title, body)
        if (!sock) throw new Error('sock tidak tersedia')
        await sock.sendMessage(m.chat, { document: buf, fileName: (sub === 'aicv' ? 'cv' : 'portofolio') + '-' + Date.now() + '.pdf', mimetype: 'application/pdf', caption: '📄 ' + title }, { quoted: m })
        return null
      } catch (e) { return m.reply('❌ Gagal buat PDF: ' + String(e?.message || e).slice(0, 100)) }
    }
    if (text.length < 2) return m.reply('📄 *TxtToPDF*\n\nTeks terlalu pendek! Minimal 2 karakter.')
    if (text.length > 8000) return m.reply('📄 *TxtToPDF*\n\nTeks terlalu panjang! Maksimal 8000 karakter.')
    try {
      const buf = await pdfBuffer('Dokumen', text)
      if (!sock) throw new Error('sock tidak tersedia')
      await sock.sendMessage(m.chat, { document: buf, fileName: 'dokumen-' + Date.now() + '.pdf', mimetype: 'application/pdf', caption: '📄 Dokumen PDF' }, { quoted: m })
      return null
    } catch (e) { return m.reply('❌ Gagal buat PDF: ' + String(e?.message || e).slice(0, 100)) }
  }

  if (cmd === 'word2pdf') {
    let buffer = null
    if (m.quoted && typeof m.quoted.download === 'function') { try { buffer = await m.quoted.download() } catch {} }
    if (!buffer && typeof m.download === 'function') { try { buffer = await m.download() } catch {} }
    if (!buffer) return m.reply('📄 *Word2Pdf*\n\nReply file .docx yang mau dikonversi ke PDF.\n\n' + p + 'word2pdf (reply file .docx)')
    try {
      const zip = await JSZip.loadAsync(buffer)
      const xmlFile = zip.file('word/document.xml')
      if (!xmlFile) throw new Error('bukan file .docx yang valid')
      const xml = await xmlFile.async('string')
      const text = xml
        .replace(/<\/w:p>/g, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
        .split('\n').map((l) => l.trim()).filter(Boolean).join('\n')
      if (!text) throw new Error('dokumen kosong')
      const preview = text.slice(0, 1000)
      await m.reply('📄 *Word2Pdf — Preview*\n\n' + preview)
      const buf = await pdfBuffer('Dokumen Word', text)
      if (!sock) throw new Error('sock tidak tersedia')
      await sock.sendMessage(m.chat, { document: buf, fileName: 'word2pdf-' + Date.now() + '.pdf', mimetype: 'application/pdf', caption: '📄 Hasil konversi .docx → PDF' }, { quoted: m })
      return null
    } catch (e) { return m.reply('📄 ❌ Gagal: ' + String(e?.message || e).slice(0, 120)) }
  }

  if (cmd === 'sppd') {
    const parts = text.split(',').map((x) => esc(x))
    if (parts.length < 6 || !parts[0]) {
      return m.reply('✈️ *SPPD — Surat Perintah Perjalanan Dinas*\n\nFormat: ' + p + 'sppd <nama, NIP, tujuan, maksud, tanggal, anggaran>\n\nContoh: ' + p + 'sppd Budi Santoso, 198001012010011001, Jakarta, Rapat koordinasi, 1-3 Desember 2026, Rp2.500.000')
    }
    const [nama, nip, tujuan, maksud, tanggal, anggaran] = parts
    const letter = 'SURAT PERINTAH PERJALANAN DINAS (SPPD)\n\n'
      + 'Nama: ' + nama + '\nNIP: ' + nip + '\nTujuan: ' + tujuan + '\nMaksud perjalanan: ' + maksud + '\nTanggal: ' + tanggal + '\nAnggaran: ' + anggaran + '\n\n'
      + 'Yang bersangkutan diperintahkan melaksanakan perjalanan dinas sesuai maksud di atas. '
      + 'Biaya perjalanan dibebankan pada anggaran yang tercantum. Surat ini dibuat untuk dipergunakan sebagaimana mestinya.'
    await m.reply('✈️ *SPPD — Preview*\n\n' + letter)
    try {
      const buf = await pdfBuffer('SPPD — ' + nama, letter)
      if (!sock) throw new Error('sock tidak tersedia')
      await sock.sendMessage(m.chat, { document: buf, fileName: 'sppd-' + Date.now() + '.pdf', mimetype: 'application/pdf', caption: '✈️ SPPD — ' + nama }, { quoted: m })
      return null
    } catch (e) { return m.reply('✈️ ❌ Gagal: ' + String(e?.message || e).slice(0, 100)) }
  }

  return m.reply('🔠 *Text Tools*\n\n' + p + 'palette <#hex>\n' + p + 'passwordgen [panjang] [opsi]\n' + p + 'textcase <mode> <teks>\n' + p + 'tocase (reply plugin)\n' + p + 'tocode <nama> (reply pesan)\n' + p + 'txttopdf <teks>\n' + p + 'word2pdf (reply .docx)\n' + p + 'sppd <nama, NIP, tujuan, maksud, tanggal, anggaran>')
}

handler.command = ['palette', 'passwordgen', 'textcase', 'tocase', 'tocode', 'txttopdf', 'word2pdf', 'sppd', 'pal', 'pssw', 'txtc', 'txtt', 'wrd2']
handler.help = ['palette <#hex>', 'passwordgen [panjang]', 'textcase <mode> <teks>', 'tocase (reply plugin)', 'tocode <nama>', 'txttopdf <teks>', 'word2pdf (reply .docx)', 'sppd <nama, NIP, tujuan, maksud, tanggal, anggaran>']
handler.tags = ['tools']
module.exports = handler