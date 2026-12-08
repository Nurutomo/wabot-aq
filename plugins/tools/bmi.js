// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/bmi.js
// Perubahan: kontrak engine xorizn dipetakan ke kontrak target (m, { args, usedPrefix }); logika sama.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

function categoryOf(bmi) {
  if (bmi < 18.5) return 'Berat badan kurang'
  if (bmi < 25) return 'Normal'
  if (bmi < 30) return 'Berat badan berlebih'
  return 'Obesitas'
}

let handler = async (m, { args, usedPrefix }) => {
  const kg = Number(String((args || [])[0] || '').replace(',', '.'))
  const cm = Number(String((args || [])[1] || '').replace(',', '.'))
  if (!(kg >= 10 && kg <= 400) || !(cm >= 80 && cm <= 250)) {
    return m.reply(`Masukkan berat (kg) dan tinggi (cm).\nContoh: ${usedPrefix}bmi 65 170`)
  }
  const mtr = cm / 100
  const bmi = kg / (mtr * mtr)
  const low = 18.5 * mtr * mtr
  const high = 24.9 * mtr * mtr
  m.reply(
    [
      '*BMI / IMT*',
      '',
      `▬ *Berat:* ${kg} kg`,
      `▬ *Tinggi:* ${cm} cm`,
      `▬ *BMI:* ${bmi.toFixed(1)}`,
      `▬ *Kategori:* ${categoryOf(bmi)}`,
      `▬ *Berat ideal (BMI normal):* ${low.toFixed(1)} - ${high.toFixed(1)} kg`,
      '',
      '_Hanya perkiraan umum (kategori WHO), bukan diagnosis. Konsultasikan ke tenaga kesehatan untuk penilaian yang tepat._'
    ].join('\n')
  )
}
handler.help = ['bmi <berat kg> <tinggi cm>', 'imt <berat kg> <tinggi cm>']
handler.tags = ['tools']
handler.command = /^(bmi|imt)$/i

module.exports = handler
