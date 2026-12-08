// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/poll.js
// Perubahan: kontrak engine xorizn dipetakan ke kontrak target (m, { conn, text, usedPrefix });
// polling native Baileys 7 dipakai langsung via conn.sendMessage.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { conn, text, usedPrefix }) => {
  let raw = (text || '').trim()
  let multi = false
  if (/^-m\b/i.test(raw)) {
    multi = true
    raw = raw.slice(2).trim()
  }

  const parts = raw.split('|').map((s) => s.trim()).filter(Boolean)
  const [name, ...options] = parts
  if (!name || options.length < 2) {
    return m.reply(`Format: ${usedPrefix}poll <pertanyaan> | <opsi1> | <opsi2> | ...\nContoh: ${usedPrefix}poll Makan apa? | Nasi goreng | Mie ayam | Bakso\nPilihan ganda: ${usedPrefix}poll -m Hobi? | Game | Musik | Olahraga`)
  }
  const values = [...new Set(options.map((o) => o.slice(0, 100)))]
  if (values.length < 2) return m.reply('Minimal 2 opsi yang berbeda.')
  if (values.length > 12) return m.reply('Maksimal 12 opsi.')

  await conn.sendMessage(m.chat, { poll: { name: name.slice(0, 200), values, selectableCount: multi ? values.length : 1 } }, { quoted: m })
}
handler.help = ['polling [-m] <pertanyaan> | <opsi1> | <opsi2> | ...']
handler.tags = ['tools']
// [Audit bentrok 2026-12-04] 'poll'/'vote' milik plugins/group/poll.js (polling grup).
// Yang tersisa di sini: polling/pol (polling native WA dengan opsi -m).
handler.command = /^(polling|pol)$/i

module.exports = handler
