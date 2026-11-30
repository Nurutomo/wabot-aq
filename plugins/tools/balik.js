// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/balik.js + lib/textfx.js (fungsi reverse)
// Perubahan: fx.reverse + getQuotedText sumber di-port inline (m.quoted.text/caption target);
// alias 'reverse' sumber DIBUANG karena sudah dipakai plugins/tools/voicechanger.js
// (/^(bass|...|reverse|...)$/i); kontrak engine dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const reverse = (t) => [...t].reverse().join('')

let handler = async (m, { text, usedPrefix }) => {
  const input = (text || (m.quoted ? (m.quoted.text || m.quoted.caption || '') : '')).trim()
  if (!input) return m.reply(`Masukkan teks (atau reply pesan).\nContoh: ${usedPrefix}balik halo dunia`)
  if (input.length > 1500) return m.reply('Teks terlalu panjang (maks 1500 karakter).')
  m.reply(reverse(input))
}
handler.help = ['balik <teks>']
handler.tags = ['tools']
handler.command = /^balik$/i

module.exports = handler
