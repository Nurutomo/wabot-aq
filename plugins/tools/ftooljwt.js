// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftooljwt.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftooljwt.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftooljwt.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftooljwt.js — decode token JWT (header + payload + status exp).

const config = {
  name: 'ftooljwt',
  alias: ['ftooljwt', 'decodejwt', 'jwt', 'jwtdecode', 'ftlj', 'dec', 'jw'],
  category: 'tools',
  description: 'Decode token JWT (header + payload + status exp)',
  usage: '.ftooljwt <token>'
}

function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftooljwt <token JWT>'
  const parts = arg.trim().split('.')
  if (parts.length !== 3) return 'Token JWT harus punya 3 bagian dipisah titik.'
  try {
    const dec = (p) => JSON.parse(Buffer.from(p, 'base64').toString('utf8'))
    const h = dec(parts[0]); const p = dec(parts[1])
    const exp = p.exp ? `\nKadaluarsa: ${new Date(p.exp * 1000).toLocaleString('id-ID')} (${p.exp * 1000 < Date.now() ? 'SUDAH LEWAT' : 'masih berlaku'})` : ''
    const iat = p.iat ? `\nDibuat: ${new Date(p.iat * 1000).toLocaleString('id-ID')}` : ''
    return `Header:\n${JSON.stringify(h, null, 2)}\n\nPayload:\n${JSON.stringify(p, null, 2)}${iat}${exp}`
  } catch { return 'Token JWT tidak bisa di-decode (bukan JSON/base64 valid).' }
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
handler.help = ['ftooljwt <token>']
handler.tags = ['tools']

module.exports = handler