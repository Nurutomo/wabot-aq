// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-totp.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-totp.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-totp.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/totp.js): authenticator 2FA — simpan secret
// lalu hasilkan kode 6 digit real-time (TOTP RFC 6238). Implementasi ini
// ditulis dari nol dengan Node crypto (HMAC-SHA1 + base32 decode sendiri).
// Secret disimpan di file tmp (0600). Hanya di chat pribadi.
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const STATE = path.join(os.tmpdir(), 'rara-toolsA-totp.json')
const config = {
  name: 'totp',
  alias: ['2fa', 'authenticator', 'otp', 'auth'],
  category: 'tools',
  description: 'Authenticator 2FA — kode login 6 digit real-time (hanya chat pribadi)',
  usage: '.totp <label> | .totp add <label> <secret> | .totp list | .totp del <no|label>'
}

function load() {
  try { return JSON.parse(fs.readFileSync(STATE, 'utf8')) } catch { return {} }
}
function save(db) { fs.writeFileSync(STATE, JSON.stringify(db), { mode: 0o600 }) }
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function base32Decode(s) {
  const clean = String(s || '').toUpperCase().replace(/[^A-Z2-7]/g, '')
  let bits = ''
  for (const ch of clean) bits += B32.indexOf(ch).toString(2).padStart(5, '0')
  const out = []
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2))
  return Buffer.from(out)
}
function totp(secret, step = 30, digits = 6, when = Date.now()) {
  const key = base32Decode(secret)
  if (key.length < 10) throw new Error('secret terlalu pendek / bukan base32 valid')
  const counter = Math.floor(when / 1000 / step)
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64BE(BigInt(counter))
  const hmac = crypto.createHmac('sha1', key).update(buf).digest()
  const off = hmac[hmac.length - 1] & 0x0f
  const code = ((hmac[off] & 0x7f) << 24 | (hmac[off + 1] & 0xff) << 16 | (hmac[off + 2] & 0xff) << 8 | (hmac[off + 3] & 0xff)) % (10 ** digits)
  return { code: String(code).padStart(digits, '0'), remain: step - (Math.floor(when / 1000) % step) }
}

async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const parts = arg.split(/\s+/)
  try {
    if (m.isGroup === true) { await m.reply('TOTP hanya bisa dipakai di chat pribadi (demi keamanan secret).'); return }
    const db = load()
    const sub = (parts[0] || '').toLowerCase()
    if (sub === 'add') {
      const label = parts[1]; const secret = parts[2]
      if (!label || !secret) { await m.reply('Contoh: .totp add <label> <secret base32>\nContoh: .totp add github JBSWY3DPEHPK3PXP'); return }
      try { totp(secret) } catch { await m.reply('Secret tidak valid — harus base32 (huruf A-Z + angka 2-7).'); return }
      db[label.toLowerCase()] = { label, secret: secret.toUpperCase().replace(/\s/g, '') }
      save(db)
      await m.reply(`Secret "${label}" disimpan. Ketik .totp ${label} untuk kode saat ini.`)
      return
    }
    if (sub === 'list') {
      const keys = Object.values(db)
      if (!keys.length) { await m.reply('Belum ada secret tersimpan. Tambah: .totp add <label> <secret>'); return }
      await m.reply('Akun 2FA tersimpan:\n' + keys.map((v, i) => `${i + 1}. ${v.label}`).join('\n'))
      return
    }
    if (sub === 'del') {
      const key = (parts[1] || '').toLowerCase()
      const entry = db[key] || Object.values(db)[parseInt(parts[1], 10) - 1]
      if (!entry) { await m.reply('Contoh: .totp del <no|label>'); return }
      delete db[entry.label.toLowerCase()]
      save(db)
      await m.reply(`Akun "${entry.label}" dihapus.`)
      return
    }
    if (!sub) {
      await m.reply('Contoh: .totp <label>\n.totp add <label> <secret> · .totp list · .totp del <no|label>')
      return
    }
    const entry = db[sub]
    if (!entry) { await m.reply(`Label "${sub}" tidak ditemukan. Lihat daftar: .totp list`); return }
    const { code, remain } = totp(entry.secret)
    await m.reply(`Kode 2FA ${entry.label}: *${code}*\nBerlaku ${remain} detik lagi.`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['totp <label>', 'totp add <label> <secret>', 'totp list', 'totp del <no|label>']
handler.tags = ['tools']

module.exports = handler