// Diadaptasi dari xorizn-bot src/plugins/tools/encoders.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; rot() + getQuotedText di-inline (target: m.quoted.text).
// Perhatian: sumber memakai `body` dari context run; di target dipakai `text` handler (argumen setelah command).
// Command dipertahankan: hex, unhex, rot13, caesar, urlencode, urldecode.
const rot = (s, k) =>
  s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode(((((c.charCodeAt(0) - base + k) % 26) + 26) % 26) + base)
  })

let handler = async (m, { command, text, usedPrefix }) => {
  const _ALIASMAP = { 'ur': 'urlencode', 'url': 'urldecode' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  let str = String(text || '')
  let shift = 0
  if (command === 'caesar') {
    const mm = str.match(/^(-?\d+)\s+([\s\S]+)$/)
    if (!mm) return m.reply(`Format: ${usedPrefix}caesar <geser> <teks>\nContoh: ${usedPrefix}caesar 3 halo dunia\nMembuka sandi: ${usedPrefix}caesar -3 krod gxqld`)
    shift = Number(mm[1])
    str = mm[2]
  }
  if (!str.trim()) str = (m.quoted ? (m.quoted.text || m.quoted.caption || '') : '')
  if (!str.trim()) return m.reply(`Tulis teksnya atau reply pesan.\nContoh: ${usedPrefix}${command} halo`)
  if (str.length > 4000) return m.reply('Teks terlalu panjang (maks 4000 karakter).')
  try {
    if (command === 'hex') return m.reply(Buffer.from(str, 'utf8').toString('hex'))
    if (command === 'unhex') {
      const h = str.replace(/0x/gi, '').replace(/[\s,:-]/g, '')
      if (!/^[0-9a-f]+$/i.test(h) || h.length % 2) return m.reply('Bukan hex yang valid (harus pasangan 2 digit, 0-9 a-f).')
      return m.reply(Buffer.from(h, 'hex').toString('utf8'))
    }
    if (command === 'rot13') return m.reply(rot(str, 13))
    if (command === 'caesar') return m.reply(rot(str, shift))
    if (command === 'urlencode') return m.reply(encodeURIComponent(str))
    return m.reply(decodeURIComponent(str.replace(/\+/g, ' ')))
  } catch {
    await m.reply('Gagal memproses teks (format tidak valid).')
  }
}
handler.help = ['hex <teks>', 'rot13 <teks>', 'caesar <geser> <teks>']
handler.tags = ['tools']
handler.command = /^(hex|unhex|rot13|caesar|urlencode|urldecode|ur|url)$/i

module.exports = handler
module.exports.rot = rot
