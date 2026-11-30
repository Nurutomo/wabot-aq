// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/tip.js
// Perubahan: helper rp/parseMoney sumber (lib/fx, lib/uitext) di-port inline; kontrak engine
// dipetakan ke kontrak target (m, { args, usedPrefix }).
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

let handler = async (m, { args, usedPrefix }) => {
  const b = parseMoney((args || [])[0])
  const tax = Number((args || [])[1] ?? 10)
  const sv = Number((args || [])[2] ?? 5)
  const n = Math.max(1, parseInt((args || [])[3], 10) || 1)
  if (!b || !(tax >= 0) || !(sv >= 0)) return m.reply(`Format: ${usedPrefix}tip <tagihan> [pajak%] [service%] [orang]\nContoh: ${usedPrefix}tip 250rb 10 5 4`)
  const t = b * (tax / 100)
  const s = b * (sv / 100)
  const tot = b + t + s
  m.reply(`🧾 *TAGIHAN RESTO*\n\n▬ *Subtotal:* ${rp(b)}\n▬ *Pajak ${tax}%:* ${rp(t)}\n▬ *Service ${sv}%:* ${rp(s)}\n▬ *Total:* ${rp(tot)}\n▬ *Dibagi ${n} orang:* ${rp(Math.ceil(tot / n))} / orang`)
}
handler.help = ['tip <tagihan> [pajak%] [service%] [orang]', 'servis <tagihan> [pajak%] [service%] [orang]', 'pajakresto <tagihan> [pajak%] [service%] [orang]']
handler.tags = ['tools']
handler.command = /^(tip|servis|pajakresto|paj)$/i

module.exports = handler
