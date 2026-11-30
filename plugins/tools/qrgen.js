// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-qrgen.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-qrgen.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-qrgen.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/qrgen.js): generate QR Code dari teks/URL
// (lokal, lib qrcode npm). Implementasi ini ditulis dari nol memakai lib
// qrcode yang sama (lib, bukan kode sumber) — teks/URL jadi PNG QR.
const QRCode = require('qrcode')

const config = {
  name: 'qrgen',
  alias: ['makeqr', 'qrcodegen', 'qrcreate', 'qrc', 'qrcr'],
  category: 'tools',
  description: 'Generate QR Code dari teks/URL (lokal, qrcode npm)',
  usage: '.qrgen <teks/url>'
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    if (!arg) { await m.reply('Contoh: .qrgen <teks/url>\nContoh: .qrgen https://example.com'); return }
    const png = await QRCode.toBuffer(arg, { width: 512, margin: 2 })
    await sock.sendMessage(m.chat, { image: png, caption: 'QR: ' + arg.slice(0, 300) }, { quoted: m })
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['qrgen <teks/url>']
handler.tags = ['tools']

module.exports = handler