// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/plugintocase.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; convertPluginToCase() dipertahankan verbatim (murni transformasi teks).
// DIPANGKAS: contextInfo forwardedNewsletterMessageInfo pada kiriman hasil (tidak dipakai target).
// CATATAN: sumber TIDAK punya alias 'namacommand' (hanya plugin2case, pluginconvert) — daftar tugas menyebut
// namacommand, tapi yang dipasang mengikuti kode sumber.
// Command terpasang: plugintocase, plugin2case, pluginconvert.
function convertPluginToCase(code) {
  let commandName = 'command'
  let aliases = []
  const helpMatch = code.match(/handler\.help\s*=\s*\[([^\]]+)\]/)
  if (helpMatch) {
    const helps = (helpMatch[1].match(/['"]([^'"]+)['"]/g) || []).map((h) => h.replace(/['"]/g, ''))
    if (helps.length > 0) { commandName = helps[0]; aliases = helps.slice(1) }
  }
  const tagsMatch = code.match(/handler\.tags\s*=\s*\[([^\]]+)\]/)
  const tags = tagsMatch ? tagsMatch[1].replace(/['"]/g, '').trim() : 'general'
  const arrowRegex = /(?:let|const|var)\s+handler\s*=\s*async\s*\([^)]*\)\s*=>\s*\{/g
  const allMatches = [...code.matchAll(arrowRegex)]
  if (allMatches.length === 0) throw new Error('Format handler tidak ditemukan')
  const lastMatch = allMatches[allMatches.length - 1]
  const braceStart = lastMatch.index + lastMatch[0].length - 1
  let depth = 0
  let i = braceStart
  for (; i < code.length; i++) {
    if (code[i] === '{') depth++
    else if (code[i] === '}') { depth--; if (depth === 0) break }
  }
  let body = code.slice(braceStart + 1, i).trim()
  body = body.replace(/\n{3,}/g, '\n\n').trim()
  body = body.replace(/usedPrefix/g, 'prefix')
  if (!body) throw new Error('Isi body handler tidak ditemukan')
  const allCommands = [commandName, ...aliases]
  let result = `// tags: ${tags}\n`
  allCommands.forEach((cmd) => {
    result += `case "${cmd}": {\n`
    result += body.split('\n').map((l) => '    ' + l).join('\n')
    result += '\n}\nbreak\n\n'
  })
  return result.trim()
}

let handler = async (m, { text, usedPrefix }) => {
  let code = (m.quoted && (m.quoted.text || m.quoted.caption)) || (text || '').trim()
  if (!code) {
    return m.reply(
      `🔄 *ᴘʟᴜɢɪɴ ᴛᴏ ᴄᴀsᴇ ᴄᴏɴᴠᴇʀᴛᴇʀ*\n\n` +
      `> Convert format plugin Baileys ke switch-case\n\n` +
      `> *Cara pakai:*\n` +
      `> Reply kode plugin dengan ${usedPrefix}plugintocase\n\n` +
      `> *Contoh input:*\n` +
      `> \`let handler = async (m, { conn, text }) => { ... }\``
    )
  }
  try {
    const converted = convertPluginToCase(code)
    await m.reply(`✅ *ᴄᴏɴᴠᴇʀᴛᴇᴅ ᴛᴏ sᴡɪᴛᴄʜ-ᴄᴀsᴇ*\n\n\`\`\`${converted}\n\`\`\``)
  } catch (error) {
    await m.reply(`❌ *Gomen ne~* ✦\n\n> ${error.message}\n\n_Ai udah coba yang terbaik tapi gagal juga... coba lagi nanti ya~ 🌸_`)
  }
}
handler.help = ['plugintocase (reply kode plugin)']
handler.tags = ['tools']
handler.command = /^(plugintocase|plugin2case|pluginconvert|plg|plgn|prt)$/i

module.exports = handler
