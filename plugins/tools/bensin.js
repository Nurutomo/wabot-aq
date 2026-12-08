// Diadaptasi dari xorizn-bot src/plugins/tools/bensin.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; rp/num dari lib/fx sumber di-inline.
// Command dipertahankan: bensin, bbm, biayaperjalanan.
const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`
const num = (n, d = 2) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d })

let handler = async (m, { args, usedPrefix }) => {
  const [d, k, p] = args.map((x) => Number(String(x).replace(',', '.').replace(/\.(?=\d{3})/g, '')))
  if (!(d > 0 && k > 0 && p > 0)) return m.reply(`Format: ${usedPrefix}bensin <jarak km> <km/liter> <harga/liter>\nContoh: ${usedPrefix}bensin 120 12 10000`)
  const l = d / k
  await m.reply(`⛽ *BIAYA BBM*\n\n▬ *Jarak:* ${num(d)} km\n▬ *Konsumsi:* ${num(k)} km/L\n▬ *BBM dibutuhkan:* ${num(l)} liter\n▬ *Biaya sekali jalan:* ${rp(l * p)}\n▬ *Pulang-pergi:* ${rp(l * p * 2)}\n▬ *Per km:* ${rp(p / k)}`)
}
handler.help = ['bensin <jarak> <km/liter> <harga/liter>']
handler.tags = ['tools']
handler.command = /^(bensin|bbm|biayaperjalanan|bia)$/i

module.exports = handler
