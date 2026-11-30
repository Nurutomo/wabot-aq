// Diadaptasi dari xorizn-bot src/plugins/fun/textstyle.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 3 Batch A).
// Adaptasi: ditulis ulang ke kontrak plugin target; teks reply diambil dari m.quoted.text
// (pola plugins/tools/bold.js dkk) sebagai pengganti getQuotedText sumber (lib/utils);
// transformasi dipertahankan. Dua transformasi sumber yang TIDAK punya command (alay, spasi)
// tidak dibawa — hanya 5 command yang dipasang.
// Command dipertahankan: uwu, gema, ngegas, lirih, mocking.
const T = {
  uwu: (s) => s.replace(/[rl]/g, 'w').replace(/[RL]/g, 'W').replace(/n([aeiou])/g, 'ny$1') + ' uwu~ 🥺',
  gema: (s) => `${s}... ${s.slice(-Math.ceil(s.length / 2))}... ${s.slice(-Math.ceil(s.length / 4))}...`,
  ngegas: (s) => `${s.toUpperCase()}!!! ${'🔥'.repeat(3)}`,
  lirih: (s) => `${s.toLowerCase()}... 🥀`,
  mocking: (s) => [...s].map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join('')
}

let handler = async (m, { text, command, usedPrefix }) => {
  const _ALIASMAP = { 'mo': 'mocking' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const s = (text || (m.quoted && m.quoted.text) || '').trim()
  if (!s) return m.reply(`Masukkan teks atau balas pesan.\nContoh: ${usedPrefix}${command} aku lapar banget`)
  if (s.length > 500) return m.reply('Teks terlalu panjang (maks 500 karakter).')
  return m.reply(T[command](s))
}
handler.help = ['uwu <teks>', 'gema <teks>', 'ngegas <teks>', 'lirih <teks>', 'mocking <teks>']
handler.tags = ['fun']
handler.command = /^(uwu|gema|ngegas|lirih|mocking|mo)$/i

module.exports = handler
