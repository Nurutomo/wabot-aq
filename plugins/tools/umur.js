// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/umur.js
// Perubahan: kontrak engine xorizn dipetakan ke kontrak target (m, { text, usedPrefix }); logika sama.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { text, usedPrefix }) => {
  const mt = (text || '').match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/) || null
  const iso = (text || '').match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/)
  const [d, mo, y] = mt ? [+mt[1], +mt[2], +mt[3]] : iso ? [+iso[3], +iso[2], +iso[1]] : []
  if (!d) return m.reply(`Contoh: ${usedPrefix}umur 17-08-2000`)

  const birth = new Date(Date.UTC(y, mo - 1, d))
  if (birth.getUTCFullYear() !== y || birth.getUTCMonth() !== mo - 1 || birth.getUTCDate() !== d) return m.reply('Tanggal tidak valid.')

  const now = new Date()
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  if (birth > today) return m.reply('Tanggal lahir tidak boleh di masa depan.')

  let years = today.getUTCFullYear() - y
  let months = today.getUTCMonth() - (mo - 1)
  let days = today.getUTCDate() - d
  if (days < 0) {
    months--
    days += new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0)).getUTCDate()
  }
  if (months < 0) {
    years--
    months += 12
  }

  let next = new Date(Date.UTC(today.getUTCFullYear(), mo - 1, d))
  if (next < today) next = new Date(Date.UTC(today.getUTCFullYear() + 1, mo - 1, d))
  const totalDays = Math.floor((today - birth) / 86400000)
  const weekday = birth.toLocaleDateString('id-ID', { weekday: 'long', timeZone: 'UTC' })

  m.reply(
    [
      '*HITUNG UMUR*',
      '',
      `▬ *Umur:* ${years} tahun ${months} bulan ${days} hari`,
      `▬ *Total hari:* ${totalDays.toLocaleString('id-ID')}`,
      `▬ *Hari lahir:* ${weekday}`,
      `▬ *Ulang tahun berikutnya:* ${Math.round((next - today) / 86400000)} hari lagi`
    ].join('\n')
  )
}
handler.help = ['umur <dd-mm-yyyy>', 'usia <dd-mm-yyyy>', 'age <dd-mm-yyyy>']
handler.tags = ['tools']
handler.command = /^(umur|usia|age)$/i

module.exports = handler
