// Diadaptasi dari xorizn-bot src/plugins/fun/emojify.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; teks reply diambil dari m.quoted.text
// (pola plugins/tools/bold.js dkk) sebagai pengganti getQuotedText sumber (lib/utils);
// pemetaan angka/simbol dan regional indicator dipertahankan. Tanpa API, tanpa dep baru.
// Command dipertahankan: emojify, hurufemoji, bigtext.
const M = { '!': '❗', '?': '❓', '0': '0️⃣', '1': '1️⃣', '2': '2️⃣', '3': '3️⃣', '4': '4️⃣', '5': '5️⃣', '6': '6️⃣', '7': '7️⃣', '8': '8️⃣', '9': '9️⃣' }
const regional = (c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 97)

let handler = async (m, { text, usedPrefix }) => {
  const s = (text || (m.quoted && m.quoted.text) || '').toLowerCase().slice(0, 60)
  if (!s) return m.reply(`Contoh: ${usedPrefix}emojify halo`)
  return m.reply([...s].map((c) => (/[a-z]/.test(c) ? `${regional(c)} ` : M[c] || (c === ' ' ? '   ' : c))).join('').trim())
}
handler.help = ['emojify <teks>', 'hurufemoji <teks>', 'bigtext <teks>']
handler.tags = ['fun']
handler.command = /^(emojify|hurufemoji|bigtext|emoj|hur|big)$/i

module.exports = handler
