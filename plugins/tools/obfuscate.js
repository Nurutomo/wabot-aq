// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-obfuscate.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-obfuscate.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-obfuscate.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/obfuscate.js): bikin kode JavaScript susah
// dibaca (lokal, tanpa API). Implementasi ini ditulis dari nol memakai lib
// javascript-obfuscator yang terpasang (lib, bukan kode sumber). Hasil panjang
// dikirim sebagai file .js agar tidak terpotong.
const jsObf = require('javascript-obfuscator')

const config = {
  name: 'obfuscate',
  alias: ['obf', 'obfuskasi', 'obfu', 'bfs'],
  category: 'tools',
  description: 'Bikin kode JavaScript susah dibaca (lokal, tanpa API)',
  usage: '.obfuscate <kode> (atau reply pesan kode)'
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const code = arg || (m.quoted && (m.quoted.text || '')) || ''
  try {
    if (!code) { await m.reply('Contoh: .obfuscate <kode JS>\nAtau reply pesan berisi kode lalu ketik .obfuscate'); return }
    const out = jsObf.obfuscate(code, { compact: true, controlFlowFlattening: false, stringArray: true, stringArrayThreshold: 0.75 }).getObfuscatedCode()
    if (out.length <= 3500) { await m.reply(out); return }
    await sock.sendMessage(m.chat, { document: Buffer.from(out, 'utf8'), fileName: 'obfuscated.js', mimetype: 'text/javascript', caption: 'Kode hasil obfuscate (terlalu panjang untuk chat).' }, { quoted: m })
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['obfuscate <kode> (atau reply pesan kode)']
handler.tags = ['tools']

module.exports = handler