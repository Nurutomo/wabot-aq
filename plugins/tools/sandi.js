// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/morse.js + lib/textfx.js (MORSE, toMorse, fromMorse, isMorse)
// Perubahan: HANYA alias bebas yang dipasang — command 'morse' SUDAH dipakai target
// (plugins/tools/morse.js, /^(morse)/i, mode encode/decode eksplisit) sehingga dibuang;
// file ini memakai nama sandi.js dengan command sandi (deteksi otomatis teks <-> morse,
// memakai kode morse titik/garis standar, bukan •/- seperti morse.js target).
// Kontrak engine dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '/': '-..-.', '!': '-.-.--' }
const REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))

const toMorse = (t) => [...t.toLowerCase()].map((c) => (c === ' ' ? '/' : MORSE[c] || '')).filter(Boolean).join(' ')
const fromMorse = (t) => t.trim().split(/\s+/).map((c) => (c === '/' ? ' ' : REV[c] || '?')).join('')
const isMorse = (t) => /^[.\-/\s]+$/.test(t.trim())

let handler = async (m, { text, usedPrefix }) => {
  const input = (text || (m.quoted ? (m.quoted.text || m.quoted.caption || '') : '')).trim()
  if (!input) return m.reply(`Masukkan teks (atau reply pesan).\nContoh: ${usedPrefix}sandi halo dunia`)
  if (input.length > 1500) return m.reply('Teks terlalu panjang (maks 1500 karakter).')
  m.reply(isMorse(input) ? `🔤 ${fromMorse(input)}` : `📡 ${toMorse(input)}`)
}
handler.help = ['sandi <teks | kode morse>']
handler.tags = ['tools']
handler.command = /^sandi$/i

module.exports = handler
