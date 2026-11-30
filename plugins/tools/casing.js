// Diadaptasi dari xorizn-bot src/plugins/tools/casing.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; getQuotedText di-inline (target: m.quoted.text).
// Mode upper/lower/title/kalimat/camel/snake/kebab/swap dipertahankan verbatim.
// Command dipertahankan: casing, hurufbesar, hurufkecil, titlecase.
const words = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s_\-]+/).filter(Boolean)
const F = {
  upper: (s) => s.toUpperCase(), lower: (s) => s.toLowerCase(),
  title: (s) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()),
  kalimat: (s) => s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()),
  camel: (s) => words(s).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join(''),
  snake: (s) => words(s).map((w) => w.toLowerCase()).join('_'),
  kebab: (s) => words(s).map((w) => w.toLowerCase()).join('-'),
  swap: (s) => [...s].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('')
}

let handler = async (m, { command, args, usedPrefix }) => {
  let mode = { hurufbesar: 'upper', hurufkecil: 'lower', titlecase: 'title' }[command]
  let rest = args
  if (!mode) { mode = (args[0] || '').toLowerCase(); rest = args.slice(1) }
  const s = (rest.join(' ') || (m.quoted ? (m.quoted.text || m.quoted.caption || '') : '') || '').trim()
  if (!F[mode] || !s) return m.reply(`Mode: ${Object.keys(F).join(', ')}\nContoh: ${usedPrefix}casing camel halo dunia indah\nAtau balas pesan: ${usedPrefix}casing upper`)
  await m.reply(F[mode](s))
}
handler.help = ['casing <mode> <teks>']
handler.tags = ['tools']
handler.command = /^(casing|hurufbesar|hurufkecil|titlecase|huru|hr|titl)$/i

module.exports = handler
