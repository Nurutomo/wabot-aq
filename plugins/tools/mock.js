// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/mock.js + lib/textfx.js (fungsi mock)
// Perubahan: fx.mock + getQuotedText sumber di-port inline (m.quoted.text/caption target);
// kontrak engine dipetakan ke kontrak target (m, { text, usedPrefix }).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const mock = (t) => { let i = 0; return [...t].map((c) => (/[a-z]/i.test(c) ? (i++ % 2 ? c.toUpperCase() : c.toLowerCase()) : c)).join('') }

let handler = async (m, { text, usedPrefix }) => {
  const input = (text || (m.quoted ? (m.quoted.text || m.quoted.caption || '') : '')).trim()
  if (!input) return m.reply(`Masukkan teks (atau reply pesan).\nContoh: ${usedPrefix}mock ini contoh teks`)
  if (input.length > 1500) return m.reply('Teks terlalu panjang (maks 1500 karakter).')
  m.reply(mock(input))
}
handler.help = ['mock <teks>', 'spongebob <teks>']
handler.tags = ['tools']
handler.command = /^(mock|spongebob|spo)$/i

module.exports = handler
