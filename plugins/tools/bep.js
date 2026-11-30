// Diadaptasi dari xorizn-bot src/plugins/tools/bep.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; rp/num dari lib/fx sumber + parseMoney dari lib/uitext
// sumber di-inline (target tidak punya keduanya).
// Command dipertahankan: bep, titikimpas, breakeven.
const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`
const num = (n, d = 2) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d })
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

let handler = async (m, { args, usedPrefix }) => {
  const [f, p, v] = args.map(parseMoney)
  if (![f, p, v].every((x) => x !== null) || p <= v) return m.reply(`Contoh: ${usedPrefix}bep 5jt 25rb 15rb\n(Harga jual harus lebih besar dari biaya variabel)`)
  const q = Math.ceil(f / (p - v))
  await m.reply(`⚖️ *BREAK EVEN POINT*\n\n▬ *Biaya tetap:* ${rp(f)}\n▬ *Harga jual / unit:* ${rp(p)}\n▬ *Biaya variabel / unit:* ${rp(v)}\n▬ *Margin / unit:* ${rp(p - v)} (${num(((p - v) / p) * 100, 1)}%)\n\n🎯 *BEP:* ${num(q, 0)} unit\n💰 *BEP (rupiah):* ${rp(q * p)}`)
}
handler.help = ['bep <biaya tetap> <harga jual> <biaya variabel>']
handler.tags = ['tools']
handler.command = /^(bep|titikimpas|breakeven|tit|brea)$/i

module.exports = handler
