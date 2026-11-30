// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/wishlist.js
// Perubahan: lib/store sumber diganti global.db.data.wishlist (lowdb target); helper rp/parseMoney
// sumber (lib/fx, lib/uitext) di-port inline; kontrak engine dipetakan ke kontrak target.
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
function dbWishlist() {
  if (!global.db) global.db = { data: {} }
  if (!global.db.data) global.db.data = {}
  if (!global.db.data.wishlist) global.db.data.wishlist = { users: {} }
  if (!global.db.data.wishlist.users) global.db.data.wishlist.users = {}
  return global.db.data.wishlist.users
}

let handler = async (m, { args, usedPrefix }) => {
  const users = dbWishlist()
  const L = (users[m.sender] = users[m.sender] || [])
  const sub = (((args || [])[0] || 'list')).toLowerCase()
  if (sub === 'add') {
    const p = parseMoney((args || [])[1])
    const name = (args || []).slice(2).join(' ').trim()
    if (!p || !name) return m.reply(`Contoh: ${usedPrefix}wishlist add 8jt Laptop baru`)
    if (L.length >= 30) return m.reply('Maksimal 30 item.')
    L.push({ name, p })
    return m.reply(`🛍️ Ditambahkan: *${name}* (${rp(p)})`)
  }
  if (sub === 'del') {
    const i = parseInt((args || [])[1], 10) - 1
    if (!L[i]) return m.reply('Nomor tidak ada.')
    const [x] = L.splice(i, 1)
    return m.reply(`🗑️ Dihapus: ${x.name}`)
  }
  if (!L.length) return m.reply(`🛍️ *WISHLIST*\n\nKosong. Tambah: ${usedPrefix}wishlist add 8jt Laptop baru`)
  const tot = L.reduce((a, b) => a + b.p, 0)
  m.reply(`🛍️ *WISHLIST*\n\n${L.map((x, i) => `${i + 1}. ${x.name} — ${rp(x.p)}`).join('\n')}\n\n▬ *Total:* ${rp(tot)}\n💡 Menabung ${rp(Math.ceil(tot / 12))}/bulan → tercapai dalam 1 tahun`)
}
handler.help = ['wishlist add <harga> <nama> | list | del <no>', 'keinginan add <harga> <nama> | list | del <no>', 'impian add <harga> <nama> | list | del <no>']
handler.tags = ['tools']
handler.command = /^(wishlist|keinginan|impian|wis|kei)$/i

module.exports = handler
