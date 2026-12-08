// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/takaran.js
// Perubahan: kontrak engine xorizn dipetakan ke kontrak target (m, { args, usedPrefix }); logika sama.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const V = { tsp: 4.92892, sdt: 5, tbsp: 14.7868, sdm: 15, cup: 240, gelas: 200, ml: 1, l: 1000, liter: 1000, floz: 29.5735 }
const W = { g: 1, gr: 1, kg: 1000, oz: 28.3495, lb: 453.592, ons: 100 }

let handler = async (m, { args, usedPrefix }) => {
  const n = Number(String((args || [])[0] || '').replace(',', '.'))
  const from = ((args || [])[1] || '').toLowerCase()
  const to = ((args || [])[(args || []).length - 1] || '').toLowerCase()
  const tbl = V[from] && V[to] ? V : W[from] && W[to] ? W : null
  if (!(n >= 0) || !tbl || (args || []).length < 3) return m.reply(`Volume: ${Object.keys(V).join(', ')}\nBerat: ${Object.keys(W).join(', ')}\nContoh: ${usedPrefix}takaran 2 cup ke ml\nContoh: ${usedPrefix}takaran 500 g ke oz`)
  const v = (n * tbl[from]) / tbl[to]
  m.reply(`🍳 *TAKARAN*\n\n${n} ${from} = *${v.toLocaleString('id-ID', { maximumFractionDigits: 3 })} ${to}*\n_Nilai pendekatan standar; cup = 240 ml, gelas = 200 ml._`)
}
handler.help = ['takaran <angka> <satuan> ke <satuan>', 'resepkonversi <angka> <satuan> ke <satuan>', 'dapur <angka> <satuan> ke <satuan>']
handler.tags = ['tools']
handler.command = /^(takaran|resepkonversi|dapur|taka|rsp)$/i

module.exports = handler
