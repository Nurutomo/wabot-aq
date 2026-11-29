// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/vardump.js — Stage 5 Batch A, 2026-11-29.
// Inspect nilai variabel / path database (owner saja), TANPA eval:
// resolvePathSafe sumber dipertahankan (jalan properti dot/bracket biasa,
// method call ditolak). Contoh: .vardump db.users, .vardump db.chats,
// .vardump config.owner, .vardump db.settings.
// PERUBAHAN KEAMANAN vs sumber:
// - Root `db` = global.db.data target; root `config` = subset aman saja
//   (owner, prems, prefix) — BUKAN seluruh config.js, karena config target
//   memuat global.APIKeys (kredensial API lokal). Seluruh config TIDAK
//   pernah di-dump.
// - Path yang menyentuh segmen sensitif (token, secret, password, apikey,
//   auth, session, cookie, private, __proto__/constructor/prototype) DITOLAK.
// - Output dibatasi 3500 karakter, util.inspect depth 3, maks 30 item array.
// Owner-only (rowner).
const util = require('util')

const SENSITIVE = /token|secret|passwd|password|api[-_]?key|auth|session|cookie|private|credential/i
const FORBIDDEN_SEG = /^(?:__proto__|constructor|prototype)$/

function safeConfig() {
  return {
    owner: global.owner || [],
    prems: global.prems || [],
    prefix: global.prefix,
  }
}

function resolvePathSafe(root, pathStr) {
  // Jalan properti dengan pencocokan terpanjang dulu: kunci target bisa
  // mengandung titik (mis. JID '6281234567890@s.whatsapp.net'), jadi '.'
  // TIDAK selalu pemisah — coba sisa path utuh sebagai satu kunci dulu.
  const parts = pathStr
    .replace(/\['"]?([^\]'"]+)['"]?\]/g, '.$1')
    .split('.')
    .filter(Boolean)
  let current = root
  let i = 0
  while (i < parts.length) {
    if (current === null || current === undefined) return undefined
    if (typeof current !== 'object' && typeof current !== 'function') return undefined
    let matched = false
    for (let j = parts.length; j > i; j--) {
      const key = parts.slice(i, j).join('.')
      if (Object.prototype.hasOwnProperty.call(current, key)) { current = current[key]; i = j; matched = true; break }
    }
    if (!matched) return undefined
  }
  return current
}

function formatOutput(value, depth = 3) {
  if (value === undefined) return 'undefined'
  if (value === null) return 'null'
  if (typeof value === 'function') return `[Function: ${value.name || '(anonymous)'}]`
  if (typeof value === 'object') {
    try {
      return util.inspect(value, { depth, maxArrayLength: 30, breakLength: 80, compact: false, colors: false })
    } catch {
      return String(value)
    }
  }
  return String(value)
}

function getTypeLabel(value) {
  if (value === null) return 'null'
  if (Array.isArray(value)) return `Array(${value.length})`
  if (value instanceof Map) return `Map(${value.size})`
  if (value instanceof Set) return `Set(${value.size})`
  if (typeof value === 'object') {
    const keys = Object.keys(value)
    return `Object { ${keys.length} key${keys.length !== 1 ? 's' : ''} }`
  }
  return typeof value
}

let handler = async (m, { text, usedPrefix }) => {
  const query = (text || '').trim()
  if (!query) {
    return m.reply(
      `🔬 *VARDUMP*\n\n> Inspect nilai variabel atau path database object\n\n*Contoh:*\n` +
      `> \`${usedPrefix}vardump db.users\`\n` +
      `> \`${usedPrefix}vardump db.chats\`\n` +
      `> \`${usedPrefix}vardump db.settings\`\n` +
      `> \`${usedPrefix}vardump config.prefix\`\n` +
      `> \`${usedPrefix}vardump config.owner\`\n\n` +
      `*Path support:*\n> dot notation: \`db.users.62xxx\`\n> bracket notation: \`db.users["62xxx"]\`\n\n` +
      `> Method call tidak didukung. Path sensitif (token/secret/password/dll) ditolak.`
    )
  }
  if (/\.\w+\(/.test(query)) {
    return m.reply(`❌ *VARDUMP*\n\n> Method call tidak didukung\n> Hanya path properti (dot/bracket notation).`)
  }
  const rootScope = { db: (global.db && global.db.data) || {}, config: safeConfig() }
  const rootKey = query.split('.')[0].split('[')[0]
  if (!Object.prototype.hasOwnProperty.call(rootScope, rootKey)) {
    return m.reply(`❌ *Root tidak dikenal:* \`${rootKey}\`\n\n> Root yang tersedia: \`db\`, \`config\``)
  }
  const segments = query.replace(/\['"]?([^\]'"]+)['"]?\]/g, '.$1').split('.').filter(Boolean)
  if (segments.some(s => SENSITIVE.test(s) || FORBIDDEN_SEG.test(s))) {
    return m.reply(`❌ *Path ditolak:* mengandung segmen sensitif atau terlarang.\n\n> vardump tidak menampilkan token/secret/password/API key.`)
  }
  let resolvedValue
  let resolveError = null
  try {
    resolvedValue = resolvePathSafe(rootScope, query)
  } catch (err) {
    resolveError = err
  }
  if (resolveError) {
    return m.reply(`❌ *ERROR RESOLVING PATH*\n\n\`\`\`${resolveError.message}\`\`\``)
  }
  const typeLabel = getTypeLabel(resolvedValue)
  let outputStr = formatOutput(resolvedValue)
  const MAX_LEN = 3500
  let truncated = false
  if (outputStr.length > MAX_LEN) {
    outputStr = outputStr.slice(0, MAX_LEN)
    truncated = true
  }
  const teks =
    `🔬 *VARDUMP*\n\n` +
    `╭┈┈⬡「 📋 *INFO* 」\n┃ 📍 Path: \`${query}\`\n┃ 🏷️ Type: ${typeLabel}\n╰┈┈⬡\n\n` +
    `\`\`\`${outputStr}\`\`\`` +
    (truncated ? '\n\n> ⚠️ Output dipotong (terlalu panjang)' : '')
  return m.reply(teks)
}
handler.help = ['vardump <path>']
handler.tags = ['owner']
handler.command = /^(dbdump|dbpath|dumpvar|vardump|vd|dum|va)$/i
handler.rowner = true

module.exports = handler
