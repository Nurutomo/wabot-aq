// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/hari.js
// Perubahan: kontrak engine xorizn dipetakan ke kontrak target (m, { args, usedPrefix }); logika sama.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon']
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const ANCHOR = Date.UTC(1945, 7, 17) // 17 Agustus 1945 = Jumat Legi

function weton(y, m, d) {
  const t = Date.UTC(y, m - 1, d)
  const days = Math.round((t - ANCHOR) / 86400000)
  return { hari: DAYS[new Date(t).getUTCDay()], pasaran: PASARAN[((days % 5) + 5) % 5] }
}

let handler = async (m, { args, usedPrefix }) => {
  let y, mo, d
  const input = (args || []).join(' ').trim()
  if (!input) {
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
    ;[y, mo, d] = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  } else {
    const mt = input.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/)
    if (!mt) return m.reply(`Format: ${usedPrefix}hari <tgl-bln-tahun>\nContoh: ${usedPrefix}hari 17-08-1945`)
    ;[d, mo, y] = [Number(mt[1]), Number(mt[2]), Number(mt[3])]
    const probe = new Date(Date.UTC(y, mo - 1, d))
    if (y < 1600 || y > 2500 || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return m.reply('Tanggal tidak valid.')
  }
  const w = weton(y, mo, d)
  m.reply(`📅 *${d} ${MONTHS[mo - 1]} ${y}*\n\n▬ *Hari:* ${w.hari}\n▬ *Pasaran:* ${w.pasaran}\n▬ *Weton:* ${w.hari} ${w.pasaran}`)
}
handler.help = ['hari [tgl-bln-tahun]', 'weton [tgl-bln-tahun]', 'cekhari [tgl-bln-tahun]']
handler.tags = ['tools']
handler.command = /^(hari|weton|cekhari|ckh)$/i

module.exports = handler
