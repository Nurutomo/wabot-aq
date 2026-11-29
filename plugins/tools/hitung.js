// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/calc.js
// Perubahan: HANYA alias bebas yang dipasang — command 'calc'/'kalkulator' SUDAH dipakai target
// (plugins/tools/calc.js, /^(calc(ulat(e|or))?|kalk(ulator)?)$/i) sehingga dibuang; file ini
// memakai nama hitung.js dengan command hitung. Validasi allowlist sumber dipertahankan
// (hanya angka/operator/kurung; tanpa Math.PI/e seperti kalkulator target). Kontrak engine
// dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { text, usedPrefix }) => {
  if (!text) return m.reply(`Contoh: ${usedPrefix}hitung (12+8)*3/4`)

  const expr = text
    .replace(/[x×]/gi, '*')
    .replace(/[:÷]/g, '/')
    .replace(/\^/g, '**')
    .replace(/,/g, '.')

  // hanya angka, operator, titik, dan kurung yang boleh lewat
  if (expr.length > 100 || !/^[\d+\-*/%().\s]+$/.test(expr)) {
    return m.reply('Ekspresi tidak valid. Hanya angka dan operator + - * / % ^ ( ) yang diperbolehkan.')
  }

  let value
  try {
    value = Function(`"use strict"; return (${expr})`)()
  } catch {
    return m.reply('Ekspresi tidak valid.')
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return m.reply('Hasil tidak valid.')

  m.reply(`${text} = *${Number(value.toFixed(10)).toLocaleString('id-ID', { maximumFractionDigits: 10 })}*`)
}
handler.help = ['hitung <ekspresi>']
handler.tags = ['tools']
handler.command = /^hitung$/i

module.exports = handler
