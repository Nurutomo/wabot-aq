// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/spldv.js
// Perubahan: helper num sumber (lib/fx) di-port inline; kontrak engine dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const num = (n, d = 2) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d })

let handler = async (m, { args, usedPrefix }) => {
  const v = (args || []).map((x) => Number(String(x).replace(',', '.')))
  if (v.length !== 6 || v.some((x) => !Number.isFinite(x))) return m.reply(`Bentuk: a1·x + b1·y = c1 dan a2·x + b2·y = c2\nContoh: ${usedPrefix}spldv 2 1 7 1 -1 2  (2x+y=7, x-y=2)`)
  const [a1, b1, c1, a2, b2, c2] = v
  const D = a1 * b2 - a2 * b1
  if (Math.abs(D) < 1e-12) return m.reply('⚠️ Sistem tidak punya solusi tunggal (sejajar atau berimpit).')
  const x = (c1 * b2 - c2 * b1) / D
  const y = (a1 * c2 - a2 * c1) / D
  m.reply(`🧮 *SPLDV*\n\n▬ *Persamaan 1:* ${a1}x + ${b1}y = ${c1}\n▬ *Persamaan 2:* ${a2}x + ${b2}y = ${c2}\n▬ *Determinan:* ${num(D, 4)}\n\n🎯 *x =* ${num(x, 4)}\n🎯 *y =* ${num(y, 4)}`)
}
handler.help = ['spldv <a1> <b1> <c1> <a2> <b2> <c2>', 'persamaanlinear <a1> <b1> <c1> <a2> <b2> <c2>', 'sistempersamaan <a1> <b1> <c1> <a2> <b2> <c2>']
handler.tags = ['tools']
handler.command = /^(spldv|persamaanlinear|sistempersamaan|pers|sist)$/i

module.exports = handler
