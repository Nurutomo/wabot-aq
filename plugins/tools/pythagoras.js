// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/pythagoras.js
// Perubahan: helper num sumber (lib/fx) di-port inline; kontrak engine dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const num = (n, d = 2) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d })

let handler = async (m, { args, usedPrefix }) => {
  if ((args || []).length !== 3 || (args || []).filter((x) => x === '?').length !== 1) return m.reply(`Contoh: ${usedPrefix}pythagoras 3 4 ?  (cari sisi miring c)\nContoh: ${usedPrefix}pythagoras 3 ? 5  (cari sisi b)`)
  const v = (args || []).map((x) => (x === '?' ? null : Number(x.replace(',', '.'))))
  if (v.some((x) => x !== null && !(x > 0))) return m.reply('Sisi harus angka positif.')
  const [a, b, c] = v
  let res, w
  if (c === null) { res = Math.hypot(a, b); w = 'c (sisi miring)' } else { const o = a === null ? b : a; if (c <= o) return m.reply('Sisi miring harus lebih panjang dari sisi lain.'); res = Math.sqrt(c * c - o * o); w = a === null ? 'a' : 'b' }
  m.reply(`📏 *PYTHAGORAS*\n\n▬ *Rumus:* a² + b² = c²\n▬ *Dicari:* ${w}\n▬ *Hasil:* ${num(res, 4)}`)
}
handler.help = ['pythagoras <a> <b> <c> (satu diisi ?)', 'phytagoras <a> <b> <c> (satu diisi ?)', 'sisimiring <a> <b> <c> (satu diisi ?)']
handler.tags = ['tools']
handler.command = /^(pythagoras|phytagoras|sisimiring|py|phy|sis)$/i

module.exports = handler
