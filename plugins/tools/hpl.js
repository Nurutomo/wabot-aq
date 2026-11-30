// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/hpl.js
// Perubahan: kontrak engine xorizn dipetakan ke kontrak target (m, { args, usedPrefix }); logika sama.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { args, usedPrefix }) => {
  const mt = String((args || [])[0] || '').match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (!mt) return m.reply(`Contoh: ${usedPrefix}hpl 15-01-2026 (tanggal Hari Pertama Haid Terakhir)`)
  const d = new Date(Date.UTC(+mt[3], +mt[2] - 1, +mt[1]))
  if (isNaN(d) || d.getUTCDate() !== +mt[1]) return m.reply('Tanggal tidak valid.')
  const hpl = new Date(d.getTime() + 280 * 864e5)
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.floor((today - d.getTime()) / 864e5)
  const f = (x) => new Date(x).toLocaleDateString('id-ID', { dateStyle: 'full', timeZone: 'UTC' })
  const info = days < 0 ? '⚠️ HPHT berada di masa depan' : days > 300 ? '⚠️ Lebih dari 42 minggu, konsultasikan ke dokter' : `Usia kehamilan ±${Math.floor(days / 7)} minggu ${days % 7} hari`
  m.reply(`🤰 *HPL (NAEGELE)*\n\n▬ *HPHT:* ${f(d)}\n▬ *HPL:* ${f(hpl)}\n▬ *Trimester 2 mulai:* ${f(d.getTime() + 13 * 7 * 864e5)}\n▬ *Trimester 3 mulai:* ${f(d.getTime() + 28 * 7 * 864e5)}\n▬ *Sisa hari:* ${Math.max(0, Math.ceil((hpl.getTime() - today) / 864e5))}\n▬ *Saat ini:* ${info}\n\n_Perkiraan umum, bukan diagnosis. Selalu konsultasikan ke bidan/dokter._`)
}
handler.help = ['hpl <dd-mm-yyyy>', 'taksiranlahir <dd-mm-yyyy>', 'kehamilan <dd-mm-yyyy>']
handler.tags = ['tools']
handler.command = /^(hpl|taksiranlahir|kehamilan|tak|keh)$/i

module.exports = handler
