// Migrated from plugins-foreign/rara-rewrite/rara-otherB-buyharta.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-buyharta.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-buyharta.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/main/buyharta.js): Beli Harta Karun (Gold RPG) satuan: tanpa argumen tampilkan harga per paket + cara beli; .buyharta <jumlah> membuat pesanan pending (harga = jumlah/paket x Rp10.000, dibulatkan ke ribuan, min. Rp5.000); .buyharta batal membatalkan pesanan pending.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Referensi memakai QRIS + notifikasi owner + .approvetopup untuk pengiriman otomatis — ketiganya konfigurasi toko sumber dan tidak ada di bot ini; rewrite ini menyimpan pesanan pending + menampilkan harga, pembayaran dikonfirmasi manual ke owner. Harga paket mengikuti tabel toko sumber (perilaku).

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

const ITEM = { key: 'harta', name: 'Harta Karun (Gold RPG)', unit: 'gold', icon: '💰', packSize: 1000, pricePerPack: 10000, min: 1000, max: 100000 }
const CMD = 'buyharta'

function calcPrice(qty) {
  let num = (qty / ITEM.packSize) * ITEM.pricePerPack
  num = Math.max(5000, Math.ceil(num / 1000) * 1000)
  return num
}
function pendings() {
  const s = store()
  if (!s.topups) s.topups = { pending: {} }
  if (!s.topups.pending) s.topups.pending = {}
  return s.topups.pending
}

const config = {
  name: CMD,
  alias: [CMD, 'buyh'],
  category: 'main',
  description: 'Beli Harta Karun (Gold RPG) satuan',
  usage: '.' + CMD + ' <jumlah>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const pend = pendings()
  const mine = pend[m.sender]
  if ((args[0] || '').toLowerCase() === 'batal' || (args[0] || '').toLowerCase() === 'cancel') {
    if (!mine || mine.status !== 'pending' || mine.type !== ITEM.key) return m.reply('❌ Tidak ada pesanan *' + CMD + '* yang pending.')
    delete pend[m.sender]
    saveDb()
    return m.reply('✅ Pesanan dibatalkan.')
  }
  if (!args.length) {
    let t = ''
    if (mine && mine.status === 'pending') {
      t += '🕒 *Pesanan Pending*\nItem: ' + mine.name + '\nJumlah: ' + mine.qty.toLocaleString('id-ID') + ' ' + mine.unit + '\nHarga: ' + fmtRp(mine.price) + '\nBatalkan: ' + p + CMD + ' batal\n\n'
    }
    t += ITEM.icon + ' *Harga ' + ITEM.name + '*\n' + fmtRp(ITEM.pricePerPack) + ' per *' + ITEM.packSize.toLocaleString('id-ID') + ' ' + ITEM.unit + '*\nMinimal *' + ITEM.min.toLocaleString('id-ID') + '* — maksimal *' + ITEM.max.toLocaleString('id-ID') + '* sekali beli\n\n*Cara Beli*\nKetik: ' + p + CMD + ' <jumlah>\nContoh: ' + p + CMD + ' ' + ITEM.min + '\n\nPesanan tercatat sebagai pending; bayar & konfirmasi ke owner agar item dikirim.'
    return m.reply(t)
  }
  const qty = Number(args[0])
  if (!Number.isFinite(qty) || qty <= 0) return m.reply('❌ Jumlah tidak valid. Contoh: ' + p + CMD + ' ' + ITEM.min)
  if (qty < ITEM.min || qty > ITEM.max) return m.reply('❌ Jumlah harus ' + ITEM.min.toLocaleString('id-ID') + '–' + ITEM.max.toLocaleString('id-ID') + ' ' + ITEM.unit + ' sekali beli.')
  if (mine && mine.status === 'pending' && mine.type !== ITEM.key) return m.reply('❌ Masih ada pesanan *' + mine.name + '* yang pending. Selesaikan/batalkan dulu.')
  const price = calcPrice(qty)
  const orderId = 'RB' + Date.now().toString(36).toUpperCase()
  pend[m.sender] = { id: orderId, sender: m.sender, name: (m.pushName || '').trim() || 'Unknown', type: ITEM.key, itemName: ITEM.name, qty, unit: ITEM.unit, price, status: 'pending', createdAt: Date.now() }
  saveDb()
  return m.reply(ITEM.icon + ' *Pesanan dibuat*\n\nID: ' + orderId + '\nItem: ' + ITEM.name + '\nJumlah: ' + qty.toLocaleString('id-ID') + ' ' + ITEM.unit + '\nHarga: *' + fmtRp(price) + '*\nStatus: MENUNGGU PEMBAYARAN\n\nSilakan bayar lalu konfirmasi ke owner dengan ID pesanan di atas.\nBatalkan: ' + p + CMD + ' batal')
}

handler.command = [CMD, "buyh"]
handler.help = [CMD + ' <jumlah>']
handler.tags = ['main']
module.exports = handler