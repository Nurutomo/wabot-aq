// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-sewa.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-sewa.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-sewa.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/approvesewa.js, rejectsewa.js,
// setsewa.js, plugins/sewa-premium/buysewa.js, benefitsewa.js,
// plugins/owner/dashboardpremium.js):
// .approvesewa [nomor] [harga] (owner) — lihat pendaftaran sewa pending,
// approve: grup masuk daftar sewa + masa sewa dicatat di
// global.db.data.chats[gid].expired (jalur yang sama dibaca
// plugins/group/expired.js wabot), penyewa digrant premium via global.prems
// (jalur yang sama dipakai addprem wabot), bot coba join grup via invite,
// penyewa + owner diberi tahu. Tanpa nomor = daftar pending.
// .rejectsewa <nomor> [alasan] (owner) — tolak pendaftaran + beri tahu penyewa.
// .setsewa daily|weekly|monthly|yearly|lifetime|custom|qris|premium|reset
// (owner) — ubah harga sewa & premium live (override tersimpan).
// .buysewa [durasi] [link-grup] (publik) — daftar paket, pilih durasi ->
// harga + cara bayar (QRIS/e-wallet/bank dari setpayment) -> pendaftaran
// terekam (pending) + notif owner. Tanpa argumen = daftar paket.
// .benefitsewa (publik) — kartu penjelasan + keuntungan + harga sewa.
// .dashboardpremium (owner) — leaderboard pembeli premium (dari catatan
// grant premium mirror + global.prems).
// Harga (keputusan user 2026-11-29 ~21:44 WIB): sewa BULANAN Rp 10.000,
// premium 30 HARI Rp 10.000. Durasi lain masih default sumber.
// .setsewa (owner) bisa mengubah harga live (override tersimpan).
// Harga default: sewa daily Rp 5.000, weekly Rp 25.000, monthly Rp 10.000,
// yearly Rp 300.000, lifetime Rp 500.000, custom Nego; premium 7d Rp 10.000,
// 30d Rp 10.000, 90d Rp 60.000, lifetime Rp 150.000.
// CATATAN: broadcast ke saluran WA Rara (notifySewaApproved/dll.) tidak ada
// di wabot — tidak ditiru. Durasi: 1i=menit, 1h=jam, 1d=hari, 1m=bulan,
// 1y=tahun, lifetime=permanen.
// Penyimpanan: memori proses + cermin global.db (top-level sewa; settings
// sewaPriceOverrides, premiumGrants, tokoPayment dibaca dari file
// rara-ownerB-menu.js bila ada) bila tersedia.
// [Tema higanbana 2026-11-30] modul tema pusat (CommonJS) dimuat via
// createRequire karena file ini ESM. Hanya dipakai cmdBuysewa/cmdBenefitsewa
// (perintah publik); perintah owner (approve/reject/setsewa/dashboard)
// sengaja tidak diubah.
const theme = require('../../lib/theme')
const MEM = globalThis.__raraOwnerB_mem || (globalThis.__raraOwnerB_mem = new Map())
function clone(v) { try { return v === undefined ? v : JSON.parse(JSON.stringify(v)) } catch { return v } }
function dbData() { try { return globalThis.db?.data || globalThis.global?.db?.data || null } catch { return null } }
function dbSettings() { try { const d = dbData(); return d && d.settings && typeof d.settings === 'object' ? d.settings : null } catch { return null } }
function loadSetting(key, fallback) {
  if (MEM.has(key)) return MEM.get(key)
  const s = dbSettings()
  if (s && s[key] !== undefined) { const v = clone(s[key]); MEM.set(key, v); return v }
  const v = typeof fallback === 'function' ? fallback() : clone(fallback)
  MEM.set(key, v); return v
}
function saveSetting(key, value) { MEM.set(key, value); try { const s = dbSettings(); if (s) s[key] = value } catch {} }
function loadTop(key, fallback) {
  const gk = 'top:' + key
  if (MEM.has(gk)) return MEM.get(gk)
  let v; try { const d = dbData(); if (d && d[key] !== undefined) v = clone(d[key]) } catch {}
  if (v === undefined) v = typeof fallback === 'function' ? fallback() : clone(fallback)
  MEM.set(gk, v); return v
}
function saveTop(key, value) { MEM.set('top:' + key, value); try { const d = dbData(); if (d) d[key] = value } catch {} }
function argText(m, ctx = {}) {
  if (Array.isArray(ctx.args) && ctx.args.length) return ctx.args.map(String).join(' ').trim()
  if (Array.isArray(m.args) && m.args.length) return m.args.map(String).join(' ').trim()
  const t = String(ctx.text ?? '').trim()
  if (t) return t
  const raw = String(m.text || m.body || '').trim()
  const cmd = String(ctx.command || m.command || '')
  let s = raw.replace(/^[!#./\\]/, '')
  if (cmd && s.toLowerCase().startsWith(cmd.toLowerCase())) s = s.slice(cmd.length)
  return s.trim()
}
const argList = (m, ctx) => argText(m, ctx).split(/\s+/).filter(Boolean)
function ownerDenied(m, ctx = {}) {
  const vals = [m.isOwner, m.isROwner, ctx.isOwner, ctx.isROwner]
  return vals.some(v => v === false) && !vals.some(v => v === true)
}
function getSock(ctx = {}) { return ctx.sock || ctx.conn?.sock || ctx.conn || null }
function fmtDate(ts) {
  if (!ts) return '-'
  try { return new Date(ts).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { return String(ts) }
}
function parseDuration(str) {
  const s = String(str || '').toLowerCase()
  if (['lifetime', 'permanent', 'forever', 'unlimited'].includes(s)) return Infinity
  const match = s.match(/^(\d+)([idmhy])$/)
  if (!match) return null
  const value = parseInt(match[1], 10)
  const mult = { i: 60000, h: 3600000, d: 86400000, m: 2592000000, y: 31536000000 }
  return mult[match[2]] ? Date.now() + value * mult[match[2]] : null
}
function formatDuration(str) {
  const units = { i: 'menit', h: 'jam', d: 'hari', m: 'bulan', y: 'tahun' }
  const s = String(str || '')
  if (s.toLowerCase() === 'lifetime') return 'Permanent'
  const match = s.match(/^(\d+)([iIdDmMyYhH])$/)
  if (!match) return s
  return match[1] + ' ' + (units[match[2].toLowerCase()] || match[2])
}
function durationDays(str) {
  const s = String(str || '').toLowerCase()
  if (['lifetime', 'permanent', 'forever', 'unlimited'].includes(s)) return 0
  const match = s.match(/^(\d+)([idmhy])$/)
  if (!match) return 0
  const v = parseInt(match[1], 10)
  return { i: 0, h: 0, d: v, m: v * 30, y: v * 365 }[match[2]] || 0
}

// ── Harga ──
const DEFAULT_SEWA = { daily: 'Rp 5.000', weekly: 'Rp 25.000', monthly: 'Rp 10.000', yearly: 'Rp 300.000', lifetime: 'Rp 500.000', custom: 'Nego', qrisUrl: '' }
const DEFAULT_PREMIUM = [
  { duration: '7d', label: 'Harian', desc: '7 Hari', price: 'Rp 10.000', days: 7 },
  { duration: '30d', label: 'Bulanan', desc: '30 Hari', price: 'Rp 10.000', days: 30 },
  { duration: '90d', label: 'Triwulan', desc: '90 Hari', price: 'Rp 60.000', days: 90 },
  { duration: 'lifetime', label: 'Permanent', desc: 'Seumur Hidup', price: 'Rp 150.000', days: 0 }
]
function sewaPrices() {
  const o = loadSetting('sewaPriceOverrides', {})
  return { ...DEFAULT_SEWA, ...(o.sewa || {}) }
}
function premiumPrices() {
  const o = loadSetting('sewaPriceOverrides', {})
  const list = DEFAULT_PREMIUM.map(p => ({ ...p }))
  if (o.premium) for (const p of list) if (o.premium[p.duration]) p.price = o.premium[p.duration]
  return list
}
function savePriceOverride(patch) {
  const o = loadSetting('sewaPriceOverrides', {})
  const next = { sewa: { ...(o.sewa || {}) }, premium: { ...(o.premium || {}) }, ...(o.qrisUrl !== undefined ? { qrisUrl: o.qrisUrl } : {}) }
  if (patch.sewa) Object.assign(next.sewa, patch.sewa)
  if (patch.premium) Object.assign(next.premium, patch.premium)
  if (patch.qrisUrl !== undefined) next.qrisUrl = patch.qrisUrl
  saveSetting('sewaPriceOverrides', next)
  return next
}
function calcSewaPrice(durationStr) {
  const prices = sewaPrices()
  const lower = String(durationStr || '').toLowerCase()
  if (['lifetime', 'permanent', 'forever', 'unlimited'].includes(lower)) return prices.lifetime
  const match = lower.match(/^(\d+)([idmhy])$/)
  if (!match) return prices.custom
  const val = parseInt(match[1], 10), unit = match[2]
  if (unit === 'i' || unit === 'h') return prices.custom
  if (unit === 'd') { if (val <= 7) return prices.weekly; if (val <= 30) return prices.monthly; return prices.yearly }
  if (unit === 'm') { if (val >= 12) return prices.yearly; return prices.monthly }
  if (unit === 'y') return prices.yearly
  return prices.custom
}

// ── Data sewa ──
function sewaData() {
  const d = loadTop('sewa', null)
  if (d && typeof d === 'object') {
    if (!d.groups) d.groups = {}
    if (!d.registrations) d.registrations = {}
    return d
  }
  const fresh = { enabled: false, groups: {}, registrations: {} }
  saveTop('sewa', fresh)
  return fresh
}
function saveSewa(d) { saveTop('sewa', d) }
function grantPremium(number, duration, name) {
  const days = durationDays(duration)
  try {
    const prems = globalThis.prems || (globalThis.prems = [])
    if (!prems.includes(number)) prems.push(number)
  } catch {}
  const grants = loadSetting('premiumGrants', [])
  const now = Date.now()
  const expiredAt = days === 0 ? 0 : now + days * 86400000
  const existing = grants.find(g => g.number === number)
  if (existing) {
    existing.timesBought = (existing.timesBought || 1) + 1
    existing.totalDays = (existing.totalDays || 0) + days
    if (expiredAt) existing.expiredAt = Math.max(existing.expiredAt || 0, expiredAt)
    existing.name = name || existing.name
    saveSetting('premiumGrants', grants)
    return { ok: true, extended: true, days }
  }
  grants.push({ name: name || 'Unknown', number, timesBought: 1, totalDays: days, expiredAt, addedAt: now })
  saveSetting('premiumGrants', grants)
  return { ok: true, extended: false, days }
}
function ownerNumbers() {
  try {
    const o = globalThis.owner
    if (Array.isArray(o) && o.length) return o.map(String)
  } catch {}
  return []
}

async function cmdApprovesewa(m, ctx, prefix) {
  const sock = getSock(ctx)
  const d = sewaData()
  const input = argText(m, ctx).trim()
  if (!input) {
    const pending = Object.entries(d.registrations).filter(([, r]) => r.status === 'pending')
    if (pending.length === 0) {
      return m.reply(`Tidak ada pendaftaran sewa yang menunggu approve.\n\nUser bisa daftar dengan: ${prefix}daftarsewa <link> <durasi>`)
    }
    let text = `DAFTAR SEWA MENUNGGU APPROVE\n\n`
    pending.forEach(([sender, r], i) => {
      text += `${i + 1}. ${r.phoneNumber}\n   Grup: ${r.groupName}\n   Durasi: ${formatDuration(r.duration)}\n   Harga: ${r.price || 'N/A'}\n   Approve: ${prefix}approvesewa ${r.phoneNumber}\n\n`
    })
    return m.reply(text)
  }
  const parts = input.split(/\s+/)
  const phoneNum = (parts[0] || '').replace(/\D/g, '')
  const customPrice = parts.slice(1).join(' ') || ''
  if (!phoneNum) return m.reply(`Format: *${prefix}approvesewa <nomor> [harga]*\n\nContoh:\n${prefix}approvesewa 628xxx\n${prefix}approvesewa 628xxx "Rp 25.000"`)
  let regKey = null, regData = null
  for (const [key, val] of Object.entries(d.registrations)) {
    if (val.phoneNumber === phoneNum && val.status === 'pending') { regKey = key; regData = val; break }
  }
  if (!regData) return m.reply(`Tidak ada pendaftaran pending dari nomor ${phoneNum}\n\nKetik *${prefix}approvesewa* untuk lihat semua pendaftaran pending.`)
  const expiredAt = parseDuration(regData.duration)
  const isLifetime = expiredAt === Infinity
  d.groups[regData.groupId] = { name: regData.groupName, addedAt: Date.now(), expiredAt: isLifetime ? 0 : expiredAt, isLifetime, addedBy: regData.sender }
  d.registrations[regKey].status = 'approved'
  d.registrations[regKey].approvedAt = Date.now()
  d.registrations[regKey].approvedBy = m.sender
  saveSewa(d)
  // Catat masa sewa di jalur wabot sendiri (dibaca plugins/group/expired.js)
  try {
    const data = dbData()
    if (data) {
      if (!data.chats) data.chats = {}
      if (!data.chats[regData.groupId]) data.chats[regData.groupId] = {}
      data.chats[regData.groupId].expired = isLifetime ? 0 : expiredAt
    }
  } catch {}
  const premiumGrant = grantPremium(regData.phoneNumber, regData.duration, regData.name)
  let joinResult = { joined: false, reason: 'Tidak ada invite code' }
  if (regData.inviteCode && sock && typeof sock.groupAcceptInvite === 'function') {
    try {
      const botJid = sock.user?.id?.split(':')[0] + '@s.whatsapp.net'
      let already = false
      try {
        const meta = await sock.groupMetadata(regData.groupId)
        already = !!meta?.participants?.some(p => p.id === botJid || p.id?.split(':')[0] + '@s.whatsapp.net' === botJid)
      } catch {}
      if (already) joinResult = { joined: true, reason: 'Bot sudah ada di grup' }
      else { await sock.groupAcceptInvite(regData.inviteCode); joinResult = { joined: true, reason: 'Bot berhasil join grup' } }
    } catch (e) { joinResult = { joined: false, reason: e.message || 'Gagal join grup' } }
  }
  const expiredStr = isLifetime ? 'Permanent' : fmtDate(expiredAt)
  let ownerText = `SEWA DIAPPROVE\n\nGrup: *${regData.groupName}*\nNomor: ${regData.phoneNumber}\nDurasi: *${formatDuration(regData.duration)}*\nExpired: *${expiredStr}*\nPremium: ${premiumGrant.ok ? '✅ ' + (premiumGrant.extended ? 'diperpanjang' : 'gratis') + ' ' + premiumGrant.days + ' hari utk ' + regData.phoneNumber : '❌ gagal (grant error, cek manual)'}\n`
  if (joinResult.joined) {
    ownerText += `\nBot: ${joinResult.reason}`
    try {
      await sock.sendMessage(regData.groupId, { text: `Halo semuanya!\n\nSewa: *${formatDuration(regData.duration)}*\nExpired: *${expiredStr}*\nDisewa oleh: ${regData.phoneNumber}\n\nKetik *${prefix}menu* untuk lihat fitur bot.` })
    } catch {}
  } else {
    ownerText += `\nBot join gagal: ${joinResult.reason}\nTambahkan bot manual ke grup.`
  }
  try {
    await sock.sendMessage(regData.sender, { text: `SEWA DIAPPROVE!\n\nGrup: *${regData.groupName}*\nDurasi: *${formatDuration(regData.duration)}*\nExpired: *${expiredStr}*\n${premiumGrant.ok ? '🎁 Bonus: kamu dapat akses *Premium* ' + (premiumGrant.extended ? 'diperpanjang ' : 'gratis ') + premiumGrant.days + ' hari!\n' : ''}\n${joinResult.joined ? 'Bot sudah join ke grup kamu. Ketik .menu di grup untuk lihat fitur.' : 'Bot gagal join otomatis. Tambahkan bot manual ke grup.'}` })
  } catch {}
  return m.reply(ownerText)
}

async function cmdRejectsewa(m, ctx, prefix) {
  const sock = getSock(ctx)
  const d = sewaData()
  const input = argText(m, ctx).trim()
  if (!input) return m.reply(`Format: *${prefix}rejectsewa <nomor> <alasan>*\n\n💡 *Contoh:* ${prefix}rejectsewa 628xxx grup penuh`)
  const parts = input.split(/\s+/)
  const phoneNum = (parts[0] || '').replace(/\D/g, '')
  const reason = parts.slice(1).join(' ') || 'Ditolak oleh owner'
  if (!phoneNum) return m.reply(`Nomor tidak valid. Format: ${prefix}rejectsewa <nomor> <alasan>`)
  let regKey = null, regData = null
  for (const [key, val] of Object.entries(d.registrations)) {
    if (val.phoneNumber === phoneNum && val.status === 'pending') { regKey = key; regData = val; break }
  }
  if (!regData) return m.reply(`Tidak ada pendaftaran pending dari nomor ${phoneNum}`)
  d.registrations[regKey].status = 'rejected'
  d.registrations[regKey].rejectedAt = Date.now()
  d.registrations[regKey].rejectedBy = m.sender
  d.registrations[regKey].rejectReason = reason
  saveSewa(d)
  try {
    await sock.sendMessage(regData.sender, { text: `Pendaftaran Sewa Ditolak\n\nGrup: *${regData.groupName}*\nAlasan: ${reason}\n\nHubungi owner untuk info lebih lanjut.` })
  } catch {}
  return m.reply(`Sewa Ditolak\n\nNomor: ${phoneNum}\nGrup: *${regData.groupName}*\nAlasan: ${reason}\n\nUser sudah diberi tahu.`)
}

async function cmdSetsewa(m, ctx, prefix) {
  const args = argList(m, ctx)
  const key = (args[0] || '').toLowerCase()
  const value = args.slice(1).join(' ').trim()
  const SEWA_KEYS = ['daily', 'weekly', 'monthly', 'yearly', 'lifetime', 'custom', 'qris']
  const prices = sewaPrices()
  const premium = premiumPrices()
  if (!key) {
    let txt = `Harga sewa & premium saat ini:\n\n• Sewa Bot:\n`
    txt += `  daily    : ${prices.daily}\n  weekly   : ${prices.weekly}\n  monthly  : ${prices.monthly}\n  yearly   : ${prices.yearly}\n  lifetime : ${prices.lifetime}\n  custom   : ${prices.custom}\n  qris     : ${prices.qrisUrl || '(belum diatur)'}\n\n• Premium Bot:\n`
    for (const p of premium) txt += `  ${p.duration.padEnd(9)}: ${p.label} — ${p.price}\n`
    txt += `\n📌 *Cara Pakai:*\n${prefix}setsewa daily|weekly|monthly|yearly|lifetime|custom <harga>\n${prefix}setsewa qris <path/url gambar>\n${prefix}setsewa premium <durasi> <harga>\n${prefix}setsewa reset\n\n💡 *Contoh:*\n${prefix}setsewa monthly Rp 75.000\n${prefix}setsewa premium 30d Rp 30.000\n\nDurasi premium valid: ${premium.map(p => p.duration).join(', ')}`
    return m.reply(txt)
  }
  if (key === 'reset') {
    saveSetting('sewaPriceOverrides', {})
    return m.reply(`Status: *berhasil*\nSemua harga direset ke default.`)
  }
  if (!value) return m.reply(`Nilai untuk *${key}* kosong\n\n📌 Ketik: ${prefix}setsewa ${key} <nilai>`)
  if (key === 'premium') {
    const [dur, ...priceRest] = args.slice(1)
    const priceVal = priceRest.join(' ').trim()
    if (!dur || !priceVal) return m.reply(`Format premium salah\n\n📌 Ketik: ${prefix}setsewa premium <durasi> <harga>\n💡 Contoh: ${prefix}setsewa premium 30d Rp 30.000\n\nDurasi valid: ${premium.map(p => p.duration).join(', ')}`)
    const pkg = premium.find(p => p.duration === dur.toLowerCase())
    if (!pkg) return m.reply(`Status: *gagal*\nAlasan: *Durasi tidak valid: ${dur}*\n\nDurasi valid: ${premium.map(p => p.duration).join(', ')}`)
    savePriceOverride({ premium: { [pkg.duration]: priceVal } })
    return m.reply(`Status: *berhasil*\nPaket: *${pkg.label} (${pkg.duration})*\nHarga baru: *${priceVal}*\n\nHarga sudah aktif di semua fitur (sewa, premium, payment, buyprem)`)
  }
  if (SEWA_KEYS.includes(key)) {
    if (key === 'qris') savePriceOverride({ qrisUrl: value })
    else savePriceOverride({ sewa: { [key]: value } })
    return m.reply(`Status: *berhasil*\nField: *${key}*\nNilai baru: *${value}*\n\nHarga sudah aktif di semua fitur (sewa, premium, payment, buysewa)`)
  }
  return m.reply(`Key *${key}* tidak dikenal\n\n📌 *Key yang tersedia:* daily, weekly, monthly, yearly, lifetime, custom, qris, premium, reset`)
}

const SEWA_PACKAGES = [
  { duration: '7d', label: '7 Hari', days: 7 },
  { duration: '30d', label: '30 Hari', days: 30 },
  { duration: '90d', label: '90 Hari', days: 90 },
  { duration: '1y', label: '1 Tahun', days: 365 },
  { duration: 'lifetime', label: 'Permanent', days: 0 }
]
function paymentMethods() {
  const pay = loadSetting('tokoPayment', null) || {}
  const methods = []
  if (pay.qrisUrl) methods.push('QRIS (scan gambar)')
  for (const m of (pay.methods || []).filter(x => x.number)) methods.push(`${m.name}: ${m.number}${m.holder ? ` (${m.holder})` : ''}`)
  for (const b of (pay.banks || []).filter(x => x.number)) methods.push(`${b.name}: ${b.number}${b.holder ? ` (${b.holder})` : ''}`)
  if (methods.length === 0) methods.push('Hubungi owner untuk metode pembayaran')
  return methods
}
async function recordRegistration(m, ctx, pkg, groupLink) {
  const sock = getSock(ctx)
  if (!groupLink || !groupLink.includes('chat.whatsapp.com/')) return { recorded: false, reason: 'nolink' }
  const inviteCode = groupLink.split('chat.whatsapp.com/')[1]?.split(/[\s?]/)[0]
  if (!inviteCode) return { recorded: false, reason: 'invalid' }
  let metadata = null
  try { metadata = await sock.groupGetInviteInfo(inviteCode) } catch {}
  if (!metadata?.id) return { recorded: false, reason: 'invalid' }
  const d = sewaData()
  const groupId = metadata.id
  if (d.groups[groupId]) return { recorded: false, reason: 'already', groupName: metadata.subject || 'Unknown' }
  const existingReg = Object.values(d.registrations).find(r => r.groupId === groupId && r.status === 'pending')
  if (existingReg) return { recorded: false, reason: 'pending', groupName: metadata.subject || 'Unknown' }
  d.registrations[m.sender] = {
    sender: m.sender, phoneNumber: String(m.sender || '').split('@')[0], name: m.pushName || 'Unknown',
    groupId, groupName: metadata.subject || 'Unknown', inviteCode,
    duration: pkg.duration, price: calcSewaPrice(pkg.duration), status: 'pending', registeredAt: Date.now()
  }
  saveSewa(d)
  return { recorded: true, groupId, groupName: metadata.subject || 'Unknown', inviteCode }
}
async function notifyOwnerBuysewa(m, ctx, pkg, groupLink) {
  const sock = getSock(ctx)
  if (!sock || typeof sock.sendMessage !== 'function') return
  const owners = ownerNumbers()
  if (!owners.length) return
  const buyerNumber = String(m.sender || '').replace(/[^0-9]/g, '')
  const notifText = `🔔 *Pembeli Sewa Baru*\n\nPembeli: *${m.pushName || 'Unknown'}*\nNomor: ${buyerNumber}\nPaket: *${pkg.label}*\nDurasi: *${pkg.duration}*\nHarga: *${calcSewaPrice(pkg.duration)}*\nGrup: ${groupLink || (m.isGroup ? m.chat : 'Belum ditentukan')}\nStatus: *MENUNGGU PEMBAYARAN*\nWaktu: ${new Date().toLocaleString('id-ID')}\n\nUser ini menunggu konfirmasi pembayaran sewa.\nJika sudah bayar, ketik: *.approvesewa ${buyerNumber}*${groupLink && groupLink.includes('chat.whatsapp.com') ? '\nPendaftaran grup sudah terekam otomatis — tinggal approve' : '\nGrup belum terekam — minta pembeli: *.daftarsewa*'}`
  for (const num of owners) {
    try { await sock.sendMessage(`${num}@s.whatsapp.net`, { text: notifText }) } catch {}
  }
}
async function sendQRIS(m, ctx) {
  const sock = getSock(ctx)
  const pay = loadSetting('tokoPayment', null) || {}
  const qrisUrl = pay.qrisUrl || sewaPrices().qrisUrl || ''
  if (!qrisUrl || !sock || typeof sock.sendMessage !== 'function') return
  try {
    let buf
    if (/^https?:\/\//.test(qrisUrl)) {
      const res = await fetch(qrisUrl)
      if (!res.ok) return
      buf = Buffer.from(await res.arrayBuffer())
    } else return
    await sock.sendMessage(m.chat, { image: buf, caption: 'Scan QRIS di atas untuk pembayaran sewa bot' }, { quoted: m })
  } catch {}
}
async function cmdBuysewa(m, ctx, prefix) {
  const args = argList(m, ctx)
  const rawText = argText(m, ctx).trim().toLowerCase()
  if (rawText === 'batal' || rawText === 'cancel') return m.reply('Pembelian sewa dibatalkan.')
  if (args.length >= 1) {
    const durationArg = args[0]
    const groupLink = args[1] || (m.isGroup ? m.chat : null)
    const pkg = SEWA_PACKAGES.find(p => p.duration === durationArg.toLowerCase() || p.label.toLowerCase() === durationArg.toLowerCase())
    if (pkg) {
      const price = calcSewaPrice(pkg.duration)
      const reg = await recordRegistration(m, ctx, pkg, groupLink)
      if (reg.reason === 'already') return m.reply(`Grup ${reg.groupName} sudah terdaftar di sistem sewa\nTidak perlu daftar lagi`)
      if (reg.reason === 'pending') return m.reply(`Grup ${reg.groupName} sudah ada pendaftar\nStatus: menunggu approve owner`)
      if (reg.reason === 'invalid') return m.reply(`Link grup tidak valid / tidak bisa diakses\n\nPastikan link undangan masih aktif\nFormat: https://chat.whatsapp.com/xxx`)
      let txt = theme.header('SEWA BOT') + '\n' + `💰 *Detail Pembelian Sewa*\n\nPaket: *${pkg.label}*\nHarga: *${price}*\nDurasi: *${pkg.duration}*\nGrup: *${groupLink ? (groupLink.includes('chat.whatsapp.com') ? 'Via Link' : (m.isGroup ? 'Grup Ini' : groupLink)) : 'Belum ditentukan'}*\n\n`
      if (reg.recorded) {
        txt += `✅ *Pendaftaran Terekam*\n\nGrup: *${reg.groupName}*\nDurasi: *${pkg.duration}*\nWaktu: *${new Date().toLocaleString('id-ID')}*\nStatus: *Menunggu approve owner*\n\n`
      } else {
        txt += `⚠️ *Grup Belum Terekam*\n\nKetik *${prefix}daftarsewa* atau sertakan link grup:\n*${prefix}buysewa ${pkg.duration} https://chat.whatsapp.com/xxx*\nBiar pendaftaran masuk sistem rekam\n\n`
      }
      txt += `📝 *Cara Pembayaran*\n\n1. Bayar *${price}* via QRIS/E-Wallet\n2. Screenshot bukti transfer\n3. Kirim bukti ke owner\n4. Owner approve → bot auto-join grup!\n\nKetik ${prefix}buysewa batal untuk batalkan\n${theme.footer()}\n${theme.brandFooter()}`
      await m.reply(txt)
      await sendQRIS(m, ctx)
      await notifyOwnerBuysewa(m, ctx, pkg, groupLink)
      return
    }
  }
  const priceLines = SEWA_PACKAGES.map((p, i) => `${i + 1}. *${p.label}* — ${calcSewaPrice(p.duration)}`)
  let txt = theme.header('SEWA BOT') + '\n' + `🤖 *Fitur Sewa Bot*\n\nBot aktif 24/7 di grup kamu\nAuto-join setelah approve\nGratis update selama sewa aktif\nSupport via WhatsApp\nGaransi kalau bot down\n\n💰 *Paket Sewa*\n${priceLines.join('\n')}\n\n📝 *Cara Beli*\n\nKetik: *${prefix}buysewa <durasi> <link grup>*\nContoh: *${prefix}buysewa 30d https://chat.whatsapp.com/xxx*\nLink grup WAJIB — biar pendaftaran masuk sistem rekam\nAtau daftar dulu: *${prefix}daftarsewa*\n\n⏱️ *Format Durasi*\n\n7d = 7 hari\n30d = 30 hari\n90d = 90 hari\n1y = 1 tahun\nlifetime = permanen\n\n💳 *Metode Pembayaran*\n\n${paymentMethods().join('\n')}\n\nKetik ${prefix}buysewa <durasi> untuk mulai beli!\n${theme.footer()}\n${theme.brandFooter()}`
  return m.reply(txt)
}
async function cmdBenefitsewa(m, ctx, prefix) {
  const prices = sewaPrices()
  const owners = ownerNumbers()
  const message =
    theme.header('SEWA BOT') + '\n' +
    `🏠 *Apa Itu Sewa?*\n\nSewa adalah *nyewa bot* supaya bot dimasukin ke grup kamu selama durasi tertentu. *tanpa sewa bot tidak bisa di-setup masuk grup.*\n\n⏳ Sistem Waktu:\n• Sewa pakai hitungan waktu + *countdown*\n• Sisa waktu kelihatan di \`${prefix}sewa\`\n• Peringatan otomatis H-3 hari & 24 jam sebelum habis\n• Kalau sudah habis, bot *otomatis keluar grup*\n• Mau lanjut? tinggal perpanjang sewa\n---\n\n⭐ Keuntungan Sewa:\n• Bot aktif 24 jam di grup kamu\n• 1200+ command dipakai rame-rame\n• Game & RPG economy lengkap\n• AI Chat multi-provider\n• Download YT, TikTok, IG, Facebook\n• Group moderation (antilink, antitoxic)\n• Gratis update selama sewa aktif\n---\n\n🎁 Bonus Sewa:\n• *Termasuk benefit gratis Premium (khusus nomor penyewa)*\n• Gratis setup & konfigurasi awal\n• Support via WhatsApp 24/7\n• Garansi kalau bot down (di-restart)\n• Bisa pindah grup (1x gratis per bulan)\n---\n\n💰 Paket Harga:\n• Mingguan: ${prices.weekly}\n• Bulanan: ${prices.monthly}\n• Tahunan: ${prices.yearly}\n• Lifetime: ${prices.lifetime}\n---\n\n📝 Cara Sewa:\n• \`${prefix}buysewa [durasi] [link-grup]\`\n• \`${prefix}daftarsewa\` di private chat\n• Contoh: ${prefix}buysewa 30d https://chat.whatsapp.com/xxx\n---\n\nMau sewa? bayar langsung via ${prefix}buysewa atau hubungi owner${owners.length ? '\n' + owners.map(n => `- wa.me/${n}`).join('\n') : ''}`.split('---').join(theme.divider()) +
    `\n${theme.footer()}\n${theme.brandFooter()}`
  return m.reply(message)
}
async function cmdDashboardpremium(m, ctx, prefix) {
  const grants = loadSetting('premiumGrants', [])
  let list = Array.isArray(grants) ? grants : []
  if (list.length === 0) {
    try {
      const prems = globalThis.prems || []
      list = prems.map(n => ({ name: 'Unknown', number: String(n), timesBought: 1, totalDays: 0, expiredAt: 0, addedAt: 0 }))
    } catch {}
  }
  if (list.length === 0) {
    return m.reply(`Belum ada user premium terdaftar.\n\nGunakan ${prefix}addprem untuk menambah premium`)
  }
  const now = Date.now()
  const active = list.filter(p => p.expiredAt && new Date(p.expiredAt) > new Date(now) || p.expiredAt === 0)
  const sorted = list.map(p => ({
    name: p.name || 'Unknown', number: String(p.number || p.jid || '?'),
    timesBought: p.timesBought || 1, totalDays: p.totalDays || 0,
    expiredAt: p.expiredAt, addedAt: p.addedAt,
    isActive: p.expiredAt === 0 ? true : (p.expiredAt && new Date(p.expiredAt) > new Date(now))
  })).sort((a, b) => (b.timesBought - a.timesBought) || (b.totalDays - a.totalDays))
  const totalAll = sorted.reduce((a, p) => a + p.timesBought, 0)
  const totalDays = sorted.reduce((a, p) => a + p.totalDays, 0)
  let text = `💎 *Dashboard Premium*\n\nSTATS\nTotal User: *${sorted.length}*\nUser Aktif: *${active.length}*\nTotal Pembelian: *${totalAll}x*\nTotal Hari: *${totalDays} hari*\n\nTop Premium Buyers\n\n`
  sorted.slice(0, 20).forEach((p, i) => {
    const status = p.isActive ? 'Aktif' : 'Expired'
    const num = p.number.length > 8 ? p.number.slice(0, 4) + '...' + p.number.slice(-3) : p.number
    text += `${i + 1}. ${status} *${p.name}*\n   ${num} — ${p.timesBought}x beli (${p.totalDays} hari)\n`
  })
  text += `\nKeterangan: Aktif — Expired\n\nKetik ${prefix}listprem untuk list premium aktif`
  return m.reply(text)
}

const config = {
  name: 'approvesewa',
  alias: ['rejectsewa', 'setsewa', 'buysewa', 'benefitsewa', 'dashboardpremium', 'appr', 'rej', 'stsw', 'buys', 'bene', 'dash'],
  category: 'owner',
  description: 'Sistem sewa bot: approve/tolak pendaftaran, harga sewa, beli sewa, benefit, dashboard premium',
  usage: '.approvesewa [nomor] | .buysewa [durasi] [link-grup] | .setsewa <key> <nilai>',
  isOwner: false
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'appr': 'approvesewa', 'bene': 'benefitsewa', 'buys': 'buysewa', 'dash': 'dashboardpremium', 'rej': 'rejectsewa', 'stsw': 'setsewa' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  if (['approvesewa', 'rejectsewa', 'setsewa', 'dashboardpremium'].includes(cmd) && ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  if (cmd === 'approvesewa') return cmdApprovesewa(m, ctx, prefix)
  if (cmd === 'rejectsewa') return cmdRejectsewa(m, ctx, prefix)
  if (cmd === 'setsewa') return cmdSetsewa(m, ctx, prefix)
  if (cmd === 'buysewa') return cmdBuysewa(m, ctx, prefix)
  if (cmd === 'benefitsewa') return cmdBenefitsewa(m, ctx, prefix)
  if (cmd === 'dashboardpremium') return cmdDashboardpremium(m, ctx, prefix)
  return m.reply(`Perintah tidak dikenal.`)
}

handler.command = ['approvesewa', 'rejectsewa', 'setsewa', 'buysewa', 'benefitsewa', 'dashboardpremium', 'appr', 'bene', 'buys', 'dash', 'rej', 'stsw']
handler.help = ['approvesewa [nomor]', 'rejectsewa <nomor> [alasan]', 'setsewa <key> <nilai>', 'buysewa [durasi] [link-grup]', 'benefitsewa', 'dashboardpremium']
handler.tags = ['owner']

module.exports = handler