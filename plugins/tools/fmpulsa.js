// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-fmpulsa.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-fmpulsa.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-fmpulsa.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/fmpulsa.js): beli pulsa, paket data, token
// PLN, topup game via FMPedia — owner menyetel key sendiri (.fm setkey
// <user_id>:<api_key>), lalu .fm saldo / kategori / cari / beli / cek. Auth:
// sign MD5(user_id + api_key), satu endpoint POST https://fmpedia.id/api/prepaid
// dengan type= service/order/status/profile. Implementasi ini ditulis dari nol.
// TIDAK ada key hardcoded — tanpa setkey, hanya panduan yang tampil.
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const BASE = 'https://fmpedia.id/api/prepaid'
const STATE = path.join(os.tmpdir(), 'rara-toolsA-key-fmpedia.json')
const config = {
  name: 'fmpulsa',
  alias: ['fm', 'fmppulsa', 'fmp', 'fmpp'],
  category: 'tools',
  description: 'Beli pulsa, paket data, token PLN, topup game via FMPedia (key owner)',
  usage: '.fm setkey <user_id>:<api_key> | .fm saldo | .fm cari <keyword> | .fm beli <service> <target>'
}
const rp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
function load() { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')) } catch { return {} } }
function save(s) { fs.writeFileSync(STATE, JSON.stringify(s), { mode: 0o600 }) }
const sign = (u, k) => crypto.createHash('md5').update(u + k).digest('hex')
async function fmPost(params) {
  const res = await fetch(BASE, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString(), signal: AbortSignal.timeout(30000) })
  const j = await res.json().catch(() => ({}))
  if (!res.ok || j?.status === false || j?.success === false) throw new Error(String(j?.message || j?.msg || ('HTTP ' + res.status)).slice(0, 150))
  return j?.data ?? j
}
function needKey(m) {
  const s = load()
  if (!s.userId || !s.apiKey) {
    m.reply('Belum setup!\nOwner: .fm setkey <user_id>:<api_key>\n\nContoh:\n.fm setkey 12345:abc123def456\n\nDaftar: https://fmpedia.id (Profile > API)')
    return null
  }
  return s
}
const MENU = 'FMPULSA — FMPedia\n\n'
  + '.fm saldo — cek saldo\n'
  + '.fm kategori — daftar kategori layanan\n'
  + '.fm cari <keyword> — cari layanan\n'
  + '.fm beli <service> <target> — beli layanan\n'
  + '.fm cek <ref_id> — cek status order\n'
  + '\nSetup (owner): .fm setkey <user_id>:<api_key>'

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
      if (kv.length < 2 || !kv[0] || !kv[1]) { await m.reply('Format: .fm setkey <user_id>:<api_key>'); return }
      save({ userId: kv[0], apiKey: kv.slice(1).join(':') })
      await m.reply('Key FMPedia disimpan (owner saja). Cek saldo: .fm saldo')
      return
    }
    if (!sub) { await m.reply(MENU); return }
    const s = needKey(m)
    if (!s) return
    const auth = { key: s.apiKey, sign: sign(s.userId, s.apiKey) }
    if (sub === 'saldo') {
      const r = await fmPost({ ...auth, type: 'profile' })
      await m.reply(`Saldo FMPedia: ${rp(r.balance ?? r.saldo ?? 0)}\nUser: ${r.username || r.user_id || s.userId}`)
      return
    }
    if (sub === 'kategori' || sub === 'cari') {
      const r = await fmPost({ ...auth, type: 'service' })
      const list = Array.isArray(r) ? r : (r?.data || r?.services || [])
      if (sub === 'kategori') {
        const cats = [...new Set(list.map((p) => p.category || p.kategori || 'Lainnya'))]
        await m.reply('Kategori FMPedia:\n' + cats.map((c) => '• ' + c).join('\n') + '\n\nCari layanan: .fm cari <keyword>')
        return
      }
      const kw = parts.slice(1).join(' ').toLowerCase()
      if (!kw) { await m.reply('Contoh: .fm cari <keyword>'); return }
      const hit = list.filter((p) => String(p.name || p.service_name || '').toLowerCase().includes(kw)).slice(0, 15)
      if (!hit.length) { await m.reply(`Tidak ada layanan FMPedia yang cocok dengan "${kw}".`); return }
      await m.reply('Layanan FMPedia:\n' + hit.map((p) => `• ${p.id || p.service} — ${p.name || p.service_name} — ${rp(p.price || p.rate)}`).join('\n') + '\n\nBeli: .fm beli <service> <target>')
      return
    }
    if (sub === 'beli') {
      const service = parts[1]; const target = parts[2]
      if (!service || !target) { await m.reply('Format: .fm beli <service> <target>\nCari service dulu: .fm cari <keyword>'); return }
      const r = await fmPost({ ...auth, type: 'order', service, target })
      await m.reply(`Order FMPedia dibuat.\nRef: ${r.ref_id || r.order_id || r.id || '-'}\nService: ${service}\nTarget: ${target}\nStatus: ${r.status || r.message || 'diproses'}`)
      return
    }
    if (sub === 'cek') {
      const refId = parts[1]
      if (!refId) { await m.reply('Format: .fm cek <ref_id>'); return }
      const r = await fmPost({ ...auth, type: 'status', ref_id: refId })
      await m.reply(`Status order ${refId}: ${r.status || r.message || JSON.stringify(r).slice(0, 300)}`)
      return
    }
    await m.reply(MENU)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['fm saldo', 'fm cari <keyword>', 'fm beli <service> <target>', 'fm setkey <user_id>:<api_key>']
handler.tags = ['tools']

module.exports = handler