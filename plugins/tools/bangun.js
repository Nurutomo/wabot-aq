// Diadaptasi dari xorizn-bot src/plugins/tools/bangun.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; num() dari lib/fx sumber di-inline.
// Tabel bangun datar/ruang + rumus dipertahankan verbatim.
// Command dipertahankan: bangun, bangunruang, luasvolume.
const num = (n, d = 2) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d })
const S = {
  persegi: ['sisi', (s) => ({ Luas: s ** 2, Keliling: 4 * s })],
  persegipanjang: ['panjang lebar', (p, l) => ({ Luas: p * l, Keliling: 2 * (p + l) })],
  segitiga: ['alas tinggi', (a, t) => ({ Luas: (a * t) / 2 })],
  lingkaran: ['jari-jari', (r) => ({ Luas: Math.PI * r ** 2, Keliling: 2 * Math.PI * r })],
  trapesium: ['sisi-sejajar-1 sisi-sejajar-2 tinggi', (a, b, t) => ({ Luas: ((a + b) * t) / 2 })],
  kubus: ['sisi', (s) => ({ Volume: s ** 3, 'Luas permukaan': 6 * s ** 2 })],
  balok: ['panjang lebar tinggi', (p, l, t) => ({ Volume: p * l * t, 'Luas permukaan': 2 * (p * l + p * t + l * t) })],
  tabung: ['jari-jari tinggi', (r, t) => ({ Volume: Math.PI * r ** 2 * t, 'Luas permukaan': 2 * Math.PI * r * (r + t) })],
  kerucut: ['jari-jari tinggi', (r, t) => { const s = Math.hypot(r, t); return { Volume: (Math.PI * r ** 2 * t) / 3, 'Luas permukaan': Math.PI * r * (r + s) } }],
  bola: ['jari-jari', (r) => ({ Volume: (4 / 3) * Math.PI * r ** 3, 'Luas permukaan': 4 * Math.PI * r ** 2 })]
}

let handler = async (m, { args, usedPrefix }) => {
  const k = (args[0] || '').toLowerCase()
  const s = S[k]
  if (!s) return m.reply(`📐 *BANGUN*\n${Object.entries(S).map(([n, [a]]) => `➥ ${usedPrefix}bangun ${n} <${a}>`).join('\n')}`)
  const xs = args.slice(1).map((x) => Number(String(x).replace(',', '.')))
  if (xs.length < s[1].length || xs.some((x) => !(x > 0))) return m.reply(`Format: ${usedPrefix}bangun ${k} <${s[0]}>\nContoh: ${usedPrefix}bangun ${k} ${s[0].split(' ').map(() => 7).join(' ')}`)
  const r = s[1](...xs)
  await m.reply(`📐 *${k.toUpperCase()}*\n\n${Object.entries(r).map(([a, v]) => `▬ *${a}:* ${num(v, 3)}`).join('\n')}`)
}
handler.help = ['bangun <bangun> <ukuran...>']
handler.tags = ['tools']
handler.command = /^(bangun|bangunruang|luasvolume|bang|lua)$/i

module.exports = handler
