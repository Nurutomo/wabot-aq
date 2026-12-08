// Diadaptasi dari xorizn-bot src/plugins/tools/biner.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; toBinary/fromBinary/isBinary dari lib/textfx sumber
// di-inline (target tidak punya lib/textfx); getQuotedText di-inline (target: m.quoted.text).
// Command dipertahankan: biner, binary.
const toBinary = (t) => [...Buffer.from(t, 'utf8')].map((b) => b.toString(2).padStart(8, '0')).join(' ')
function fromBinary(t) {
  const parts = t.trim().split(/\s+/)
  if (!parts.every((p) => /^[01]{8}$/.test(p))) return null
  return Buffer.from(parts.map((p) => parseInt(p, 2))).toString('utf8')
}
const isBinary = (t) => /^[01\s]+$/.test(t.trim()) && /[01]{8}/.test(t)

let handler = async (m, { text, usedPrefix }) => {
  const input = ((text || '') || (m.quoted ? (m.quoted.text || m.quoted.caption || '') : '')).trim()
  if (!input) return m.reply(`Masukkan teks (atau reply pesan).\nContoh: ${usedPrefix}biner halo`)
  if (input.length > 1500) return m.reply('Teks terlalu panjang (maks 1500 karakter).')
  if (isBinary(input)) {
    const r = fromBinary(input)
    return m.reply(r ? `🔤 ${r}` : 'Biner harus kelompok 8 digit dipisah spasi.')
  }
  return m.reply(toBinary(input))
}
handler.help = ['biner <teks | biner>']
handler.tags = ['tools']
handler.command = /^(biner|binary)$/i

module.exports = handler
