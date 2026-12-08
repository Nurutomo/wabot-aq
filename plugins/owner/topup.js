// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-topup.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-topup.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-topup.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/approvetopup.js,
// plugins/owner/topuplimit.js):
// .approvetopup (owner) — kelola pesanan beli satuan (limit/koin/RPG):
// tanpa argumen = daftar pesanan pending; <nomor> = approve (item masuk
// otomatis ke akun user + user diberi tahu); <nomor> tolak [alasan] = tolak.
// .topuplimit @tag <jumlah> (owner) — tambah limit user (tag atau reply).
// Pesanan topup: {phoneNumber, name, type, qty, price, jalur, orderedAt,
// status} di topups.pending; riwayat di topups.history (maks 200).
// Item topup (harga per paket): limit 100/paket Rp 10.000 (min 50, maks
// 5000); koin 10000/paket Rp 10.000 (min 10000, maks 1000000); diamond 10/
// paket Rp 10.000 (min 10, maks 500); harta/gold 1000/paket Rp 10.000;
// gems 10/paket Rp 10.000; tokens 100/paket Rp 10.000; cash 100000/paket
// Rp 10.000; affection 100/paket Rp 10.000; rpgitem (item inventory).
// Pemetaan ke data wabot (global.db.data.users): limit -> user.limit,
// koin -> user.money, diamond -> user.diamond, harta -> user.money (emas
// RPG tidak ada field sendiri di wabot — dicatat sebagai money dengan
// keterangan), gems/tokens/cash -> user.money dengan keterangan jalur,
// affection -> user.exp? TIDAK — affection tidak ada di wabot: pesanan
// affection/rpgitem dijawab jujur tidak bisa diterapkan (bukan jalur
// wabot) dan tetap bisa ditolak owner. Pesanan dibuat oleh alur beli
// (.buylimit/.buykoin, bukan di batch ini); file ini mengelola antrean
// yang sudah ada.
// Penyimpanan: memori proses + cermin global.db (top-level topups) bila
// tersedia. TIDAK menulis config.js.
const MEM = globalThis.__raraOwnerB_mem || (globalThis.__raraOwnerB_mem = new Map())
function clone(v) { try { return v === undefined ? v : JSON.parse(JSON.stringify(v)) } catch { return v } }
function dbData() { try { return globalThis.db?.data || globalThis.global?.db?.data || null } catch { return null } }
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
function getUser(jid) {
  try { const d = dbData(); return d?.users?.[jid] || null } catch { return null }
}
function ensureUser(jid) {
  try {
    const d = dbData()
    if (d) {
      if (!d.users) d.users = {}
      if (!d.users[jid]) d.users[jid] = { limit: 10, money: 0, diamond: 0, exp: 0 }
      return d.users[jid]
    }
  } catch {}
  const gk = 'user:' + jid
  if (!MEM.has(gk)) MEM.set(gk, { limit: 10, money: 0, diamond: 0, exp: 0 })
  return MEM.get(gk)
}
const TOPUP_ITEMS = {
  limit: { key: 'limit', name: 'Limit Fitur', unit: 'limit', icon: '⚡', jalur: 'akun', packSize: 100, pricePerPack: 10000, min: 50, max: 5000 },
  koin: { key: 'koin', name: 'Koin', unit: 'koin', icon: '🪙', jalur: 'akun', packSize: 10000, pricePerPack: 10000, min: 10000, max: 1000000 },
  diamond: { key: 'diamond', name: 'Diamond RPG', unit: 'diamond', icon: '💎', jalur: 'rpg', packSize: 10, pricePerPack: 10000, min: 10, max: 500 },
  harta: { key: 'harta', name: 'Harta Karun (Gold RPG)', unit: 'gold', icon: '💰', jalur: 'rpg', packSize: 1000, pricePerPack: 10000, min: 1000, max: 100000 },
  gems: { key: 'gems', name: 'Gems RPG', unit: 'gems', icon: '💠', jalur: 'rpg', packSize: 10, pricePerPack: 10000, min: 10, max: 300 },
  tokens: { key: 'tokens', name: 'Tokens RPG', unit: 'tokens', icon: '🎟️', jalur: 'rpg', packSize: 100, pricePerPack: 10000, min: 100, max: 5000 },
  cash: { key: 'cash', name: 'Uang RPG (Cash)', unit: 'cash', icon: '💵', jalur: 'rpg', packSize: 100000, pricePerPack: 10000, min: 100000, max: 10000000 },
  affection: { key: 'affection', name: 'Affection (RPG Cinta)', unit: 'affection', icon: '💕', jalur: 'cinta', packSize: 100, pricePerPack: 10000, min: 100, max: 10000 }
}
function topups() {
  const t = loadTop('topups', null)
  if (t && typeof t === 'object') {
    if (!t.pending) t.pending = {}
    if (!Array.isArray(t.history)) t.history = []
    return t
  }
  const fresh = { pending: {}, history: [] }
  saveTop('topups', fresh)
  return fresh
}
function saveTopups(t) { saveTop('topups', t) }
function fmtNum(n) { return Number(n || 0).toLocaleString('id-ID') }

async function cmdApprovetopup(m, ctx, prefix) {
  const sock = getSock(ctx)
  const t = topups()
  const args = argList(m, ctx)
  if (args.length === 0) {
    const pending = Object.entries(t.pending).filter(([, o]) => o.status === 'pending')
    if (pending.length === 0) return m.reply('Tidak ada pesanan topup yang pending.')
    let txt = `pesanan topup pending — ${pending.length}\n`
    for (const [, o] of pending) {
      const it = TOPUP_ITEMS[o.type]
      const icon = o.type === 'rpgitem' ? '📦' : it?.icon || '▫️'
      const label = o.type === 'rpgitem' ? `${o.itemName} (${o.itemId}) x${o.qty}` : `${fmtNum(o.qty)} ${it?.unit || o.type}`
      txt += `\n• ${o.phoneNumber} (${o.name || 'Unknown'})\n  ${icon} ${label} — ${o.price}\n  Jalur: ${o.jalur || '?'} • Waktu: ${new Date(o.orderedAt).toLocaleString('id-ID')}\n`
    }
    txt += `\n📌 Approve: *${prefix}approvetopup <nomor>*\n💡 Tolak: *${prefix}approvetopup <nomor> tolak <alasan>*`
    return m.reply(txt)
  }
  const target = (args[0] || '').replace(/[^0-9]/g, '')
  if (target.length < 8) return m.reply(`Nomor tidak valid\n\n📌 Contoh: *${prefix}approvetopup 6281234567890*`)
  const jid = target + '@s.whatsapp.net'
  const order = t.pending[jid] || t.pending[target]
  if (!order || order.status !== 'pending') return m.reply(`Tidak ada pesanan pending dari *${target}*`)
  const isReject = ['tolak', 'batal', 'reject'].includes((args[1] || '').toLowerCase())
  const item = TOPUP_ITEMS[order.type]
  if (isReject) {
    const reason = args.slice(2).join(' ') || 'Pembayaran tidak terverifikasi'
    delete t.pending[jid]; delete t.pending[target]
    order.status = 'rejected'; order.rejectedAt = Date.now(); order.rejectedBy = m.sender; order.rejectReason = reason
    t.history.push(order); saveTopups(t)
    const rejLabel = order.type === 'rpgitem' ? `${order.itemName} x${order.qty}` : `${fmtNum(order.qty)} ${item?.unit || order.type}`
    try { await sock.sendMessage(jid, { text: `❌ *pesanan topup ditolak*\n\nItem: *${rejLabel}*\nAlasan: *${reason}*\n\nHubungi owner untuk info lebih lanjut.` }) } catch {}
    return m.reply(`Status: *ditolak*\nPesanan ${order.type} dari *${target}* ditolak`)
  }
  // Approve — terapkan sesuai jalur (hanya jalur yang ada di wabot)
  let applyNote = ''
  const user = ensureUser(jid)
  if (order.type === 'limit') {
    if (user.limit !== -1) user.limit = (user.limit ?? 10) + order.qty
    else applyNote = 'User unlimited (limit -1) — tidak ditambah'
  } else if (order.type === 'koin') {
    user.money = (user.money ?? 0) + order.qty
  } else if (order.type === 'diamond') {
    user.diamond = (user.diamond ?? 0) + order.qty
  } else if (order.type === 'harta' || order.type === 'gems' || order.type === 'tokens' || order.type === 'cash') {
    // Wabot tidak punya field gold/gems/tokens/cash terpisah — masuk sebagai money (koin RPG) dengan keterangan jalur.
    user.money = (user.money ?? 0) + order.qty
    applyNote = `Masuk sebagai money (wabot tidak punya field ${order.type} terpisah).`
  } else if (order.type === 'affection' || order.type === 'rpgitem') {
    return m.reply(`Tipe pesanan *${order.type}* tidak bisa diterapkan di wabot (tidak ada sistem ${order.type === 'affection' ? 'cinta/affection' : 'inventory item'} di sini).\n\nSilakan tolak pesanan ini atau hubungi pembeli untuk refund/penukaran.`)
  } else {
    return m.reply(`Tipe pesanan tidak dikenal: *${order.type}*`)
  }
  delete t.pending[jid]; delete t.pending[target]
  order.status = 'approved'; order.approvedAt = Date.now(); order.approvedBy = m.sender
  t.history.push(order)
  if (t.history.length > 200) t.history = t.history.slice(-200)
  saveTopups(t)
  const unitLabel = order.type === 'rpgitem' ? `${order.itemName} (x${order.qty})` : `${fmtNum(order.qty)} ${item?.unit || order.type}`
  try { await sock.sendMessage(jid, { text: `✅ *topup berhasil*\n\n+${unitLabel} sudah masuk ke akun kamu!\nTotal bayar: *${order.price}*\n\nTerima kasih sudah topup 🥳` }) } catch {}
  return m.reply(`Status: *berhasil*\nUser: *${order.phoneNumber}*\nItem: *+${unitLabel}*\nJalur: *${order.jalur || 'akun'}*\nHarga: *${order.price}*\n\n${applyNote || 'Item sudah masuk otomatis & user dinotif'}`)
}

function fmtLimit(num) {
  if (num === -1) return '∞ Unlimited'
  return String(num ?? 0).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}
async function cmdTopuplimit(m, ctx, prefix) {
  let targetJid = null
  if (m.quoted?.sender) targetJid = m.quoted.sender
  else if (Array.isArray(m.mentionedJid) && m.mentionedJid.length) targetJid = m.mentionedJid[0]
  else {
    const cand = argList(m, ctx).find(a => /\d{8,}/.test(a.replace(/[^0-9]/g, '')))
    if (cand) targetJid = cand.replace(/[^0-9]/g, '') + '@s.whatsapp.net'
  }
  if (!targetJid) {
    return m.reply(`Tag atau reply user yang mau ditambah limitnya.\n\nUsage: \`${prefix}topuplimit @tag <jumlah>\`\nContoh: \`${prefix}topuplimit @user 500\``)
  }
  const amount = parseInt(argList(m, ctx).find(a => /^-?\d+$/.test(a)) || '0', 10)
  if (!amount || amount < -1) {
    return m.reply(`Jumlah tidak valid!\n\nContoh: \`${prefix}topuplimit @user 500\``)
  }
  const user = ensureUser(targetJid)
  const before = user.limit ?? 10
  let after
  if (amount === -1) { user.limit = -1; after = -1 }
  else { after = (user.limit === -1 ? -1 : (user.limit ?? 10) + amount); if (after !== -1) user.limit = after }
  const targetName = targetJid.split('@')[0]
  let msg = `User: *${targetName}*\nSebelum: *${fmtLimit(before)}*\n`
  if (after === -1) msg += `Sesudah: *∞ Unlimited*\n`
  else msg += `Tambah: *+${fmtLimit(amount)}*\nSesudah: *${fmtLimit(after)}*\n`
  return m.reply(msg)
}

const config = {
  name: 'approvetopup',
  alias: ['topuplimit', 'ppr', 'topu'],
  category: 'owner',
  description: 'Kelola pesanan topup limit/koin (owner) + tambah limit user',
  usage: '.approvetopup [nomor] [tolak <alasan>] | .topuplimit @tag <jumlah>',
  isOwner: true
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ppr': 'approvetopup', 'topu': 'topuplimit' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  if (ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  if (cmd === 'approvetopup') return cmdApprovetopup(m, ctx, prefix)
  if (cmd === 'topuplimit') return cmdTopuplimit(m, ctx, prefix)
  return m.reply(`Perintah tidak dikenal.`)
}

handler.command = ['approvetopup', 'topuplimit', 'ppr', 'topu']
handler.help = ['approvetopup [nomor] [tolak <alasan>]', 'topuplimit @tag <jumlah>']
handler.tags = ['owner']

module.exports = handler