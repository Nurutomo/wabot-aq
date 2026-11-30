// Migrated from plugins-foreign/rara-rewrite/rara-otherB-beli2.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-beli2.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-beli2.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/market/buy2.js): Toko gaya minimarket: katalog [kategori], cari <q>, <kode> [qty] tambah ke keranjang, keranjang, hapus <kode> [qty], kosong, promo <kode>, checkout (buat invoice), metode, bayar <invoice> <metode>, cek <invoice>, riwayat, lacak <resi> <kurir>.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Katalog produk milik toko sumber (bukan di plugin); rewrite ini menyimpan katalog di DB bot + sub-command owner tambahproduk/hapusproduk/tambahpromo agar toko bisa diisi. Lacak resi butuh key BinderByte (baca env BINDERBYTE_API_KEY bila ada, tanpa key apa pun di kode); tanpa key, lacak menjawab perlu konfigurasi.

// Penyimpanan di global.db bot (lowdb, ditulis berkala oleh main.js); bila
// tidak ada (mis. smoke test), jatuh ke memori proses.
const MEM = (globalThis.__raraOtherB || (globalThis.__raraOtherB = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherB || typeof d.raraOtherB !== 'object') d.raraOtherB = {}
      return d.raraOtherB
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const axios = require('axios')

const config = {
  name: 'beli2',
  alias: ['beli2'],
  category: 'market',
  description: 'Toko: katalog, keranjang, checkout, invoice',
  usage: '.beli2 <katalog|cari|keranjang|checkout|bayar|cek>'
}
const KURIR = { jne: 'JNE', jnt: 'J&T', sicepat: 'SiCepat', anteraja: 'AnterAja', pos: 'POS Indonesia', ninja: 'Ninja Xpress' }
const METODE = ['QRIS', 'Transfer Bank', 'DANA', 'OVO', 'GoPay']

function shop() {
  const s = store()
  if (!s.shop2) s.shop2 = { products: {}, carts: {}, invoices: {}, promos: {} }
  return s.shop2
}
function products() { return Object.values(shop().products) }
function getProduct(code) { return shop().products[String(code || '').toUpperCase()] || null }
function cartOf(jid) {
  const sh = shop()
  if (!sh.carts[jid]) sh.carts[jid] = { items: [], promoCode: null }
  return sh.carts[jid]
}
function cartSubtotal(cart) {
  return cart.items.reduce((t, it) => t + (getProduct(it.code)?.price || 0) * it.qty, 0)
}
function cartDiscount(cart) {
  if (!cart.promoCode) return 0
  const pr = shop().promos[cart.promoCode.toUpperCase()]
  if (!pr || !pr.active) return 0
  const sub = cartSubtotal(cart)
  if (pr.type === 'percent') return Math.round(sub * pr.value / 100)
  return Math.min(pr.value, sub)
}
function newInvoiceId() { return 'INV' + Date.now().toString(36).toUpperCase() }

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const action = (args[0] || '').toLowerCase()
  const rest = args.slice(1)
  const sh = shop()
  const isOwner = !!(ctx.isOwner || ctx.isROwner)
  const help = '🛒 *Toko Beli2*\n\n' + p + 'beli2 katalog [kategori]\n' + p + 'beli2 cari <kata>\n' + p + 'beli2 <kode> [qty] — tambah ke keranjang\n' + p + 'beli2 keranjang • hapus <kode> • kosong\n' + p + 'beli2 promo <kode> • checkout • metode\n' + p + 'beli2 bayar <invoice> <metode> • cek <invoice>\n' + p + 'beli2 riwayat • lacak <resi> <kurir>'

  if (action === 'tambahproduk' || action === 'addproduk') {
    if (!isOwner) return m.reply('❌ Khusus owner.')
    const parts = rest.join(' ').split('|').map((x) => x.trim())
    if (parts.length < 3) return m.reply('❌ Format: ' + p + 'beli2 tambahproduk <kode>|<nama>|<harga>|<stok>|<kategori>|<deskripsi>')
    const [code, name, priceS, stockS, cat, desc] = parts
    const price = parseInt(priceS, 10)
    const stock = stockS === '-1' ? -1 : parseInt(stockS || '0', 10)
    if (!code || !name || !price || price <= 0) return m.reply('❌ Kode, nama, dan harga wajib benar.')
    sh.products[code.toUpperCase()] = { id: code.toUpperCase(), name, price, stock: isNaN(stock) ? 0 : stock, category: cat || 'umum', desc: desc || '' }
    saveDb()
    return m.reply('✅ Produk ditambah: ' + code.toUpperCase() + ' — ' + name + ' (' + fmtRp(price) + ')')
  }
  if (action === 'hapusproduk' || action === 'delproduk') {
    if (!isOwner) return m.reply('❌ Khusus owner.')
    const code = (rest[0] || '').toUpperCase()
    if (!sh.products[code]) return m.reply('❌ Produk ' + code + ' tidak ada.')
    delete sh.products[code]
    saveDb()
    return m.reply('🗑️ Produk ' + code + ' dihapus.')
  }
  if (action === 'tambahpromo' || action === 'addpromo') {
    if (!isOwner) return m.reply('❌ Khusus owner.')
    const parts = rest.join(' ').split('|').map((x) => x.trim())
    if (parts.length < 3) return m.reply('❌ Format: ' + p + 'beli2 tambahpromo <kode>|<percent|fixed>|<nilai>')
    const [code, type, valS] = parts
    const value = parseInt(valS, 10)
    if (!code || !['percent', 'fixed'].includes(type) || !value) return m.reply('❌ Format promo salah.')
    sh.promos[code.toUpperCase()] = { code: code.toUpperCase(), type, value, active: true }
    saveDb()
    return m.reply('✅ Promo ' + code.toUpperCase() + ' ditambah (' + type + ' ' + value + ').')
  }
  if (action === 'katalog' || action === 'list' || action === 'produk' || !action) {
    const cat = (rest[0] || '').toLowerCase()
    const list = products().filter((x) => !cat || cat === 'all' || x.category.toLowerCase() === cat)
    if (!list.length) return m.reply('🛒 *Katalog Toko*\n\nBelum ada produk' + (cat ? ' di kategori "' + cat + '"' : '') + '.\nOwner mengisi lewat: ' + p + 'beli2 tambahproduk <kode>|<nama>|<harga>|<stok>|<kategori>')
    let t = '🛒 *Katalog Toko*\n\n'
    for (const pr of list) {
      t += pr.id + ' — ' + pr.name + (pr.stock === 0 ? ' (Habis)' : '') + '\nHarga: ' + fmtRp(pr.price) + ' • Stok: ' + (pr.stock === -1 ? '∞' : pr.stock) + (pr.desc ? '\n' + pr.desc : '') + '\n\n'
    }
    t += 'Beli: ' + p + 'beli2 <kode> [qty]'
    return m.reply(t)
  }
  if (action === 'cari' || action === 'search') {
    const q = rest.join(' ').toLowerCase()
    if (!q) return m.reply('❌ Format: ' + p + 'beli2 cari <kata>')
    const list = products().filter((x) => (x.name + ' ' + x.id + ' ' + x.category).toLowerCase().includes(q))
    if (!list.length) return m.reply('🛒 Tidak ditemukan untuk "' + q + '".')
    let t = '🛒 *Hasil Cari: ' + q + '*\n\n'
    for (const pr of list) t += pr.id + ' — ' + pr.name + '\nHarga: ' + fmtRp(pr.price) + ' • Stok: ' + (pr.stock === -1 ? '∞' : pr.stock) + '\n\n'
    t += 'Beli: ' + p + 'beli2 <kode>'
    return m.reply(t)
  }
  if (action === 'keranjang' || action === 'cart' || action === 'ker') {
    const cart = cartOf(m.sender)
    if (!cart.items.length) return m.reply('🛒 Keranjang kosong.\n\nTambah: ' + p + 'beli2 <kode> [qty]\nKatalog: ' + p + 'beli2 katalog')
    let t = '🛒 *Keranjang*\n\n'
    for (const it of cart.items) {
      const pr = getProduct(it.code)
      t += it.code + ' — ' + (pr?.name || '?') + ' x' + it.qty + ' = ' + fmtRp((pr?.price || 0) * it.qty) + '\n'
    }
    const sub = cartSubtotal(cart)
    const disc = cartDiscount(cart)
    t += '\nSubtotal: ' + fmtRp(sub) + (disc ? '\nDiskon (' + cart.promoCode + '): -' + fmtRp(disc) : '') + '\n*Total: ' + fmtRp(sub - disc) + '*\n\nCheckout: ' + p + 'beli2 checkout'
    return m.reply(t)
  }
  if (action === 'hapus' || action === 'remove' || action === 'del') {
    const code = (rest[0] || '').toUpperCase()
    const qty = parseInt(rest[1] || '0', 10)
    const cart = cartOf(m.sender)
    const it = cart.items.find((x) => x.code === code)
    if (!it) return m.reply('❌ ' + code + ' tidak ada di keranjang.')
    if (qty > 0 && qty < it.qty) it.qty -= qty
    else cart.items = cart.items.filter((x) => x.code !== code)
    saveDb()
    return m.reply('🗑️ ' + code + ' dihapus dari keranjang.')
  }
  if (action === 'kosong' || action === 'clear') {
    sh.carts[m.sender] = { items: [], promoCode: null }
    saveDb()
    return m.reply('🛒 Keranjang dikosongkan.')
  }
  if (action === 'promo') {
    const code = (rest[0] || '').toUpperCase()
    const pr = sh.promos[code]
    if (!pr || !pr.active) return m.reply('❌ Kode promo tidak valid.')
    cartOf(m.sender).promoCode = code
    saveDb()
    return m.reply('✅ Promo ' + code + ' dipakai (' + pr.type + ' ' + pr.value + ').')
  }
  if (action === 'checkout' || action === 'co') {
    const cart = cartOf(m.sender)
    if (!cart.items.length) return m.reply('❌ Keranjang kosong.')
    for (const it of cart.items) {
      const pr = getProduct(it.code)
      if (!pr) return m.reply('❌ Produk ' + it.code + ' sudah tidak ada.')
      if (pr.stock !== -1 && pr.stock < it.qty) return m.reply('❌ Stok ' + pr.name + ' tidak cukup (sisa ' + pr.stock + ').')
    }
    const sub = cartSubtotal(cart)
    const disc = cartDiscount(cart)
    const total = sub - disc
    const id = newInvoiceId()
    sh.invoices[id] = { id, buyer: m.sender, items: cart.items.map((x) => ({ ...x })), subtotal: sub, discount: disc, total, promoCode: cart.promoCode, status: 'menunggu pembayaran', method: '', createdAt: Date.now() }
    for (const it of cart.items) {
      const pr = getProduct(it.code)
      if (pr && pr.stock !== -1) pr.stock -= it.qty
    }
    sh.carts[m.sender] = { items: [], promoCode: null }
    saveDb()
    return m.reply('🧾 *Invoice ' + id + '*\n\nTotal: *' + fmtRp(total) + '*\nStatus: MENUNGGU PEMBAYARAN\n\nPilih metode: ' + p + 'beli2 bayar ' + id + ' <metode>\nMetode: ' + METODE.join(', '))
  }
  if (action === 'metode' || action === 'payment' || action === 'method') {
    return m.reply('💳 *Metode Pembayaran*\n\n' + METODE.map((x) => '• ' + x).join('\n') + '\n\nBayar: ' + p + 'beli2 bayar <invoice> <metode>')
  }
  if (action === 'bayar' || action === 'pay') {
    const id = (rest[0] || '').toUpperCase()
    const method = rest.slice(1).join(' ')
    const inv = sh.invoices[id]
    if (!inv) return m.reply('❌ Invoice ' + id + ' tidak ditemukan.')
    if (inv.buyer !== m.sender && !isOwner) return m.reply('❌ Invoice ini bukan milikmu.')
    if (inv.status !== 'menunggu pembayaran') return m.reply('❌ Invoice sudah ' + inv.status + '.')
    if (!METODE.some((x) => x.toLowerCase() === method.toLowerCase())) return m.reply('❌ Metode tidak dikenal. Pilihan: ' + METODE.join(', '))
    inv.method = method
    inv.status = 'menunggu konfirmasi owner'
    saveDb()
    return m.reply('✅ Metode "' + method + '" dipilih untuk invoice ' + id + '.\nTotal: ' + fmtRp(inv.total) + '\n\nSilakan bayar lalu kirim bukti ke owner; owner mengonfirmasi dan pesanan diproses.')
  }
  if (action === 'cek' || action === 'status') {
    const id = (rest[0] || '').toUpperCase()
    const inv = sh.invoices[id]
    if (!inv) return m.reply('❌ Invoice ' + id + ' tidak ditemukan.')
    if (inv.buyer !== m.sender && !isOwner) return m.reply('❌ Invoice ini bukan milikmu.')
    return m.reply('🧾 *Invoice ' + id + '*\n\nTotal: ' + fmtRp(inv.total) + '\nStatus: ' + inv.status + '\nMetode: ' + (inv.method || '-') + '\nDibuat: ' + new Date(inv.createdAt).toLocaleString('id-ID'))
  }
  if (action === 'riwayat' || action === 'history') {
    const list = Object.values(sh.invoices).filter((x) => x.buyer === m.sender).sort((a, b) => b.createdAt - a.createdAt).slice(0, 10)
    if (!list.length) return m.reply('🧾 Belum ada riwayat pembelian.')
    let t = '🧾 *Riwayat Pembelian*\n\n'
    for (const inv of list) t += inv.id + ' — ' + fmtRp(inv.total) + ' • ' + inv.status + '\n'
    return m.reply(t)
  }
  if (action === 'lacak' || action === 'cekresi' || action === 'track') {
    const resi = rest[0] || ''
    const kurir = (rest[1] || '').toLowerCase()
    if (!resi || !KURIR[kurir]) return m.reply('❌ Format: ' + p + 'beli2 lacak <resi> <kurir>\nKurir: ' + Object.keys(KURIR).join(', '))
    const key = process.env.BINDERBYTE_API_KEY || ''
    if (!key) return m.reply('📦 *Lacak Resi*\n\nResi: ' + resi + ' (' + KURIR[kurir] + ')\n\nPelacakan otomatis butuh key BinderByte yang belum dikonfigurasi owner. Cek manual di situs kurir terkait.')
    try {
      const res = await axios.get('https://api.binderbyte.com/v1/track', { params: { api_key: key, courier: kurir, awb: resi }, timeout: 15000, validateStatus: () => true })
      const d = res.data?.data
      if (!d) return m.reply('📦 Resi tidak ditemukan atau API menolak (HTTP ' + res.status + ').')
      let t = '📦 *Lacak Resi ' + resi + '*\n\nKurir: ' + (d.summary?.courier || KURIR[kurir]) + '\nStatus: ' + (d.summary?.status || '-') + '\n'
      if (Array.isArray(d.history)) {
        for (const h of d.history.slice(-6)) t += '\n• ' + (h.desc || h.status || '') + ' — ' + (h.date || '')
      }
      return m.reply(t)
    } catch (e) {
      return m.reply('❌ Gagal melacak: ' + String(e?.message || e).slice(0, 150))
    }
  }
  if (action && !getProduct(action)) return m.reply(help)
  const code = (action || '').toUpperCase()
  const qty = parseInt(rest[0] || '1', 10) || 1
  const pr = getProduct(code)
  if (!pr) return m.reply(help)
  if (qty < 1) return m.reply('❌ Jumlah minimal 1.')
  if (pr.stock !== -1 && pr.stock < qty) return m.reply('❌ Stok ' + pr.name + ' tidak cukup (sisa ' + pr.stock + ').')
  const cart = cartOf(m.sender)
  const it = cart.items.find((x) => x.code === code)
  if (it) it.qty += qty
  else cart.items.push({ code, qty })
  saveDb()
  return m.reply('✅ ' + pr.name + ' x' + qty + ' masuk keranjang.\nLihat: ' + p + 'beli2 keranjang')
}

handler.command = ['beli2']
handler.help = ['beli2 katalog', 'beli2 <kode> [qty]', 'beli2 checkout']
handler.tags = ['market']
module.exports = handler