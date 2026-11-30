// Diadaptasi dari xorizn-bot src/plugins/tools/tim.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; shuffle() dari lib/fx sumber di-inline.
// Command dipertahankan: tim, bagitim, urutan, acakurutan.
const shuffle = (a) => {
  const arr = [...a]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

let handler = async (m, { command, args, text, usedPrefix }) => {
  const _ALIASMAP = { 'bg': 'bagitim', 'ckr': 'acakurutan' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const urut = ['urutan', 'acakurutan'].includes(command)
  const k = urut ? 0 : parseInt(args[0], 10)
  const names = (urut ? (text || '') : args.slice(1).join(' ')).split(/[,\n]/).map((x) => x.trim()).filter(Boolean)
  if (names.length < 2 || (!urut && !(k >= 2 && k <= names.length))) return m.reply(urut ? `Contoh: ${usedPrefix}urutan Andi, Budi, Citra, Dedi` : `Contoh: ${usedPrefix}tim 2 Andi, Budi, Citra, Dedi, Eka`)
  if (names.length > 60) return m.reply('Maksimal 60 nama.')
  const s = shuffle(names)
  if (urut) return m.reply(`🔀 *URUTAN GILIRAN*\n\n${s.map((n, i) => `${i + 1}. ${n}`).join('\n')}`)
  const teams = Array.from({ length: k }, () => [])
  s.forEach((n, i) => teams[i % k].push(n))
  await m.reply(`👥 *PEMBAGIAN TIM*\n\n${teams.map((t, i) => `*Tim ${i + 1}* (${t.length})\n${t.map((n) => `➥ ${n}`).join('\n')}`).join('\n\n')}`)
}
handler.help = ['tim <jumlah> <nama1, nama2, ...>']
handler.tags = ['tools']
handler.command = /^(tim|bagitim|urutan|acakurutan|bg|ckr)$/i

module.exports = handler
