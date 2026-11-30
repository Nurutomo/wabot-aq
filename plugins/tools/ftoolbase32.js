// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolbase32.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolbase32.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolbase32.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolbase32.js — encode/decode Base32 (RFC 4648).

const config = {
  name: 'ftoolbase32',
  alias: ['ftoolbase32', 'base32', 'ftoo'],
  category: 'tools',
  description: 'Encode/decode Base32 (RFC 4648)',
  usage: '.ftoolbase32 <enc/dec> <teks>'
}

const B32A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function b32enc(buf) {
  let bits = ''
  for (const byte of buf) bits += byte.toString(2).padStart(8, '0')
  let out = ''
  for (let i = 0; i < bits.length; i += 5) out += B32A[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]
  while (out.length % 8) out += '='
  return out
}
function b32dec(s) {
  const clean = s.toUpperCase().replace(/=+$/, '')
  if (!/^[A-Z2-7]*$/.test(clean)) throw new Error('bukan base32')
  let bits = ''
  for (const ch of clean) bits += B32A.indexOf(ch).toString(2).padStart(5, '0')
  const out = []
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2))
  return Buffer.from(out)
}
function run(cmd, arg) {
  const m = arg.match(/^(enc|dec)\s*\|?\s*([\s\S]+)$/i)
  if (!m) return 'Contoh: .ftoolbase32 enc|<teks> atau .ftoolbase32 dec|<base32>'
  if (/^enc/i.test(m[1])) return b32enc(Buffer.from(m[2], 'utf8'))
  try { return b32dec(m[2].trim()).toString('utf8') } catch { return 'Base32 tidak valid.' }
}

async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    await m.reply(run(command, arg))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}


handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['ftoolbase32 <enc/dec> <teks>']
handler.tags = ['tools']

module.exports = handler