// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-toko.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-toko.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-toko.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: toko2 (plugins/market/toko2.js) — toko sederhana di
// chat: tambah/list/kategori/cari produk, ubah stok, edit, hapus, invoice &
// status pesanan (confirm/done/cancel), promo/diskon, seed contoh produk.
// Foto produk diunggah ke tmpfiles.org (publik, tanpa key) sebagai pengganti
// catbox ber-key pada referensi; lacak resi butuh key binderbyte sehingga
// .toko2 resi/track hanya memberi tahu cara mengaktifkan (tanpa key palsu).
// State di global.db bot (fallback memori). Ditulis dari nol.
const MEM = (globalThis.__raraOtherTools || (globalThis.__raraOtherTools = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherTools || typeof d.raraOtherTools !== 'object') d.raraOtherTools = {}
      return d.raraOtherTools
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
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const phone = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')
const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
async function getMedia(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') { try { const b = await q.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  if (typeof m.download === 'function') { try { const b = await m.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  return null
}
async function uploadTmp(buf, filename) {
  const form = new FormData()
  form.append('file', new Blob([buf], { type: 'application/octet-stream' }), filename || 'file.jpg')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 60000)
  try {
    const res = await fetch('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: form, signal: ctrl.signal })
    const j = await res.json().catch(() => null)
    return j?.data?.url || null
  } finally { clearTimeout(timer) }
}

const config = {
  name: 'toko2',
  alias: ['toko2'],
  category: 'other',
  description: 'Toko di chat: produk, stok, invoice, promo',
  usage: '.toko2 add <nama|harga|stok> | .toko2 list | .toko2 cari <q> | .toko2 stok <kode> <jml> | .toko2 del <kode> | .toko2 edit <kode> <nama|harga|stok> | .toko2 invoice <kode> <jml> | .toko2 invoices | .toko2 confirm|done|cancel <id> | .toko2 promo <kode> <diskon%> | .toko2 kategori | .toko2 seed'
}
function nextCode(box) { return 'P' + String(box.seq + 1).padStart(3, '0') }

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = esc(ctx.text ?? '')
  const s = store()
  if (!s.toko2) s.toko2 = { products: [], invoices: [], seq: 0, invSeq: 0 }
  const box = s.toko2
  const [subRaw, ...restArr] = text.split(' ')
  const sub = (subRaw || '').toLowerCase()
  const arg = esc(restArr.join(' '))
  const HELP = '🛍️ *TOKO2*\n\n'
    + p + 'toko2 add <nama|harga|stok> — tambah produk (reply/kirim foto untuk gambar)\n'
    + p + 'toko2 list [kategori] — daftar produk\n'
    + p + 'toko2 kategori — daftar kategori\n'
    + p + 'toko2 cari <query> — cari produk\n'
    + p + 'toko2 stok <kode> <jumlah> — ubah stok\n'
    + p + 'toko2 edit <kode> <nama|harga|stok> — edit produk\n'
    + p + 'toko2 del <kode> — hapus produk\n'
    + p + 'toko2 invoice <kode> <jumlah> — buat pesanan\n'
    + p + 'toko2 invoices — daftar pesanan\n'
    + p + 'toko2 confirm|done|cancel <id> — ubah status pesanan\n'
    + p + 'toko2 promo <kode> <diskon%> — atur diskon\n'
    + p + 'toko2 seed — isi contoh produk'

  if (!sub || sub === 'help' || sub === 'menu') return m.reply(HELP)

  if (sub === 'add' || sub === 'tambah') {
    const parts = arg.split('|').map((x) => esc(x))
    const [name, priceRaw, stockRaw] = parts
    if (!name || !priceRaw) return m.reply('🛍️ *Toko2*\n\nMinimal: nama|harga|stok\n\nContoh: ' + p + 'toko2 add Kopi Gula Aren|15000|20')
    const price = Number(priceRaw)
    if (!name || isNaN(price) || price < 0) return m.reply('🛍️ *Toko2*\n\nNama & harga harus valid.')
    const stock = stockRaw === undefined || stockRaw === '' ? -1 : Number(stockRaw)
    if (isNaN(stock) || stock < -1) return m.reply('🛍️ *Toko2*\n\nStok harus angka (-1 = unlimited).')
    let image = null
    const media = await getMedia(m)
    if (media) { try { image = await uploadTmp(media, 'produk.jpg') } catch {} }
    const code = nextCode(box)
    box.seq++
    box.products.push({ id: code, name, price, stock, image, promo: 0, createdAt: Date.now() })
    saveDb()
    return m.reply('🛍️ *Produk ditambahkan*\n\nKode: ' + code + '\nNama: ' + name + '\nHarga: ' + fmtRp(price) + '\nStok: ' + (stock === -1 ? 'Unlimited' : stock) + (image ? '\nFoto: ' + image : ''))
  }

  if (sub === 'list' || sub === 'produk') {
    const cat = arg.toLowerCase()
    const list = cat ? box.products.filter((x) => x.name.toLowerCase().includes(cat)) : box.products
    if (!list.length) return m.reply('🛍️ Belum ada produk' + (cat ? ' di kategori ' + cat : '') + '.')
    const lines = list.map((x) => {
      const final = x.promo ? Math.round(x.price * (100 - x.promo) / 100) : x.price
      return x.id + ' • ' + x.name + '\n   ' + (x.promo ? '~' + fmtRp(x.price) + '~ → ' : '') + fmtRp(final) + ' • Stok: ' + (x.stock === -1 ? '∞' : x.stock) + (x.promo ? ' • Diskon ' + x.promo + '%' : '')
    })
    return m.reply('🛍️ *DAFTAR PRODUK*\n\n' + lines.join('\n'))
  }

  if (sub === 'kategori' || sub === 'categories') {
    if (!box.products.length) return m.reply('🛍️ Belum ada kategori.')
    const cats = [...new Set(box.products.map((x) => x.name.split(' ')[0]))]
    return m.reply('🛍️ *KATEGORI*\n\n' + cats.join('\n'))
  }

  if (sub === 'cari' || sub === 'search') {
    if (!arg) return m.reply('🛍️ Format: ' + p + 'toko2 cari <query>')
    const results = box.products.filter((x) => x.name.toLowerCase().includes(arg.toLowerCase()))
    if (!results.length) return m.reply('🛍️ Tidak ditemukan untuk: ' + arg)
    const lines = results.map((x) => x.id + ' • ' + x.name + ' — ' + fmtRp(x.price))
    return m.reply('🛍️ *HASIL CARI*\n\n' + lines.join('\n'))
  }

  if (sub === 'stok' || sub === 'stock') {
    const [kode, jmlRaw] = arg.split(/\s+/)
    if (!kode || jmlRaw === undefined) return m.reply('🛍️ Format: ' + p + 'toko2 stok <kode> <jumlah>')
    const jumlah = Number(jmlRaw)
    if (isNaN(jumlah)) return m.reply('🛍️ Jumlah harus angka.')
    const product = box.products.find((x) => x.id.toLowerCase() === kode.toLowerCase())
    if (!product) return m.reply('🛍️ Produk tidak ditemukan.')
    product.stock = jumlah
    saveDb()
    return m.reply('🛍️ *Stok diubah*\n\n' + product.name + ' (' + product.id + ')\nStok baru: ' + (jumlah === -1 ? 'Unlimited' : jumlah))
  }

  if (sub === 'del' || sub === 'hapus') {
    const kode = arg.split(/\s+/)[0]
    if (!kode) return m.reply('🛍️ Format: ' + p + 'toko2 del <kode>')
    const idx = box.products.findIndex((x) => x.id.toLowerCase() === kode.toLowerCase())
    if (idx < 0) return m.reply('🛍️ Produk tidak ditemukan.')
    const [gone] = box.products.splice(idx, 1)
    saveDb()
    return m.reply('🛍️ Produk dihapus: ' + gone.name + ' (' + gone.id + ')')
  }

  if (sub === 'edit' || sub === 'ubah') {
    const [kode, rest] = [arg.split(/\s+/)[0], arg.split(/\s+/).slice(1).join(' ')]
    const product = box.products.find((x) => x.id.toLowerCase() === String(kode || '').toLowerCase())
    if (!product) return m.reply('🛍️ Format: ' + p + 'toko2 edit <kode> <nama|harga|stok>')
    const parts = rest.split('|').map((x) => esc(x))
    if (parts[0]) product.name = parts[0]
    if (parts[1] !== undefined && parts[1] !== '') { const pr = Number(parts[1]); if (!isNaN(pr) && pr >= 0) product.price = pr }
    if (parts[2] !== undefined && parts[2] !== '') { const st = Number(parts[2]); if (!isNaN(st) && st >= -1) product.stock = st }
    saveDb()
    return m.reply('🛍️ *Produk diubah*\n\n' + product.id + ' • ' + product.name + '\nHarga: ' + fmtRp(product.price) + ' • Stok: ' + (product.stock === -1 ? '∞' : product.stock))
  }

  if (sub === 'invoice') {
    const [kode, jmlRaw] = arg.split(/\s+/)
    const jumlah = Number(jmlRaw || 1)
    const product = box.products.find((x) => x.id.toLowerCase() === String(kode || '').toLowerCase())
    if (!product) return m.reply('🛍️ Format: ' + p + 'toko2 invoice <kode> <jumlah>')
    if (isNaN(jumlah) || jumlah < 1) return m.reply('🛍️ Jumlah harus angka >= 1.')
    if (product.stock !== -1 && product.stock < jumlah) return m.reply('🛍️ Stok tidak cukup. Sisa: ' + product.stock)
    const unit = product.promo ? Math.round(product.price * (100 - product.promo) / 100) : product.price
    const total = unit * jumlah
    if (product.stock !== -1) product.stock -= jumlah
    box.invSeq++
    const inv = { id: 'INV' + String(box.invSeq).padStart(3, '0'), buyer: m.sender, productId: product.id, name: product.name, qty: jumlah, unit, total, status: 'pending', createdAt: Date.now() }
    box.invoices.push(inv)
    saveDb()
    return m.reply('🧾 *INVOICE ' + inv.id + '*\n\nProduk: ' + product.name + '\nJumlah: ' + jumlah + ' x ' + fmtRp(unit) + '\nTotal: *' + fmtRp(total) + '*\nStatus: pending\nPembeli: @' + phone(m.sender), { mentions: [m.sender] })
  }

  if (sub === 'invoices' || sub === 'pesanan') {
    if (!box.invoices.length) return m.reply('🛍️ Belum ada pesanan.')
    const lines = box.invoices.slice(-10).reverse().map((i) => i.id + ' • ' + i.name + ' x' + i.qty + ' — ' + fmtRp(i.total) + ' [' + i.status + ']')
    return m.reply('🧾 *DAFTAR PESANAN*\n\n' + lines.join('\n'))
  }

  if (sub === 'confirm' || sub === 'konfirmasi' || sub === 'done' || sub === 'selesai' || sub === 'cancel' || sub === 'batal') {
    const id = arg.split(/\s+/)[0]
    const inv = box.invoices.find((x) => x.id.toLowerCase() === String(id || '').toLowerCase())
    if (!inv) return m.reply('🛍️ Format: ' + p + 'toko2 ' + sub + ' <id invoice>')
    inv.status = sub === 'confirm' || sub === 'konfirmasi' ? 'confirmed' : sub === 'done' || sub === 'selesai' ? 'done' : 'cancelled'
    if (inv.status === 'cancelled') {
      const product = box.products.find((x) => x.id === inv.productId)
      if (product && product.stock !== -1) product.stock += inv.qty
    }
    saveDb()
    return m.reply('🧾 Invoice ' + inv.id + ' → status: *' + inv.status + '*')
  }

  if (sub === 'promo' || sub === 'diskon') {
    const [kode, discRaw] = arg.split(/\s+/)
    const disc = Number(discRaw)
    const product = box.products.find((x) => x.id.toLowerCase() === String(kode || '').toLowerCase())
    if (!product || isNaN(disc) || disc < 0 || disc > 90) return m.reply('🛍️ Format: ' + p + 'toko2 promo <kode> <diskon 0-90>')
    product.promo = disc
    saveDb()
    return m.reply('🛍️ Promo ' + product.name + ': diskon ' + disc + '%\nHarga baru: ' + fmtRp(Math.round(product.price * (100 - disc) / 100)))
  }

  if (sub === 'resi' || sub === 'kirimresi' || sub === 'track' || sub === 'cekresi') {
    return m.reply('📦 *Lacak Resi*\n\nFitur ini butuh API key BinderByte yang belum diset di bot ini.\nOwner bisa mengaktifkan nanti dengan key sendiri — tanpa key, lacak resi tidak bisa dipakai.')
  }

  if (sub === 'seed' || sub === 'isi') {
    const samples = [
      ['Kopi Gula Aren', 15000, 20], ['Teh Melati', 8000, 30], ['Keripik Singkong Balado', 12000, 15],
      ['Madu Hutan 250ml', 85000, 10], ['Kaos Polos Hitam', 45000, 25]
    ]
    for (const [name, price, stock] of samples) {
      box.seq++
      box.products.push({ id: 'P' + String(box.seq).padStart(3, '0'), name, price, stock, image: null, promo: 0, createdAt: Date.now() })
    }
    saveDb()
    return m.reply('🛍️ 5 produk contoh ditambahkan. Lihat dengan ' + p + 'toko2 list')
  }

  return m.reply(HELP)
}

handler.command = ['toko2']
handler.help = ['toko2 add <nama|harga|stok>', 'toko2 list', 'toko2 cari <query>', 'toko2 invoice <kode> <jml>', 'toko2 promo <kode> <%>']
handler.tags = ['other']
module.exports = handler