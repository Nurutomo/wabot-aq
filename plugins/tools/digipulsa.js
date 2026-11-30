// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-digipulsa.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-digipulsa.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-digipulsa.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/digipulsa.js): beli pulsa, paket data, token
// PLN, topup game via DigiFlazz — owner menyetel key sendiri (.dg setkey
// <username>:<apiKey>), lalu .dg saldo / kategori / cari / beli. Auth: sign
// MD5(username + apiKey + keyword). Implementasi ini ditulis dari nol memakai
// API publik api.digiflazz.com/v1. TIDAK ada key hardcoded — tanpa setkey,
// semua perintah hanya menampilkan panduan. Pembelian memakai saldo owner.
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const BASE = 'https://api.digiflazz.com/v1'
const STATE = path.join(os.tmpdir(), 'rara-toolsA-key-digiflazz.json')
const config = {
  name: 'digipulsa',
  alias: ['dg', 'pulsa', 'digi'],
  category: 'tools',
  description: 'Beli pulsa, paket data, token PLN, topup game via DigiFlazz (key owner)',
  usage: '.dg setkey <username>:<apiKey> | .dg saldo | .dg cari <keyword> | .dg beli <sku> <nomor>'
}
const rp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
function load() { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')) } catch { return {} } }
function save(s) { fs.writeFileSync(STATE, JSON.stringify(s), { mode: 0o600 }) }
const sign = (u, k, w) => crypto.createHash('md5').update(u + k + w).digest('hex')
async function dgPost(endpoint, payload) {
  const res = await fetch(BASE + endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(30000) })
  const j = await res.json().catch(() => ({}))
  if (!res.ok || j?.data?.status === false) throw new Error(String(j?.data?.message || j?.message || ('HTTP ' + res.status)).slice(0, 150))
  return j?.data ?? j
}
function needKey(m) {
  const s = load()
  if (!s.username || !s.apiKey) {
    m.reply('Belum setup!\nOwner: .dg setkey <username>:<apiKey>\n\nContoh:\n.dg setkey user123:abc123def456\n\nDaftar: https://digiflazz.com (Profile > Koneksi API)')
    return null
  }
  return s
}
const MENU = 'DIGIPULSA — DigiFlazz\n\n'
  + '.dg saldo — cek saldo deposit\n'
  + '.dg kategori — daftar kategori produk\n'
  + '.dg cari <keyword> — cari produk (pulsa, data, pln, game)\n'
  + '.dg beli <sku> <nomor tujuan> — beli produk\n'
  + '\nSetup (owner): .dg setkey <username>:<apiKey>'

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const parts = arg.split(/\s+/)
  const sub = (parts[0] || '').toLowerCase()
  try {
    if (m.isOwner === false && ['setkey'].includes(sub)) { await m.reply('Perintah ini khusus owner.'); return }
    if (sub === 'setkey') {
      const kv = (parts[1] || '').split(':')
      if (kv.length < 2 || !kv[0] || !kv[1]) { await m.reply('Format: .dg setkey <username>:<apiKey>'); return }
      save({ username: kv[0], apiKey: kv.slice(1).join(':') })
      await m.reply('Key DigiFlazz disimpan (owner saja). Cek saldo: .dg saldo')
      return
    }
    if (!sub) { await m.reply(MENU); return }
    const s = needKey(m)
    if (!s) return
    if (sub === 'saldo') {
      const r = await dgPost('/cek-saldo', { cmd: 'deposit', username: s.username, sign: sign(s.username, s.apiKey, 'depo') })
      await m.reply(`Saldo DigiFlazz: ${rp(r.deposit ?? r.saldo ?? r.balance ?? 0)}`)
      return
    }
    if (sub === 'kategori' || sub === 'cari') {
      const kw = sub === 'cari' ? parts.slice(1).join(' ').toLowerCase() : ''
      const r = await dgPost('/price-list', { cmd: 'prepaid', username: s.username, sign: sign(s.username, s.apiKey, 'pricelist') })
      const list = Array.isArray(r) ? r : (r?.data || r?.result || [])
      const active = list.filter((p) => (p.buyer_product_status ?? p.status) !== false)
      if (sub === 'kategori') {
        const cats = [...new Set(active.map((p) => p.category || p.kategori || 'Lainnya'))]
        await m.reply('Kategori DigiFlazz:\n' + cats.map((c) => '• ' + c).join('\n') + '\n\nCari produk: .dg cari <keyword>')
        return
      }
      if (!kw) { await m.reply('Contoh: .dg cari <keyword>\nContoh: .dg cari telkomsel 10'); return }
      const hit = active.filter((p) => String(p.product_name || p.name || '').toLowerCase().includes(kw)).slice(0, 15)
      if (!hit.length) { await m.reply(`Tidak ada produk DigiFlazz yang cocok dengan "${kw}".`); return }
      await m.reply('Produk DigiFlazz:\n' + hit.map((p) => `• ${p.buyer_sku_code || p.sku} — ${p.product_name || p.name} — ${rp(p.price)}`).join('\n') + '\n\nBeli: .dg beli <sku> <nomor tujuan>')
      return
    }
    if (sub === 'beli') {
      const sku = parts[1]; const target = parts[2]
      if (!sku || !target) { await m.reply('Format: .dg beli <sku> <nomor tujuan>\nCari SKU dulu: .dg cari <keyword>'); return }
      const refId = 'WA' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1000)
      const r = await dgPost('/transaction', { username: s.username, buyer_sku_code: sku, customer_no: target, ref_id: refId, sign: sign(s.username, s.apiKey, refId) })
      await m.reply(`Order DigiFlazz dibuat.\nRef: ${refId}\nSKU: ${sku}\nTujuan: ${target}\nStatus: ${r.status || r.message || 'diproses'}\n${r.sn ? 'SN/Token: ' + r.sn : ''}`)
      return
    }
    await m.reply(MENU)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['dg saldo', 'dg cari <keyword>', 'dg beli <sku> <nomor>', 'dg setkey <username>:<apiKey>']
handler.tags = ['tools']

module.exports = handler