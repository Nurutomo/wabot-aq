// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/uang.js
// Perubahan: lib/store sumber diganti global.db.data.uang (lowdb target); helper rp/parseAmount
// sumber (lib/game, lib/uitext) di-port inline; parseAmount sumber hanya dukung k/rb/jt dan
// membuang pemisah desimal ("2,5jt" jadi 25jt) — di sini dipakai parseMoney yang menangani
// desimal ("2,5jt" = 2.500.000) dan satuan m/t; kontrak engine dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`
const UNIT = { k: 1e3, rb: 1e3, ribu: 1e3, jt: 1e6, juta: 1e6, m: 1e9, miliar: 1e9, t: 1e12, triliun: 1e12 }
function parseMoney(raw) {
  let s = String(raw ?? '').toLowerCase().replace(/rp\.?/g, '').replace(/\s+/g, '')
  const m = s.match(/^([\d.,]+)(k|rb|ribu|jt|juta|m|miliar|t|triliun)?$/)
  if (!m) return null
  let n = m[1]
  if (/^\d{1,3}(\.\d{3})+$/.test(n)) n = n.replace(/\./g, '')
  else if (/^\d{1,3}(,\d{3})+$/.test(n)) n = n.replace(/,/g, '')
  else n = n.replace(',', '.')
  const v = Number(n) * (UNIT[m[2]] || 1)
  return Number.isFinite(v) && v >= 0 ? v : null
}
const MAX = 500
const monthKey = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(0, 7)
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
function dbUang() {
  if (!global.db) global.db = { data: {} }
  if (!global.db.data) global.db.data = {}
  if (!global.db.data.uang) global.db.data.uang = { users: {} }
  if (!global.db.data.uang.users) global.db.data.uang.users = {}
  return global.db.data.uang.users
}

let handler = async (m, { args, usedPrefix }) => {
  const users = dbUang()
  const items = (users[m.sender] = users[m.sender] || [])
  const sub = (((args || [])[0] || '')).toLowerCase()

  if (['keluar', 'masuk', 'out', 'in'].includes(sub)) {
    const amount = parseMoney((args || [])[1])
    if (!amount || amount < 1) return m.reply(`Format: ${usedPrefix}uang ${sub} <jumlah> <catatan>\nContoh: ${usedPrefix}uang ${sub} ${sub.startsWith('m') || sub === 'in' ? '5jt gaji' : '25rb makan siang'}`)
    if (items.length >= MAX) items.shift()
    const type = sub === 'masuk' || sub === 'in' ? 'in' : 'out'
    items.push({ type, amount, note: (args || []).slice(2).join(' ').slice(0, 80) || '-', at: Date.now() })
    return m.reply(`${type === 'in' ? '📥 Pemasukan' : '📤 Pengeluaran'} dicatat: ${rp(amount)} — ${items[items.length - 1].note}\nLihat ringkasan: ${usedPrefix}uang`)
  }

  if (sub === 'hapus' || sub === 'del') {
    const n = parseInt((args || [])[1], 10)
    const thisMonth = items.map((x, i) => ({ x, i })).filter(({ x }) => monthKey(x.at) === monthKey(Date.now()))
    if (!thisMonth[n - 1]) return m.reply(`Nomor tidak valid. Nomor ada di daftar ${usedPrefix}uang`)
    const [gone] = items.splice(thisMonth[n - 1].i, 1)
    return m.reply(`🗑️ Dihapus: ${gone.type === 'in' ? 'masuk' : 'keluar'} ${rp(gone.amount)} — ${gone.note}`)
  }

  // ringkasan bulan ini
  const key = monthKey(Date.now())
  const month = items.filter((x) => monthKey(x.at) === key)
  if (!month.length) return m.reply(`Belum ada catatan bulan ini.\n${usedPrefix}uang keluar 25rb makan siang\n${usedPrefix}uang masuk 5jt gaji`)
  const inn = month.filter((x) => x.type === 'in').reduce((a, b) => a + b.amount, 0)
  const out = month.filter((x) => x.type === 'out').reduce((a, b) => a + b.amount, 0)
  const [y, mo] = key.split('-').map(Number)
  const day = (t) => new Date(t).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' })
  m.reply(
    [
      `💰 *KEUANGAN ${BULAN[mo - 1].toUpperCase()} ${y}*`,
      '',
      `📥 Pemasukan : ${rp(inn)}`,
      `📤 Pengeluaran: ${rp(out)}`,
      `⚖️ Saldo      : ${inn - out < 0 ? '-' : ''}${rp(Math.abs(inn - out))}`,
      '',
      '*Transaksi terakhir*',
      ...month.slice(-8).map((x, i, a) => `${month.length - a.length + i + 1}. ${x.type === 'in' ? '📥' : '📤'} ${rp(x.amount)} • ${x.note} (${day(x.at)})`),
      '',
      `${usedPrefix}uang hapus <no> untuk menghapus`
    ].join('\n')
  )
}
handler.help = ['uang keluar <jumlah> <catatan> | masuk <jumlah> <catatan> | hapus <no>', 'keuangan keluar <jumlah> <catatan> | masuk <jumlah> <catatan> | hapus <no>', 'catatuang keluar <jumlah> <catatan> | masuk <jumlah> <catatan> | hapus <no>']
handler.tags = ['tools']
handler.command = /^(uang|keuangan|catatuang|keu|ctt)$/i

module.exports = handler
