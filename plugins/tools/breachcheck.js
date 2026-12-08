// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-breachcheck.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-breachcheck.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-breachcheck.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/breachcheck.js): .breachcheck pass
// <password> — cek password lewat HIBP k-anonymity (SHA-1, hanya 5 karakter
// prefix yang dikirim; respons publik api.pwnedpasswords.com, tanpa key).
// Sub-perintah email di referensi butuh API key HIBP berbayar yang tidak
// dimiliki bot — dijawab jujur sebagai tidak tersedia, bukan ditebak.
const crypto = require('node:crypto')
const axios = require('axios')

const config = {
  name: 'breachcheck',
  alias: ['brc'],
  category: 'tools',
  description: 'Cek password bocor di data breach (HIBP k-anonymity)',
  usage: '.breachcheck pass <password> | .breachcheck email <email>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? m.text ?? '').trim()
  const parts = raw.split(/\s+/)
  const sub = (parts[0] || '').toLowerCase()
  if (!sub || sub === 'help') {
    return m.reply(`🔐 *Breach Check*\n\nCek apakah password pernah bocor di data breach (Have I Been Pwned).\n\n${p}breachcheck pass <password>\n${p}breachcheck email <email>\n\nCatatan: pengecekan password memakai k-anonymity — password utuh tidak pernah dikirim ke server.`)
  }
  if (sub === 'email') {
    return m.reply(`🔐 *Breach Check — Email*\n\nCek breach per email butuh API key HIBP (berbayar) yang belum tersedia di bot ini.\n\nYang bisa dicek sekarang: ${p}breachcheck pass <password>`)
  }
  if (sub === 'pass' || sub === 'password') {
    const password = parts.slice(1).join(' ')
    if (!password) return m.reply(`Masukkan password!\nContoh: ${p}breachcheck pass password123`)
    if (password.length > 128) return m.reply('❌ Password terlalu panjang.')
    try {
      const sha1 = crypto.createHash('sha1').update(password).digest('hex').toUpperCase()
      const prefix = sha1.slice(0, 5)
      const suffix = sha1.slice(5)
      const res = await axios.get('https://api.pwnedpasswords.com/range/' + prefix, {
        timeout: 15000, headers: { 'User-Agent': 'wabot-aq breachcheck', 'Add-Padding': 'true' }, validateStatus: () => true
      })
      if (res.status !== 200) throw new Error(`HIBP HTTP ${res.status}`)
      let count = 0
      for (const line of String(res.data || '').split('\n')) {
        const [suf, n] = line.trim().split(':')
        if (suf === suffix) { count = parseInt(n, 10) || 0; break }
      }
      if (count > 0) {
        return m.reply(`🔐 *Breach Check*\n\nHasil: 🚫 *BOCOR*\nPassword ini ditemukan *${count.toLocaleString('id-ID')}x* di data breach publik.\n\nSegera ganti password ini di semua akun yang memakainya, dan jangan dipakai lagi.`)
      }
      return m.reply(`🔐 *Breach Check*\n\nHasil: ✅ *AMAN*\nPassword ini tidak ditemukan di data breach yang diketahui HIBP.\n\nTetap pakai password unik per akun + 2FA bila tersedia.`)
    } catch (e) {
      return m.reply(`🔐 *Breach Check*\n\nError: ${String(e?.message || e).slice(0, 150)}\nMungkin API HIBP sedang down. Coba lagi nanti.`)
    }
  }
  return m.reply(`❌ Sub-perintah tidak dikenal: ${sub}\nKetik ${p}breachcheck untuk panduan.`)
}

handler.command = ['breachcheck', 'brc']
handler.help = ['breachcheck pass <password>']
handler.tags = ['tools']

module.exports = handler