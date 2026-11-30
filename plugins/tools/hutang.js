// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/hutang.js
// Perubahan: lib/store sumber diganti global.db.data.hutang (lowdb target); helper rp/parseMoney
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
function dbHutang() {
  if (!global.db) global.db = { data: {} }
  if (!global.db.data) global.db.data = {}
  if (!global.db.data.hutang) global.db.data.hutang = { users: {} }
  if (!global.db.data.hutang.users) global.db.data.hutang.users = {}
  return global.db.data.hutang.users
}

let handler = async (m, { args, usedPrefix }) => {
  const users = dbHutang()
  const L = (users[m.sender] = users[m.sender] || [])
  const sub = (((args || [])[0] || 'list')).toLowerCase()
  if (['pinjam', 'utang', 'piutang', 'hutang'].includes(sub) && (args || []).length >= 3) {
    const n = parseMoney((args || [])[2])
    const who = (args || [])[1]
    if (!n || n <= 0) return m.reply(`Contoh: ${usedPrefix}hutang pinjam Andi 50rb makan siang\n(${usedPrefix}hutang utang Budi 100rb → kamu yang berhutang)`)
    if (L.length >= 50) return m.reply('Catatan penuh (50). Lunasi dulu beberapa.')
    const type = sub === 'utang' || sub === 'hutang' ? 'owe' : 'lent'
    L.push({ who, n, note: (args || []).slice(3).join(' '), type, at: Date.now() })
    return m.reply(type === 'lent' ? `📒 Dicatat: *${who}* berhutang ${rp(n)} padamu.` : `📒 Dicatat: kamu berhutang ${rp(n)} ke *${who}*.`)
  }
  if (sub === 'lunas') {
    const i = parseInt((args || [])[1], 10) - 1
    if (!L[i]) return m.reply('Nomor tidak ada.')
    const [x] = L.splice(i, 1)
    return m.reply(`✅ Lunas: ${x.who} — ${rp(x.n)}`)
  }
  if (sub === 'reset') { users[m.sender] = []; return m.reply('Semua catatan dihapus.') }
  if (!L.length) return m.reply(`📒 *HUTANG-PIUTANG*\n\nBelum ada catatan.\n➥ ${usedPrefix}hutang pinjam Andi 50rb (Andi hutang ke kamu)\n➥ ${usedPrefix}hutang utang Budi 20rb (kamu hutang ke Budi)`)
  const lent = L.filter((x) => x.type === 'lent').reduce((a, b) => a + b.n, 0)
  const owe = L.filter((x) => x.type === 'owe').reduce((a, b) => a + b.n, 0)
  m.reply(`📒 *HUTANG-PIUTANG*\n\n▬ *Piutang (hakmu):* ${rp(lent)}\n▬ *Hutang (kewajibanmu):* ${rp(owe)}\n▬ *Neto:* ${rp(Math.abs(lent - owe))} ${lent >= owe ? '(kamu untung)' : '(kamu masih berhutang)'}\n\n${L.map((x, i) => `${i + 1}. ${x.type === 'lent' ? '⬅️' : '➡️'} ${x.who} • ${rp(x.n)}${x.note ? ` • ${x.note}` : ''}`).join('\n')}\n\n💡 ${usedPrefix}hutang lunas <no>`)
}
handler.help = ['hutang pinjam <nama> <jumlah> [ket] | utang <nama> <jumlah> [ket] | list | lunas <no>', 'piutang pinjam <nama> <jumlah> [ket] | utang <nama> <jumlah> [ket] | list | lunas <no>', 'utang pinjam <nama> <jumlah> [ket] | utang <nama> <jumlah> [ket] | list | lunas <no>']
handler.tags = ['tools']
handler.command = /^(hutang|piutang|utang|piu)$/i

module.exports = handler
