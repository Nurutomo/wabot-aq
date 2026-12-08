// Migrated from plugins-foreign/rara-rewrite/rara-gameB-weathersystem.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-weathersystem.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-weathersystem.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/weathersystemrpg.js — Cuaca harian deterministik dari tanggal WIB (sama untuk semua player, berganti tengah malam).

const WEATHERS = [
  { key: 'cerah', emoji: '☀️', label: 'Cerah', desc: 'Langit biru tanpa awan. Hari yang bagus untuk bertualang.', fish: 1, hunt: 1.1, mine: 1 },
  { key: 'hujan', emoji: '🌧️', label: 'Hujan', desc: 'Hujan deras membasahi dunia. Ikan bermunculan di sungai.', fish: 1.3, hunt: 0.9, mine: 1 },
  { key: 'badai', emoji: '⛈️', label: 'Badai', desc: 'Petir menyambar-nyambar. Monster bersembunyi, tapi harta bertebaran.', fish: 0.8, hunt: 1.2, mine: 1.1 },
  { key: 'berkabut', emoji: '🌫️', label: 'Berkabut', desc: 'Kabut tebal menyelimuti hutan. Sulit melihat, tapi tenang.', fish: 1, hunt: 0.9, mine: 1 },
  { key: 'salju', emoji: '❄️', label: 'Bersalju', desc: 'Salju turun perlahan. Tambang membeku, tapi kristal terbentuk.', fish: 0.9, hunt: 1, mine: 1.2 },
  { key: 'panas', emoji: '🔥', label: 'Terik', desc: 'Matahari menyengat. Hewan liar keluar mencari air.', fish: 0.9, hunt: 1.15, mine: 0.9 }
]
function weatherFor(dateStr) {
  let h = 0
  for (const ch of dateStr) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return WEATHERS[h % WEATHERS.length]
}
function wibDate(offsetDays = 0) {
  const now = new Date(Date.now() + 7 * 3600000 + offsetDays * 86400000)
  return now.toISOString().slice(0, 10)
}
async function handler(m, ctx = {}) {
  try {
    const w = weatherFor(wibDate(0))
    const t = weatherFor(wibDate(1))
    const pct = (v) => `${v > 1 ? '+' : ''}${Math.round((v - 1) * 100)}%`
    const lines = [
      `${w.emoji} *CUACA HARI INI: ${w.label.toUpperCase()}*`,
      '',
      `"${w.desc}"`,
      '',
      '*Efek hari ini:*',
      `🎣 Mancing : ${pct(w.fish)} (ikan langka & mutiara)`,
      `⚔️ Berburu : ${pct(w.hunt)} (EXP & Gold buruan)`,
      `⛏️ Mining : ${pct(w.mine)} (peluang ore & gold)`,
      '',
      `🌫️ Prakiraan besok : ${t.emoji} ${t.label}`,
      '',
      '💡 Cuaca berganti tiap tengah malam WIB — sama untuk semua player.'
    ]
    return m.reply(lines.join('\n'))
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'weathersystemrpg',
  alias: ['wea'],
  category: 'rpg',
  description: 'weathersystemrpg — cuaca harian dunia RPG',
  usage: 'weathersystemrpg — cuaca harian dunia RPG',
  isOwner: false
}


handler.command = ["weathersystemrpg", "wea"]
handler.help = ['weathersystemrpg — cuaca harian dunia RPG']
handler.tags = ['rpg']

module.exports = handler