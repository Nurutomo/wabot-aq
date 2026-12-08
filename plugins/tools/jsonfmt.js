// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/jsonfmt.js
// Perubahan: getQuotedText sumber (lib/utils, Baileys normalizeMessageContent) diganti
// m.quoted.text / m.quoted.caption yang sudah disediakan target; kontrak engine dipetakan
// ke kontrak target (m, { command, text, usedPrefix }).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { command, text, usedPrefix }) => {
  const _ALIASMAP = { 'jso': 'jsonfmt', 'jsn': 'jsonmin' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const s = (text || (m.quoted ? (m.quoted.text || m.quoted.caption || '') : '') || '').trim()
  if (!s) return m.reply(`Kirim JSON-nya.\nContoh: ${usedPrefix}json {"a":1,"b":[1,2]}\nMinify: ${usedPrefix}jsonmin {...}`)
  try {
    const o = JSON.parse(s)
    const out = command === 'jsonmin' ? JSON.stringify(o) : JSON.stringify(o, null, 2)
    m.reply(`✅ *JSON valid*\n\n\`\`\`${out.slice(0, 3500)}\`\`\``)
  } catch (e) { m.reply(`❌ JSON tidak valid:\n${e.message}`) }
}
handler.help = ['json <json> (atau balas pesan)', 'jsonfmt <json> (atau balas pesan)', 'jsonmin <json> (atau balas pesan)']
handler.tags = ['tools']
handler.command = /^(json|jsonfmt|jsonmin|jso|jsn)$/i

module.exports = handler
