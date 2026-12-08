// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-provsmm.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-provsmm.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-provsmm.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/provsmm.js): beli layanan SMM via
// ProviderSMM (IG/TikTok/FB/Threads/X Indonesia, Roblox) — owner menyetel key
// sendiri (.prov setkey <api_key>), lalu .prov saldo / cari / beli / cek.
// API v2 standar: POST https://providersmm.id/api/v2 dengan action=
// services|add|status|balance|refill|cancel. Implementasi ini ditulis dari nol.
// TIDAK ada key hardcoded — tanpa setkey, hanya panduan yang tampil.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const API = 'https://providersmm.id/api/v2'
const STATE = path.join(os.tmpdir(), 'rara-toolsA-key-prov.json')
const config = {
  name: 'provsmm',
  alias: ['prov', 'suntikprov', 'prvs', 'sun'],
  category: 'tools',
  description: 'Beli layanan SMM via ProviderSMM (IG/TikTok/FB/Threads/X, Roblox) (key owner)',
  usage: '.prov setkey <api_key> | .prov saldo | .prov cari <keyword> | .prov beli <service_id> <link> <qty>'
}
const rp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
function load() { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')) } catch { return {} } }
function save(s) { fs.writeFileSync(STATE, JSON.stringify(s), { mode: 0o600 }) }
async function provPost(action, params) {
  const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...params, action }).toString(), signal: AbortSignal.timeout(30000) })
  const j = await res.json().catch(() => ({}))
  if (!res.ok || j?.error) throw new Error(String(j?.error || j?.message || ('HTTP ' + res.status)).slice(0, 150))
  return j
}
function needKey(m) {
  const s = load()
  if (!s.apiKey) {
    m.reply('Belum setup!\nOwner: .prov setkey <api_key>\n\nDaftar & dapatkan API key:\nhttps://providersmm.id')
    return null
  }
  return s
}
const MENU = 'PROVIDERSMM — IG/TikTok/FB/Threads/X Indonesia, Roblox\n\n'
  + '.prov saldo — cek saldo\n'
  + '.prov cari <keyword> — cari layanan (mis. instagram indonesia)\n'
  + '.prov beli <service_id> <link> <qty> — beli layanan\n'
  + '.prov cek <order_id> — cek status order\n'
  + '\nSetup (owner): .prov setkey <api_key>'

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
    if (m.isOwner === false && sub === 'setkey') { await m.reply('Perintah ini khusus owner.'); return }
    if (sub === 'setkey') {
      const key = parts[1]
      if (!key) { await m.reply('Format: .prov setkey <api_key>'); return }
      save({ apiKey: key })
      await m.reply('Key ProviderSMM disimpan (owner saja). Cek saldo: .prov saldo')
      return
    }
    if (!sub) { await m.reply(MENU); return }
    const s = needKey(m)
    if (!s) return
    if (sub === 'saldo') {
      const r = await provPost('balance', { key: s.apiKey })
      await m.reply(`Saldo ProviderSMM: ${rp(r.balance ?? r.saldo ?? 0)}`)
      return
    }
    if (sub === 'cari') {
      const kw = parts.slice(1).join(' ').toLowerCase()
      if (!kw) { await m.reply('Contoh: .prov cari <keyword>\nContoh: .prov cari instagram indonesia'); return }
      const r = await provPost('services', { key: s.apiKey })
      const list = Array.isArray(r) ? r : (r?.data || r?.services || [])
      const hit = list.filter((p) => String(p.name || '').toLowerCase().includes(kw)).slice(0, 15)
      if (!hit.length) { await m.reply(`Tidak ada layanan ProviderSMM yang cocok dengan "${kw}".`); return }
      await m.reply('Layanan ProviderSMM:\n' + hit.map((p) => `• ${p.service} — ${p.name} — ${rp(p.rate)} /${p.per || '1000'} (min ${p.min}, maks ${p.max})`).join('\n') + '\n\nBeli: .prov beli <service_id> <link> <qty>')
      return
    }
    if (sub === 'beli') {
      const service = parts[1]; const link = parts[2]; const qty = parseInt(parts[3], 10)
      if (!service || !link || !qty || qty <= 0) { await m.reply('Format: .prov beli <service_id> <link> <qty>\nContoh: .prov beli 87 https://instagram.com/p/xxx 100'); return }
      const r = await provPost('add', { key: s.apiKey, service: String(service), link: String(link), quantity: String(qty) })
      await m.reply(`Order ProviderSMM dibuat.\nOrder ID: ${r.order || r.order_id || r.id || '-'}\nService: ${service}\nLink: ${link}\nQty: ${qty}`)
      return
    }
    if (sub === 'cek') {
      const id = parts[1]
      if (!id) { await m.reply('Format: .prov cek <order_id>'); return }
      const r = await provPost('status', { key: s.apiKey, order: String(id) })
      await m.reply(`Status order ${id}: ${r.status || r.message || JSON.stringify(r).slice(0, 300)}`)
      return
    }
    await m.reply(MENU)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['prov saldo', 'prov cari <keyword>', 'prov beli <service_id> <link> <qty>', 'prov setkey <api_key>']
handler.tags = ['tools']

module.exports = handler