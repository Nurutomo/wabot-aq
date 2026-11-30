// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-nokossmm.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-nokossmm.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-nokossmm.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/nokos-smm.js): beli layanan SMM (followers,
// likes, views) via NexusSMM — owner menyetel key sendiri (.smm setkey
// <api_id>:<api_key>), lalu .smm saldo / cari / beli / cek. Endpoint:
// nexussmm.com/api/{services,order,status,profile}. Implementasi ini ditulis
// dari nol. TIDAK ada key hardcoded — tanpa setkey, hanya panduan yang tampil.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const BASE = 'https://nexussmm.com'
const STATE = path.join(os.tmpdir(), 'rara-toolsA-key-nexus.json')
const config = {
  name: 'nokossmm',
  alias: ['nokos-smm', 'smm', 'suntik', 'nok', 'noko'],
  category: 'tools',
  description: 'Beli layanan SMM (followers, likes, views) via NexusSMM (key owner)',
  usage: '.smm setkey <api_id>:<api_key> | .smm saldo | .smm cari <keyword> | .smm beli <service_id> <target> <qty>'
}
const rp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
function load() { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')) } catch { return {} } }
function save(s) { fs.writeFileSync(STATE, JSON.stringify(s), { mode: 0o600 }) }
async function nexus(endpoint, params) {
  const res = await fetch(BASE + endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString(), signal: AbortSignal.timeout(30000) })
  const j = await res.json().catch(() => ({}))
  if (!res.ok || j?.error) throw new Error(String(j?.error || j?.message || ('HTTP ' + res.status)).slice(0, 150))
  return j
}
function needKey(m) {
  const s = load()
  if (!s.apiId || !s.apiKey) {
    m.reply('Belum setup!\nOwner: .smm setkey <api_id>:<api_key>\n\nContoh:\n.smm setkey APIID:APIKEY\n\nDaftar: https://nexussmm.com')
    return null
  }
  return s
}
const MENU = 'NEXUSSMM — beli followers, likes, views\n\n'
  + '.smm saldo — cek saldo\n'
  + '.smm cari <keyword> — cari layanan (mis. instagram follower)\n'
  + '.smm beli <service_id> <target> <qty> — beli layanan\n'
  + '.smm cek <order_id> — cek status order\n'
  + '\nSetup (owner): .smm setkey <api_id>:<api_key>'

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
      const kv = (parts[1] || '').split(':')
      if (kv.length < 2 || !kv[0] || !kv[1]) { await m.reply('Format: .smm setkey <api_id>:<api_key>'); return }
      save({ apiId: kv[0], apiKey: kv.slice(1).join(':') })
      await m.reply('Key NexusSMM disimpan (owner saja). Cek saldo: .smm saldo')
      return
    }
    if (!sub) { await m.reply(MENU); return }
    const s = needKey(m)
    if (!s) return
    const auth = { api_id: s.apiId, api_key: s.apiKey }
    if (sub === 'saldo') {
      const r = await nexus('/api/profile', auth)
      await m.reply(`Saldo NexusSMM: ${rp(r.balance ?? r.saldo ?? 0)}\nUser: ${r.username || r.email || '-'}`)
      return
    }
    if (sub === 'cari') {
      const kw = parts.slice(1).join(' ').toLowerCase()
      if (!kw) { await m.reply('Contoh: .smm cari <keyword>\nContoh: .smm cari instagram follower'); return }
      const r = await nexus('/api/services', auth)
      const list = Array.isArray(r) ? r : (r?.data || r?.services || [])
      const hit = list.filter((p) => String(p.name || p.service_name || '').toLowerCase().includes(kw)).slice(0, 15)
      if (!hit.length) { await m.reply(`Tidak ada layanan NexusSMM yang cocok dengan "${kw}".`); return }
      await m.reply('Layanan NexusSMM:\n' + hit.map((p) => `• ${p.id || p.service} — ${p.name || p.service_name} — ${rp(p.price || p.rate)} /${p.per || '1000'}`).join('\n') + '\n\nBeli: .smm beli <service_id> <target> <qty>')
      return
    }
    if (sub === 'beli') {
      const service = parts[1]; const target = parts[2]; const qty = parseInt(parts[3], 10)
      if (!service || !target || !qty || qty <= 0) { await m.reply('Format: .smm beli <service_id> <target> <qty>\nContoh: .smm beli 11010 https://t.me/contoh 100'); return }
      const r = await nexus('/api/order', { ...auth, service, link: target, quantity: String(qty) })
      await m.reply(`Order NexusSMM dibuat.\nOrder ID: ${r.order || r.order_id || r.id || '-'}\nService: ${service}\nTarget: ${target}\nQty: ${qty}\nStatus: ${r.status || 'diproses'}`)
      return
    }
    if (sub === 'cek') {
      const id = parts[1]
      if (!id) { await m.reply('Format: .smm cek <order_id>'); return }
      const r = await nexus('/api/status', { ...auth, id: String(id) })
      await m.reply(`Status order ${id}: ${r.status || r.message || JSON.stringify(r).slice(0, 300)}`)
      return
    }
    await m.reply(MENU)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['smm saldo', 'smm cari <keyword>', 'smm beli <service_id> <target> <qty>', 'smm setkey <api_id>:<api_key>']
handler.tags = ['tools']

module.exports = handler