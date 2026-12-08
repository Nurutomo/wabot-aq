// Diadaptasi dari xorizn-bot src/plugins/tools/regex.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; logika uji regex dipertahankan verbatim.
// Batas: pola maks 200 karakter, teks maks 2000, hasil maks 50 cocok. Flag 'g' selalu ditambahkan.
// Command dipertahankan: regex, regextest.
let handler = async (m, { text, usedPrefix }) => {
  const mm = (text || '').match(/^\/(.+)\/([a-z]*)\s+([\s\S]+)$/)
  if (!mm) return m.reply(`Format: ${usedPrefix}regex /pola/flag teks\nContoh: ${usedPrefix}regex /\\d+/g order 12 dan 345`)
  let re
  try { re = new RegExp(mm[1], mm[2].includes('g') ? mm[2] : mm[2] + 'g') } catch (e) { return m.reply(`❌ Regex tidak valid: ${e.message}`) }
  if (mm[1].length > 200 || mm[3].length > 2000) return m.reply('Pola/teks terlalu panjang.')
  const found = []
  let x, guard = 0
  while ((x = re.exec(mm[3])) && guard++ < 50) {
    found.push(`${found.length + 1}. "${x[0]}" @${x.index}${x.length > 1 ? ` grup: ${x.slice(1).map((g) => `"${g}"`).join(', ')}` : ''}`)
    if (x[0] === '') re.lastIndex++
  }
  await m.reply(`🧩 *REGEX TEST*\n\n▬ *Pola:* /${mm[1]}/${mm[2]}\n▬ *Cocok:* ${found.length}\n\n${found.join('\n') || '_Tidak ada yang cocok._'}`)
}
handler.help = ['regex /pola/flag <teks>']
handler.tags = ['tools']
handler.command = /^(regex|regextest|rege)$/i

module.exports = handler
