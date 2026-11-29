// plugins/tools/fancy.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/plugins/tools/fancy.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: fancy, font, gayatulisan
// Adaptasi: runtime xorizn (run {text,prefix,reply}) -> handler CJS target;
// murni manipulasi Unicode, tanpa dependensi.
'use strict'
const range = (text, upper, lower, digit, exceptions = {}) =>
  [...text]
    .map((ch) => {
      if (exceptions[ch]) return exceptions[ch]
      const c = ch.codePointAt(0)
      if (c >= 65 && c <= 90 && upper) return String.fromCodePoint(upper + c - 65)
      if (c >= 97 && c <= 122 && lower) return String.fromCodePoint(lower + c - 97)
      if (c >= 48 && c <= 57 && digit) return String.fromCodePoint(digit + c - 48)
      return ch
    })
    .join('')

const SMALL = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' }
const STYLES = {
  'Bold': (t) => range(t, 0x1d400, 0x1d41a, 0x1d7ce),
  'Italic': (t) => range(t, 0x1d434, 0x1d44e, 0, { h: 'ℎ' }),
  'Bold Italic': (t) => range(t, 0x1d468, 0x1d482, 0x1d7ce),
  'Sans Bold': (t) => range(t, 0x1d5d4, 0x1d5ee, 0x1d7ec),
  'Monospace': (t) => range(t, 0x1d670, 0x1d68a, 0x1d7f6),
  'Circled': (t) => range(t, 0x24b6, 0x24d0, 0, { 0: '⓪' }).replace(/[1-9]/g, (d) => String.fromCodePoint(0x2460 + Number(d) - 1)),
  'Small Caps': (t) => [...t.toLowerCase()].map((c) => SMALL[c] || c).join('')
}
const handler = async (m, { text, usedPrefix }) => {
  if (!text) return m.reply('Contoh: ' + (usedPrefix || '.') + 'fancy xorizn-bot')
  if (text.length > 200) return m.reply('Teks maksimal 200 karakter.')
  return m.reply('*GAYA TULISAN*\n\n' + Object.entries(STYLES).map(([n, fn]) => '▬ *' + n + '*\n' + fn(text)).join('\n\n'))
}
handler.help = ['fancy <teks>']
handler.tags = ['tools']
handler.command = ['fancy', 'font', 'gayatulisan', 'gy']
handler.limit = true
module.exports = handler
