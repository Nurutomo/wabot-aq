// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-store-orders.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-store-orders.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-store-orders.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/toko.js + plugins/store/track.js):
// .tokobase3 — panel owner toko "base3": produk (add/edit/del/produk/cari),
// pesanan (pesanan/terima/tolak/kirim/selesai/delpesanan), kategori
// (add/del/list), config toko (setnama/setdesc/notif/autostok), status.
// Produk toko: {id, name, price, desc, category, stock(-1 unlimited), sold}.
// Pesanan toko: {id, productName, qty, total, buyerName, buyerJid, status
// pending/confirmed/rejected/shipped/done, note, createdAt}; terima/tolak/
// kirim/selesai memberi tahu buyer via DM bila buyerJid ada dan notif ON.
// .track — lacak pesanan toko (storeTransactions): <nomor_trx> untuk pembeli
// (hanya pesanan sendiri), list/pending/update/stats khusus owner. Alur
// status: pending -> paid -> processing -> shipped -> delivered -> completed
// (+ cancelled). Transaksi: {productName, productType, price, buyerJid,
// buyerNum, buyerName, status, createdAt, paidAt, processingAt, shippedAt,
// trackingNumber, courier, deliveredAt, completedAt, cancelledAt,
// cancelReason}. Pesanan dibuat oleh alur beli (.beli, bukan di batch ini);
// file ini membaca + mengelola data yang sudah ada.
// Penyimpanan: memori proses + cermin global.db settings (tokoStore,
// storeTransactions) bila tersedia. TIDAK menulis config.js.
const MEM = globalThis.__raraOwnerB_mem || (globalThis.__raraOwnerB_mem = new Map())
function clone(v) { try { return v === undefined ? v : JSON.parse(JSON.stringify(v)) } catch { return v } }
function dbSettings() { try { const d = globalThis.db?.data || globalThis.global?.db?.data; return d && d.settings && typeof d.settings === 'object' ? d.settings : null } catch { return null } }
function loadSetting(key, fallback) {
  if (MEM.has(key)) return MEM.get(key)
  const s = dbSettings()
  if (s && s[key] !== undefined) { const v = clone(s[key]); MEM.set(key, v); return v }
  const v = typeof fallback === 'function' ? fallback() : clone(fallback)
  MEM.set(key, v); return v
}
function saveSetting(key, value) { MEM.set(key, value); try { const s = dbSettings(); if (s) s[key] = value } catch {} }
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
function fmtRp(n) { const v = Number(n); return 'Rp ' + (Number.isFinite(v) ? v.toLocaleString('id-ID') : String(n ?? '-')) }
function fmtDate(iso) {
  if (!iso) return '-'
  try { return new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { return String(iso) }
}
function getTimeAgo(iso) {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000), hours = Math.floor(mins / 60), days = Math.floor(hours / 24)
  if (days > 0) return days + ' hari lalu'
  if (hours > 0) return hours + ' jam lalu'
  if (mins > 0) return mins + ' menit lalu'
  return 'baru saja'
}

// ── Toko base3 ──
function tokoStore() {
  const d = loadSetting('tokoStore', null)
  if (d && typeof d === 'object') {
    if (!Array.isArray(d.products)) d.products = []
    if (!Array.isArray(d.orders)) d.orders = []
    if (!Array.isArray(d.categories)) d.categories = ['Umum']
    if (!d.config) d.config = { storeName: 'Rara Store', storeDesc: '', autoNotify: true, autoReduceStock: true }
    return d
  }
  const fresh = { products: [], orders: [], categories: ['Umum'], config: { storeName: 'Rara Store', storeDesc: '', autoNotify: true, autoReduceStock: true } }
  saveSetting('tokoStore', fresh)
  return fresh
}
function saveToko(d) { saveSetting('tokoStore', d) }
const stockText = (s) => s === -1 ? 'Unlimited' : String(s)
function statusEmojiToko(s) {
  return { pending: 'Menunggu', confirmed: 'Diterima', rejected: 'Ditolak', shipped: 'Dikirim', done: 'Selesai' }[s] || s
}
async function notifyBuyer(m, ctx, order, status, note) {
  const d = tokoStore()
  if (!d.config.autoNotify) return
  if (!order.buyerJid) return
  const sock = getSock(ctx)
  if (!sock || typeof sock.sendMessage !== 'function') return
  const label = { confirmed: 'diterima', rejected: 'ditolak', shipped: 'dikirim', done: 'selesai' }[status] || status
  try {
    await sock.sendMessage(order.buyerJid, { text: `📦 *Update Pesanan ${order.id}*\n\nProduk: ${order.productName} (${order.qty}x)\nTotal: ${fmtRp(order.total)}\nStatus: *${label}*${note ? '\nCatatan: ' + note : ''}` })
  } catch {}
}

async function cmdTokobase3(m, ctx, prefix) {
  const args = argList(m, ctx)
  const action = (args[0] || '').toLowerCase()
  const d = tokoStore()
  if (action === 'add' || action === 'tambah') {
    const text = args.slice(1).join(' ').trim()
    const parts = text.split('|').map(s => s.trim())
    if (parts.length < 2) {
      return m.reply(`Format tambah produk:\n\n${prefix}tokobase3 add <nama>|<harga>|<deskripsi>|<kategori>|<stok>\n\nContoh:\n${prefix}tokobase3 add Voucher Game 50K|50000|Voucher game 50 ribu|Digital|unlimited\n${prefix}tokobase3 add Kaos Rara|85000|Kaos premium|Fashion|50\n\nStok: angka atau 'unlimited'\nKategori: opsional, default 'Umum'`)
    }
    const name = parts[0]
    const price = Number(parts[1])
    if (!name || !Number.isFinite(price) || price < 0) return m.reply(`Nama/harga tidak valid. Format: ${prefix}tokobase3 add <nama>|<harga>|<deskripsi>|<kategori>|<stok>`)
    const product = { id: 'TK' + Date.now().toString(36).toUpperCase(), name, price, desc: parts[2] || '', category: parts[3] || 'Umum', stock: (parts[4] || '0').toLowerCase() === 'unlimited' ? -1 : (parseInt(parts[4], 10) || 0), sold: 0, createdAt: new Date().toISOString() }
    d.products.push(product)
    if (!d.categories.includes(product.category)) d.categories.push(product.category)
    saveToko(d)
    return m.reply(`Produk ditambahkan\n\nID: ${product.id}\nNama: ${product.name}\nHarga: ${fmtRp(product.price)}\nKategori: ${product.category}\nStok: ${stockText(product.stock)}\nDeskripsi: ${product.desc || '-'}`)
  }
  if (action === 'edit' || action === 'ubah') {
    const id = args[1]
    if (!id) return m.reply(`Format: ${prefix}tokobase3 edit <id> nama=... harga=... stok=...`)
    const p = d.products.find(x => x.id === id)
    if (!p) return m.reply(`Produk tidak ditemukan: ${id}`)
    const text = args.slice(2).join(' ')
    const nameMatch = text.match(/nama=(.+?)(?=\s+\w+=|$)/)
    if (nameMatch) p.name = nameMatch[1].trim()
    const priceMatch = text.match(/harga=(\d+)/)
    if (priceMatch) p.price = Number(priceMatch[1])
    const descMatch = text.match(/desc=(.+?)(?=\s+\w+=|$)/)
    if (descMatch) p.desc = descMatch[1].trim()
    const stockMatch = text.match(/stok=(\d+|unlimited)/)
    if (stockMatch) p.stock = stockMatch[1] === 'unlimited' ? -1 : parseInt(stockMatch[1], 10)
    const catMatch = text.match(/kategori=(.+?)(?=\s+\w+=|$)/)
    if (catMatch) p.category = catMatch[1].trim()
    saveToko(d)
    return m.reply(`Produk diupdate\n\nID: ${p.id}\nNama: ${p.name}\nHarga: ${fmtRp(p.price)}\nKategori: ${p.category}\nStok: ${stockText(p.stock)}`)
  }
  if (action === 'del' || action === 'hapus' || action === 'delete') {
    const id = args[1]
    if (!id) return m.reply(`Format: ${prefix}tokobase3 del <id>`)
    const i = d.products.findIndex(x => x.id === id)
    if (i === -1) return m.reply(`Produk tidak ditemukan: ${id}`)
    d.products.splice(i, 1); saveToko(d)
    return m.reply(`Produk dihapus: ${id}`)
  }
  if (action === 'produk' || action === 'list') {
    const cat = args[1]
    const list = cat ? d.products.filter(p => (p.category || '').toLowerCase() === cat.toLowerCase()) : d.products
    if (list.length === 0) return m.reply(`Belum ada produk${cat ? ' di kategori ' + cat : ''}`)
    let txt = `*DAFTAR PRODUK*\n\n`
    for (const p of list) {
      txt += `${p.id}\n  ${p.name} — ${fmtRp(p.price)}\n  Stok: ${stockText(p.stock)} | Terjual: ${p.sold || 0} | ${p.category}\n`
      if (p.desc) txt += `  ${p.desc}\n`
      txt += `\n`
    }
    txt += `Total: ${list.length} produk`
    return m.reply(txt)
  }
  if (action === 'cari' || action === 'search') {
    const query = args.slice(1).join(' ').trim().toLowerCase()
    if (!query) return m.reply(`Format: ${prefix}tokobase3 cari <kata kunci>`)
    const results = d.products.filter(p => (p.name + ' ' + (p.desc || '') + ' ' + (p.category || '')).toLowerCase().includes(query))
    if (results.length === 0) return m.reply(`Tidak ditemukan produk untuk: ${query}`)
    let txt = `Hasil pencarian: ${query}\n\n`
    for (const p of results) txt += `${p.id} — ${p.name} (${fmtRp(p.price)})\n`
    return m.reply(txt)
  }
  if (action === 'pesanan' || action === 'order') {
    const filter = (args[1] || 'pending').toLowerCase()
    const list = filter === 'all' ? d.orders : d.orders.filter(o => o.status === filter)
    if (list.length === 0) return m.reply(`Tidak ada pesanan${filter !== 'all' ? ' dengan status ' + filter : ''}`)
    let txt = `*PESANAN — ${filter.toUpperCase()}*\n\n`
    for (const o of list) {
      txt += `${o.id}\n  ${o.productName} (${o.qty}x) = ${fmtRp(o.total)}\n  Buyer: ${o.buyerName}\n  Status: ${statusEmojiToko(o.status)}\n  ${fmtDate(o.createdAt)}\n`
      if (o.note) txt += `  Catatan: ${o.note}\n`
      txt += `\n`
    }
    txt += `Total: ${list.length} pesanan`
    return m.reply(txt)
  }
  const orderAction = { terima: 'confirmed', confirm: 'confirmed', tolak: 'rejected', reject: 'rejected', kirim: 'shipped', ship: 'shipped', selesai: 'done', done: 'done' }[action]
  if (orderAction) {
    const id = args[1]
    if (!id) return m.reply(`Format: ${prefix}tokobase3 ${action} <id>${action === 'terima' || action === 'confirm' ? ' [catatan]' : action === 'tolak' || action === 'reject' ? ' [alasan]' : action === 'kirim' || action === 'ship' ? ' [info pengiriman]' : ''}`)
    const o = d.orders.find(x => x.id === id)
    if (!o) return m.reply(`Pesanan tidak ditemukan: ${id}`)
    const note = args.slice(2).join(' ').trim()
    o.status = orderAction
    if (note) o.note = note
    saveToko(d)
    await notifyBuyer(m, ctx, o, orderAction, note)
    const label = { confirmed: 'Pesanan diterima', rejected: 'Pesanan ditolak', shipped: 'Pesanan dikirim', done: 'Pesanan selesai' }[orderAction]
    return m.reply(`${label}: ${id}\nProduk: ${o.productName} (${o.qty}x)\nTotal: ${fmtRp(o.total)}\nBuyer: ${o.buyerName}\nNotif otomatis terkirim ke buyer.`)
  }
  if (action === 'delpesanan' || action === 'delorder') {
    const id = args[1]
    if (!id) return m.reply(`Format: ${prefix}tokobase3 delpesanan <id>`)
    const i = d.orders.findIndex(x => x.id === id)
    if (i === -1) return m.reply(`Pesanan tidak ditemukan: ${id}`)
    d.orders.splice(i, 1); saveToko(d)
    return m.reply(`Pesanan dihapus: ${id}`)
  }
  if (action === 'kategori') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'add') {
      const name = args.slice(2).join(' ').trim()
      if (!name) return m.reply(`Format: ${prefix}tokobase3 kategori add <nama>`)
      if (d.categories.includes(name)) return m.reply(`Kategori sudah ada: ${name}`)
      d.categories.push(name); saveToko(d)
      return m.reply(`Kategori ditambah: ${name}`)
    }
    if (sub === 'del' || sub === 'remove') {
      const name = args.slice(2).join(' ').trim()
      if (!name) return m.reply(`Format: ${prefix}tokobase3 kategori del <nama>`)
      if (name.toLowerCase() === 'umum' || !d.categories.includes(name)) return m.reply(`Tidak bisa hapus kategori Umum atau tidak ditemukan: ${name}`)
      d.categories = d.categories.filter(c => c !== name); saveToko(d)
      return m.reply(`Kategori dihapus: ${name}`)
    }
    let txt = `*KATEGORI*\n\n`
    d.categories.forEach((c, i) => { txt += `${i + 1}. ${c}\n` })
    txt += `\nTambah: ${prefix}tokobase3 kategori add <nama>\nHapus: ${prefix}tokobase3 kategori del <nama>`
    return m.reply(txt)
  }
  if (action === 'setnama') {
    const name = args.slice(1).join(' ').trim()
    if (!name) return m.reply(`Format: ${prefix}tokobase3 setnama <nama toko>`)
    d.config.storeName = name; saveToko(d)
    return m.reply(`Nama toko diubah: ${name}`)
  }
  if (action === 'setdesc') {
    const desc = args.slice(1).join(' ').trim()
    if (!desc) return m.reply(`Format: ${prefix}tokobase3 setdesc <deskripsi>`)
    d.config.storeDesc = desc; saveToko(d)
    return m.reply(`Deskripsi toko diubah: ${desc}`)
  }
  if (action === 'notif') {
    const on = (args[1] || '').toLowerCase() === 'on'
    d.config.autoNotify = on; saveToko(d)
    return m.reply(`✅ Notif buyer: ${on ? 'ON' : 'OFF'}`)
  }
  if (action === 'autostok') {
    const on = (args[1] || '').toLowerCase() === 'on'
    d.config.autoReduceStock = on; saveToko(d)
    return m.reply(`✅ Auto-kurang stok: ${on ? 'ON' : 'OFF'}`)
  }
  if (action === 'status' || action === 'info' || !action) {
    const cfg = d.config
    const pendingCount = d.orders.filter(o => o.status === 'pending').length
    const confirmedCount = d.orders.filter(o => o.status === 'confirmed').length
    const doneCount = d.orders.filter(o => o.status === 'done').length
    let txt = `*rara store*\n\nNama: ${cfg.storeName || 'Rara Store'}\nDeskripsi: ${cfg.storeDesc || '-'}\nNotif Buyer: ${cfg.autoNotify ? 'ON' : 'OFF'}\nAuto Stok: ${cfg.autoReduceStock ? 'ON' : 'OFF'}\n\nProduk: ${d.products.length}\nKategori: ${d.categories.length}\nPesanan pending: ${pendingCount}\nPesanan diterima: ${confirmedCount}\nPesanan selesai: ${doneCount}\n\nPerintah:\n1. ${prefix}tokobase3 add <nama>|<harga>|<desc>|<kat>|<stok>\n2. ${prefix}tokobase3 edit <id> nama=... harga=...\n3. ${prefix}tokobase3 del <id>\n4. ${prefix}tokobase3 produk [kategori]\n5. ${prefix}tokobase3 cari <kata kunci>\n6. ${prefix}tokobase3 pesanan [pending/confirmed/done/all]\n7. ${prefix}tokobase3 terima <id> [catatan]\n8. ${prefix}tokobase3 tolak <id> [alasan]\n9. ${prefix}tokobase3 kirim <id> [info]\n10. ${prefix}tokobase3 selesai <id>\n11. ${prefix}tokobase3 kategori add/del <nama>\n12. ${prefix}tokobase3 setnama <nama toko>\n13. ${prefix}tokobase3 setdesc <deskripsi>\n14. ${prefix}tokobase3 notif on/off\n15. ${prefix}tokobase3 autostok on/off`
    return m.reply(txt)
  }
  return m.reply(`Perintah tidak dikenal. Ketik ${prefix}tokobase3 status untuk lihat semua perintah.`)
}

// ── Track ──
const VALID_STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'completed', 'cancelled']
const STATUS_EMOJI = { pending: '🕒', paid: '💰', processing: '🔄', shipped: '🚚', delivered: '📦', completed: '✅', cancelled: '❌' }
const STATUS_LABEL = { pending: 'Menunggu Pembayaran', paid: 'Pembayaran Diterima', processing: 'Sedang Diproses', shipped: 'Sedang Dikirim', delivered: 'Sampai Tujuan', completed: 'Selesai', cancelled: 'Dibatalkan' }
function transactions() { const t = loadSetting('storeTransactions', {}); return t && typeof t === 'object' ? t : {} }
function saveTransactions(t) { saveSetting('storeTransactions', t) }
function progressBar(status) {
  if (status === 'cancelled') return '~~DIBATALKAN~~'
  const idx = VALID_STATUSES.indexOf(status)
  const percent = idx === -1 ? 0 : Math.round((idx / (VALID_STATUSES.length - 2)) * 100)
  const filled = Math.round(percent / 12.5)
  return '▰'.repeat(filled) + '▱'.repeat(8 - filled) + ' ' + percent + '%'
}
async function trackOrder(m, trxId) {
  const txs = transactions()
  const trx = txs[trxId]
  if (!trx) {
    const mine = Object.entries(txs).filter(([, t]) => t.buyerJid === m.sender || (t.buyerNum && t.buyerNum === String(m.sender || '').split('@')[0]))
    if (!isOwnerPublic(m) && mine.length > 0) {
      let txt = `PESANAN KAMU\n\n`
      for (const [id, t] of mine) {
        txt += `${id} — ${STATUS_EMOJI[t.status] || '?'} ${STATUS_LABEL[t.status] || t.status}\n${t.productName} — ${fmtRp(t.price)}\n${getTimeAgo(t.createdAt)}\n\n`
      }
      txt += `Ketik ${'.'}track <nomor_trx> buat lihat detail.`
      return m.reply(txt)
    }
    return m.reply(`Pesanan ${trxId} tidak ditemukan.\n\nPastikan nomor transaksi benar. Nomor transaksi didapat saat kamu .beli <produk>.`)
  }
  if (!isOwnerPublic(m)) {
    const buyerNum = String(m.sender || '').split('@')[0]
    const trxBuyerNum = trx.buyerJid?.split('@')[0] || trx.buyerNum
    if (trxBuyerNum && trxBuyerNum !== buyerNum) {
      return m.reply(`Pesanan ${trxId} tidak ditemukan.\n\nKamu cuma bisa lacak pesanan milikmu sendiri.`)
    }
  }
  let txt = `LACAK PESANAN\n\nNomor TRX: ${trxId}\nStatus: ${STATUS_EMOJI[trx.status] || '?'} ${STATUS_LABEL[trx.status] || trx.status}\nProgress:\n${progressBar(trx.status)}\n\nDetail Pesanan:\nProduk: ${trx.productName}\nTipe: ${trx.productType === 'fisik' ? 'Fisik' : 'Digital'}\nHarga: ${fmtRp(trx.price)}\n\nInfo Pembeli:\nNama: ${trx.buyerName || '-'}\nNomor: ${trx.buyerJid?.split('@')[0] || trx.buyerNum || '-'}\n\nTimeline:\n1. ${STATUS_EMOJI.pending} Dibuat: ${fmtDate(trx.createdAt)} (${getTimeAgo(trx.createdAt)})\n`
  if (trx.paidAt) txt += `2. ${STATUS_EMOJI.paid} Dibayar: ${fmtDate(trx.paidAt)}\n`
  if (trx.processingAt) txt += `3. ${STATUS_EMOJI.processing} Diproses: ${fmtDate(trx.processingAt)}\n`
  if (trx.shippedAt) {
    txt += `4. ${STATUS_EMOJI.shipped} Dikirim: ${fmtDate(trx.shippedAt)}\n`
    if (trx.trackingNumber) txt += `   No. Resi: ${trx.trackingNumber}\n`
    if (trx.courier) txt += `   Kurir: ${trx.courier}\n`
  }
  if (trx.deliveredAt) txt += `5. ${STATUS_EMOJI.delivered} Sampai: ${fmtDate(trx.deliveredAt)}\n`
  if (trx.completedAt) txt += `6. ${STATUS_EMOJI.completed} Selesai: ${fmtDate(trx.completedAt)}\n`
  if (trx.cancelledAt) {
    txt += `   ${STATUS_EMOJI.cancelled} Dibatalkan: ${fmtDate(trx.cancelledAt)}\n`
    if (trx.cancelReason) txt += `   Alasan: ${trx.cancelReason}\n`
  }
  txt += `\n`
  if (trx.status === 'pending') txt += 'Menunggu pembayaran. Transfer ke metode yang tersedia lalu kirim bukti ke admin.'
  else if (trx.status === 'paid') txt += 'Pembayaran diterima! Pesanan sedang disiapkan.'
  else if (trx.status === 'processing') txt += 'Pesanan sedang diproses oleh admin.'
  else if (trx.status === 'shipped') txt += 'Pesanan sedang dikirim. Cek no. resi di atas.'
  else if (trx.status === 'delivered') txt += 'Pesanan sampai tujuan! Konfirmasi ke admin kalau sudah diterima.'
  else if (trx.status === 'completed') txt += 'Pesanan selesai. Terima kasih sudah berbelanja!'
  else if (trx.status === 'cancelled') txt += 'Pesanan dibatalkan.'
  return m.reply(txt)
}
function isOwnerPublic(m) { return m.isOwner === true || m.isROwner === true }
async function cmdTrack(m, ctx, prefix) {
  const args = argList(m, ctx).map(a => a.toLowerCase())
  const subCmd = args[0] || ''
  const rawArgs = argList(m, ctx)
  if (subCmd === 'list') {
    if (ownerDenied(m, ctx)) return m.reply('Perintah ini khusus owner.')
    const txs = transactions()
    const all = Object.entries(txs)
    if (all.length === 0) return m.reply('Belum ada pesanan.')
    all.sort((a, b) => new Date(b[1].createdAt) - new Date(a[1].createdAt))
    let txt = `SEMUA PESANAN (${all.length} total)\n\n`
    for (const [id, t] of all.slice(0, 20)) {
      txt += `${id} ${STATUS_EMOJI[t.status] || '?'} ${STATUS_LABEL[t.status] || t.status}\n${t.productType === 'fisik' ? '📦' : '🔑'} ${t.productName} — ${fmtRp(t.price)}\n👤 ${t.buyerName || '-'} | ${getTimeAgo(t.createdAt)}\n\n`
    }
    if (all.length > 20) txt += `...dan ${all.length - 20} pesanan lainnya.\n\n`
    txt += `Update status: ${prefix}track update <trx> <status>\nStatus: pending, paid, processing, shipped, delivered, completed, cancelled`
    return m.reply(txt)
  }
  if (subCmd === 'pending') {
    if (ownerDenied(m, ctx)) return m.reply('Perintah ini khusus owner.')
    const txs = transactions()
    const pending = Object.entries(txs).filter(([, t]) => ['pending', 'paid', 'processing', 'shipped', 'delivered'].includes(t.status))
    if (pending.length === 0) return m.reply('Tidak ada pesanan pending.')
    let txt = `PESANAN PENDING (${pending.length})\n\n`
    for (const [id, t] of pending.slice(0, 20)) txt += `${id} — ${STATUS_EMOJI[t.status] || '?'} ${STATUS_LABEL[t.status] || t.status}\n${t.productName} — ${fmtRp(t.price)}\n👤 ${t.buyerName || '-'} | ${getTimeAgo(t.createdAt)}\n\n`
    return m.reply(txt)
  }
  if (subCmd === 'update') {
    if (ownerDenied(m, ctx)) return m.reply('Perintah ini khusus owner.')
    const trxId = (rawArgs[1] || '').toUpperCase()
    const status = (rawArgs[2] || '').toLowerCase()
    const txs = transactions()
    if (!trxId || !txs[trxId]) return m.reply(`Pesanan ${trxId || '(kosong)'} tidak ditemukan.\n\nFormat: ${prefix}track update <trx> <status>`)
    if (!VALID_STATUSES.includes(status)) return m.reply(`Status tidak valid: ${status}\n\nStatus: ${VALID_STATUSES.join(', ')}`)
    const t = txs[trxId]
    t.status = status
    const stamp = { paid: 'paidAt', processing: 'processingAt', shipped: 'shippedAt', delivered: 'deliveredAt', completed: 'completedAt', cancelled: 'cancelledAt' }[status]
    if (stamp) t[stamp] = new Date().toISOString()
    if (status === 'cancelled' && rawArgs[3]) t.cancelReason = rawArgs.slice(3).join(' ')
    saveTransactions(txs)
    return m.reply(`✅ Pesanan ${trxId} diupdate ke *${STATUS_LABEL[status]}* (${status}).`)
  }
  if (subCmd === 'stats') {
    if (ownerDenied(m, ctx)) return m.reply('Perintah ini khusus owner.')
    const txs = transactions()
    const all = Object.values(txs)
    const byStatus = {}
    let revenue = 0
    for (const t of all) {
      byStatus[t.status] = (byStatus[t.status] || 0) + 1
      if (t.status !== 'cancelled') revenue += Number(t.price) || 0
    }
    let txt = `📊 *STATISTIK PESANAN*\n\nTotal pesanan: ${all.length}\nEstimasi omzet (non-batal): ${fmtRp(revenue)}\n\n`
    for (const s of VALID_STATUSES) if (byStatus[s]) txt += `${STATUS_EMOJI[s]} ${STATUS_LABEL[s]}: ${byStatus[s]}\n`
    return m.reply(txt)
  }
  const trxId = (rawArgs[0] || '').toUpperCase().replace(/\s+/g, '')
  if (!trxId) {
    return m.reply(`LACAK PESANAN\n\nCek status pesanan kamu dengan nomor transaksi.\n\nCara pakai:\n1. ${prefix}track <nomor_trx> — Lacak 1 pesanan\n2. ${prefix}track list — Lihat semua pesanan (owner)\n3. ${prefix}track pending — Lihat pesanan pending (owner)\n4. ${prefix}track update <trx> <status> — Update status (owner)\n5. ${prefix}track stats — Statistik pesanan (owner)\n\nStatus pesanan:\npending -> paid -> processing -> shipped -> delivered -> completed\n\nContoh: ${prefix}track TRX-001\n\nNomor transaksi didapat saat kamu .beli <produk>`)
  }
  return trackOrder(m, trxId)
}

const config = {
  name: 'tokobase3',
  alias: ['track', 'tkb'],
  category: 'owner',
  description: 'Panel toko base3 (owner) + lacak pesanan (track)',
  usage: '.tokobase3 <perintah> | .track <nomor_trx>',
  isOwner: true
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'tkb': 'tokobase3' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  if (cmd === 'tokobase3') {
    if (ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
    return cmdTokobase3(m, ctx, prefix)
  }
  if (cmd === 'track') return cmdTrack(m, ctx, prefix)
  return m.reply(`Perintah tidak dikenal.`)
}

handler.command = ['tokobase3', 'track', 'tkb']
handler.help = ['tokobase3 <perintah>', 'track <nomor_trx>', 'track list', 'track update <trx> <status>', 'track stats']
handler.tags = ['owner']

module.exports = handler