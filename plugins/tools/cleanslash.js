// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/cleanslash.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; premium-only dipertahankan (handler.premium = true).
// DIPANGKAS: sock.sendCodeaurora (tidak ada di target) — hasil <=3000 karakter dibalas teks biasa,
// lebih dari itu dikirim sebagai dokumen .js via conn.sendMessage. removeComments() dipertahankan verbatim.
// Input: argumen teks / reply teks / reply dokumen .js.
// Command dipertahankan: cleanslash, cleanjs, nocmt, rmcomment.
function removeComments(code) {
  let result = ''
  let i = 0
  let canStartRegex = true
  const isWhitespace = (char) => /\s/.test(char)
  const isRegexStart = () => {
    let j = result.length - 1
    while (j >= 0 && isWhitespace(result[j])) j--
    if (j < 0) return true
    const prev = result[j]
    return /[({[=,:;!&|?+\-*%^~<>]/.test(prev) ||
      result.endsWith('return') || result.endsWith('throw') || result.endsWith('case') ||
      result.endsWith('delete') || result.endsWith('void') || result.endsWith('typeof') ||
      result.endsWith('instanceof') || result.endsWith('in') || result.endsWith('of') ||
      result.endsWith('yield') || result.endsWith('await')
  }
  while (i < code.length) {
    const char = code[i]
    const next = code[i + 1]
    if (char === '/' && next === '*') {
      i += 2
      while (i < code.length) {
        if (code[i] === '*' && code[i + 1] === '/') { i += 2; break }
        if (code[i] === '\n') result += '\n'
        i++
      }
      canStartRegex = true
      continue
    }
    if (char === '/' && next === '/') {
      i += 2
      while (i < code.length && code[i] !== '\n') i++
      if (code[i] === '\n') { result += '\n'; i++ }
      canStartRegex = true
      continue
    }
    if (char === '"' || char === "'") {
      const quote = char
      result += char; i++
      while (i < code.length) {
        const current = code[i]
        if (current === '\\') {
          result += current; i++
          if (i < code.length) { result += code[i]; i++ }
          continue
        }
        result += current; i++
        if (current === quote) break
      }
      canStartRegex = false
      continue
    }
    if (char === '`') {
      result += char; i++
      while (i < code.length) {
        const current = code[i]
        if (current === '\\') {
          result += current; i++
          if (i < code.length) { result += code[i]; i++ }
          continue
        }
        result += current; i++
        if (current === '`') break
      }
      canStartRegex = false
      continue
    }
    if (char === '/' && next !== '/' && next !== '*' && canStartRegex && isRegexStart()) {
      result += char; i++
      let inClass = false
      while (i < code.length) {
        const current = code[i]
        if (current === '\\') {
          result += current; i++
          if (i < code.length) { result += code[i]; i++ }
          continue
        }
        if (current === '[') { inClass = true; result += current; i++; continue }
        if (current === ']') { inClass = false; result += current; i++; continue }
        if (current === '/' && !inClass) {
          result += current; i++
          while (i < code.length && /[a-zA-Z]/.test(code[i])) { result += code[i]; i++ }
          break
        }
        result += current; i++
      }
      canStartRegex = false
      continue
    }
    result += char
    if (!isWhitespace(char)) {
      canStartRegex = /[({[=,:;!&|?+\-*%^~<>]/.test(char)
    }
    i++
  }
  return result.split('\n').map((line) => line.trimEnd())
    .filter((line, index, arr) => !(line === '' && arr[index - 1] === ''))
    .join('\n').trim()
}

function safeName(name) {
  return (name || 'cleaned').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30) || 'cleaned'
}
function extractPluginConfigName(code) {
  if (!code) return null
  const match = code.match(/name\s*:\s*['"`]([^'"`]+)['"`]/i)
  return match ? match[1] : null
}

let handler = async (m, { conn, text, args, usedPrefix }) => {
  let input = (text || '').trim()
  if (!input && m.quoted) {
    input = (m.quoted.text || m.quoted.caption || '').trim()
    if (!input && typeof m.quoted.download === 'function') {
      try { input = (await m.quoted.download()).toString('utf-8') } catch { input = '' }
    }
  }
  if (!input) {
    return m.reply(`💖 Hee~ kirim kode ya\n\n📌 Bisa:\n• reply file .js\n• reply teks kode\n• ${usedPrefix}nocmt <nama optional> <kode>`)
  }
  try {
    const cleaned = removeComments(input)
    // Nama file hanya dari argumen bila kode datang dari reply (argumen = nama opsional, sesuai sumber).
    // Bila kode ditulis langsung sebagai argumen, argumen adalah kodenya — jangan dipakai sebagai nama.
    const finalName = safeName(m.quoted && args.length ? args.join(' ') : (extractPluginConfigName(input) || 'cleanslash'))
    if (cleaned.length > 3000) {
      await conn.sendMessage(m.chat, { document: Buffer.from(cleaned), mimetype: 'application/javascript', fileName: `${finalName}.js`, caption: `💖 Kode sudah dibersihkan\n📁 File: ${finalName}.js` }, { quoted: m })
      return
    }
    await m.reply(`💎 Clean Result\n\n📁 Name: ${finalName}.js\n\n\`\`\`javascript\n${cleaned}\n\`\`\``)
  } catch (err) {
    console.error('[cleanslash]', err)
    m.reply('gagal clean kode~')
  }
}
handler.help = ['nocmt <kode>']
handler.tags = ['tools']
handler.command = /^(cleanslash|cleanjs|nocmt|rmcomment|clea|cln|rmc)$/i
handler.premium = true

module.exports = handler
