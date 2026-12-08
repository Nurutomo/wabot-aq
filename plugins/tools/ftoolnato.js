// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ftoolnato.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ftoolnato.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ftoolnato.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/tools/ftoolnato.js — eja teks dengan NATO phonetic alphabet.

const config = {
  name: 'ftoolnato',
  alias: ['ftoolnato', 'ejaannato', 'nato', 'natoalphabet', 'ftln', 'ej', 'nat'],
  category: 'tools',
  description: 'Eja teks dengan NATO phonetic alphabet',
  usage: '.ftoolnato <teks>'
}

const NATO = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu', 0: 'Zero', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine' }
function run(cmd, arg) {
  if (!arg) return 'Contoh: .ftoolnato <teks>'
  return [...arg.toUpperCase()].map((c) => NATO[c] || c).join(' ')
}

async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    await m.reply(run(command, arg))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}


handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['ftoolnato <teks>']
handler.tags = ['tools']

module.exports = handler