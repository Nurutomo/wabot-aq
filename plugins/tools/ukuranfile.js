// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/ukuranfile.js
// Perubahan: kontrak engine xorizn dipetakan ke kontrak target (m, { args, usedPrefix }); logika sama.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const U = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 }
const fmtB = (n) => { let i = 0, v = n; const u = ['B', 'KB', 'MB', 'GB', 'TB']; while (v >= 1024 && i < 4) { v /= 1024; i++ } return `${v.toLocaleString('id-ID', { maximumFractionDigits: 2 })} ${u[i]}` }

let handler = async (m, { args, usedPrefix }) => {
  const n = Number(String((args || [])[0] || '').replace(',', '.'))
  const u = ((args || [])[1] || '').toLowerCase()
  if (!(n >= 0) || !U[u]) return m.reply(`Contoh: ${usedPrefix}ukuranfile 1.5 gb\nHitung unduh: ${usedPrefix}ukuranfile 700 mb 20 (20 Mbps)`)
  const b = n * U[u]
  const rows = ['b', 'kb', 'mb', 'gb', 'tb'].map((k) => `▬ *${k.toUpperCase()}:* ${(b / U[k]).toLocaleString('id-ID', { maximumFractionDigits: 4 })}`)
  let extra = ''
  const mbps = Number(String((args || [])[2] || '').replace(',', '.'))
  if (mbps > 0) { const s = (b * 8) / (mbps * 1e6); const h = Math.floor(s / 3600), mn = Math.floor((s % 3600) / 60); extra = `\n⏳ *Estimasi unduh @${mbps} Mbps:* ${h ? h + ' jam ' : ''}${mn ? mn + ' menit ' : ''}${Math.ceil(s % 60)} detik` }
  m.reply(`💾 *UKURAN DATA*\n\n▬ *Input:* ${fmtB(b)}\n${rows.join('\n')}${extra}`)
}
handler.help = ['ukuranfile <angka> <b|kb|mb|gb|tb> [Mbps]', 'bytes <angka> <b|kb|mb|gb|tb> [Mbps]', 'waktuunduh <angka> <b|kb|mb|gb|tb> [Mbps]']
handler.tags = ['tools']
handler.command = /^(ukuranfile|bytes|waktuunduh|uk|wak)$/i

module.exports = handler
