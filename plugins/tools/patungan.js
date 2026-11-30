// Diadaptasi dari xorizn-bot src/plugins/tools/patungan.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; rp/parseAmount sumber di-inline
// (target lib/game.js tidak mengekspor parseAmount/rp yang dipakai sumber).
// Pembulatan ke atas per Rp100 dipertahankan.
// Command dipertahankan: patungan, splitbill, bagi.
const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`
const parseAmount = (raw) => {
  const s = String(raw || '').toLowerCase().replace(/[.,_\s]/g, '')
  const m = s.match(/^(\d+)(k|rb|jt)?$/)
  if (!m) return null
  const n = Number(m[1]) * ({ k: 1e3, rb: 1e3, jt: 1e6 }[m[2]] || 1)
  return Number.isSafeInteger(n) ? n : null
}

let handler = async (m, { args, usedPrefix }) => {
  const total = parseAmount(args[0])
  const people = parseInt(args[1], 10)
  const tax = Number(args[2] !== undefined ? args[2] : 0)
  const tip = Number(args[3] !== undefined ? args[3] : 0)
  if (!total || !(people >= 1 && people <= 500) || !(tax >= 0 && tax <= 100) || !(tip >= 0 && tip <= 100)) {
    return m.reply(`Format: ${usedPrefix}patungan <total> <orang> [pajak%] [tip%]\nContoh: ${usedPrefix}patungan 450rb 5 10`)
  }
  const grand = Math.round(total * (1 + tax / 100) * (1 + tip / 100))
  const each = Math.ceil(grand / people / 100) * 100
  await m.reply(
    [
      '🧾 *PATUNGAN*',
      '',
      `▬ *Tagihan:* ${rp(total)}`,
      tax ? `▬ *Pajak ${tax}%:* ${rp(Math.round(total * tax / 100))}` : null,
      tip ? `▬ *Tip ${tip}%:* ${rp(Math.round(total * (1 + tax / 100) * tip / 100))}` : null,
      `▬ *Total:* ${rp(grand)}`,
      `▬ *Orang:* ${people}`,
      '',
      `💸 *Per orang: ${rp(each)}*`,
      '_dibulatkan ke atas per Rp100_'
    ].filter((l) => l !== null).join('\n')
  )
}
handler.help = ['patungan <total> <orang> [pajak%] [tip%]']
handler.tags = ['tools']
handler.command = /^(patungan|splitbill|bagi|patu|spli)$/i

module.exports = handler
