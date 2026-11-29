// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/dbquery.js — Stage 5 Batch A, 2026-11-29.
// Query database langsung TANPA eval (path walk biasa, seperti sumber).
// Perubahan: kontrak xorizn ({config, handler}, db getDatabase) diganti kontrak
// handler wabot-aq + global.db.data target.
// VARIAN READ-ONLY (disengaja): subcommand sumber `set`, `del`, dan `flush`
// TIDAK dipasang — mutasi database.json dari chat (mis. salah ketik
// `.db del users`) berisiko merusak data bot; edit database dilakukan lewat
// terminal dengan backup. Yang dipasang: stores, get, keys, count, search, help.
// Store target: users, chats, settings, stats, msgs, sticker, snippets.
// Output dibatasi (get 3000 char, keys maks 100, search maks 20 hasil).
// Owner-only (rowner).
const util = require('util')

const VALID_STORES = ['users', 'chats', 'settings', 'stats', 'msgs', 'sticker', 'snippets']
const MAX_KEYS_DISPLAY = 100
const MAX_OUTPUT = 3000

function fmt(value) {
  if (value === undefined) return 'undefined'
  if (value === null) return 'null'
  if (typeof value === 'function') return `[Function: ${value.name || 'anonymous'}]`
  if (typeof value === 'object') {
    try {
      return util.inspect(value, { depth: 3, maxArrayLength: 30, breakLength: 80, compact: false, colors: false })
    } catch {
      return String(value)
    }
  }
  return String(value)
}

function getTypeLabel(value) {
  if (value === null) return 'null'
  if (Array.isArray(value)) return `Array(${value.length})`
  if (typeof value === 'object') {
    const keys = Object.keys(value)
    return `Object { ${keys.length} key${keys.length !== 1 ? 's' : ''} }`
  }
  return typeof value
}

function getNestedValue(obj, pathStr) {
  // Jalan path dengan pencocokan terpanjang dulu: kunci target bisa mengandung
  // titik (mis. JID '6281234567890@s.whatsapp.net'), jadi '.' TIDAK selalu
  // pemisah — coba sisa path utuh sebagai satu kunci sebelum memecahnya.
  const parts = String(pathStr).replace(/\['"]?([^\]'"]+)['"]?\]/g, '.$1').split('.').filter(Boolean)
  let cur = obj
  let i = 0
  while (i < parts.length) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined
    let matched = false
    for (let j = parts.length; j > i; j--) {
      const key = parts.slice(i, j).join('.')
      if (Object.prototype.hasOwnProperty.call(cur, key)) { cur = cur[key]; i = j; matched = true; break }
    }
    if (!matched) return undefined
  }
  return cur
}

function parseStorePath(pathStr) {
  const parts = String(pathStr || '').split('.')
  return { store: parts[0], rest: parts.slice(1).join('.') }
}

function truncate(text) {
  if (text.length > MAX_OUTPUT) return { text: text.slice(0, MAX_OUTPUT), truncated: true }
  return { text, truncated: false }
}

const SUBCOMMANDS = {
  stores: 'stores — Lihat semua store dan ukurannya',
  get: 'get <store[.path]> — Lihat nilai',
  keys: 'keys <store[.path]> — Lihat daftar key',
  count: 'count <store> — Hitung isi store',
  search: 'search <store> <field> <query> — Cari entries berdasarkan field',
  help: 'help — Tampilkan bantuan ini',
}

let handler = async (m, { args, usedPrefix, command }) => {
  const sub = ((args[0] || '').toLowerCase())
  const data = (global.db && global.db.data) || {}
  if (!sub || sub === 'help') {
    const lines = Object.values(SUBCOMMANDS).map(v => `> \`${usedPrefix}${command} ${v}\``).join('\n')
    return m.reply(
      `🗄️ *DBQUERY (READ-ONLY)*\n\nQuery database langsung tanpa eval\n\n` +
      `*Stores:* \`${VALID_STORES.join(' · ')}\`\n\n*Subcommands:*\n${lines}\n\n` +
      `> ⚠️ Varian ini hanya-baca: \`set\`/\`del\` sengaja tidak dipasang (edit DB lewat terminal + backup).`
    )
  }
  if (sub === 'stores') {
    const lines = VALID_STORES.map(s => {
      const d = data[s]
      if (Array.isArray(d)) return `┃ 📦 ${s}: Array(${d.length})`
      if (d && typeof d === 'object') return `┃ 📦 ${s}: Object { ${Object.keys(d).length} keys }`
      return `┃ 📦 ${s}: ${fmt(d)}`
    }).join('\n')
    return m.reply(`🗄️ *DB STORES*\n\n╭┈┈⬡「 📊 *OVERVIEW* 」\n${lines}\n╰┈┈⬡`)
  }
  if (sub === 'get') {
    const pathStr = args[1]
    if (!pathStr) return m.reply(`❌ Usage: \`${usedPrefix}${command} get <store[.path]>\``)
    const { store, rest } = parseStorePath(pathStr)
    if (!VALID_STORES.includes(store)) {
      return m.reply(`❌ Store tidak valid: \`${store}\`\n> Pilihan: \`${VALID_STORES.join(', ')}\``)
    }
    const storeData = data[store]
    const value = rest ? getNestedValue(storeData, rest) : storeData
    const { text, truncated } = truncate(fmt(value))
    const typeLabel = getTypeLabel(value)
    return m.reply(
      `🗄️ *DB GET*\n\n╭┈┈⬡「 📋 *INFO* 」\n┃ 📍 path: \`${pathStr}\`\n┃ 🏷️ type: ${typeLabel}\n╰┈┈⬡\n\n\`\`\`${text}\`\`\`` +
      (truncated ? '\n\n> ⚠️ Output dipotong (terlalu panjang)' : '')
    )
  }
  if (sub === 'keys') {
    const pathStr = args[1]
    if (!pathStr) return m.reply(`❌ Usage: \`${usedPrefix}${command} keys <store[.path]>\``)
    const { store, rest } = parseStorePath(pathStr)
    if (!VALID_STORES.includes(store)) {
      return m.reply(`❌ Store tidak valid: \`${store}\`\n> Pilihan: \`${VALID_STORES.join(', ')}\``)
    }
    const storeData = data[store]
    const target = rest ? getNestedValue(storeData, rest) : storeData
    if (target === null || target === undefined) {
      return m.reply(`❌ Path \`${pathStr}\` tidak ditemukan.`)
    }
    let keys
    if (Array.isArray(target)) keys = target.map((_, i) => `[${i}]`)
    else if (typeof target === 'object') keys = Object.keys(target)
    else {
      return m.reply(`🗄️ *DB KEYS*\n\n> \`${pathStr}\` adalah nilai primitif, bukan object\n> Type: ${typeof target}, Value: \`${target}\``)
    }
    const total = keys.length
    const displayed = keys.slice(0, MAX_KEYS_DISPLAY)
    const keyList = displayed.map((k, i) => {
      const val = Array.isArray(target) ? target[i] : target[k]
      return `  [${i + 1}] ${k} → ${getTypeLabel(val)}`
    }).join('\n')
    return m.reply(
      `🗄️ *DB KEYS*\n\n╭┈┈⬡「 📋 *INFO* 」\n┃ 📍 path: \`${pathStr}\`\n┃ 🔢 total: ${total} keys\n╰┈┈⬡\n\n\`\`\`${keyList}\`\`\`` +
      (total > MAX_KEYS_DISPLAY ? `\n\n> ⚠️ Hanya menampilkan ${MAX_KEYS_DISPLAY} dari ${total} keys` : '')
    )
  }
  if (sub === 'count') {
    const store = args[1]
    if (!store) return m.reply(`❌ Usage: \`${usedPrefix}${command} count <store>\``)
    if (!VALID_STORES.includes(store)) {
      return m.reply(`❌ Store tidak valid: \`${store}\`\n> Pilihan: \`${VALID_STORES.join(', ')}\``)
    }
    const d = data[store]
    let count
    if (Array.isArray(d)) count = d.length
    else if (d && typeof d === 'object') count = Object.keys(d).length
    else count = d === undefined ? 0 : 1
    return m.reply(`🗄️ *DB COUNT*\n\n> Store \`${store}\`: *${count}*`)
  }
  if (sub === 'search') {
    const store = args[1]
    const field = args[2]
    const query = args.slice(3).join(' ')
    if (!store || !field || !query) {
      return m.reply(`❌ Usage: \`${usedPrefix}${command} search <store> <field> <query>\`\nContoh: \`${usedPrefix}${command} search users name budi\``)
    }
    if (!VALID_STORES.includes(store)) {
      return m.reply(`❌ Store tidak valid: \`${store}\`\n> Pilihan: \`${VALID_STORES.join(', ')}\``)
    }
    const d = data[store]
    if (!d || typeof d !== 'object') return m.reply(`❌ Store \`${store}\` kosong atau bukan object.`)
    const q = query.toLowerCase()
    const hits = []
    for (const [k, v] of Object.entries(d)) {
      if (hits.length >= 20) break
      if (v && typeof v === 'object' && String(v[field] ?? '').toLowerCase().includes(q)) {
        hits.push(`• \`${k}\` — ${field}: ${String(v[field]).slice(0, 80)}`)
      }
    }
    if (!hits.length) return m.reply(`🔍 *DB SEARCH*\n\n> Tidak ada hasil untuk \`${field}\` mengandung "${query}" di store \`${store}\`.`)
    return m.reply(`🔍 *DB SEARCH* (${hits.length} hasil)\n\n${hits.join('\n')}`)
  }
  return m.reply(`❌ Subcommand tidak dikenal: ${sub}\n\nPakai: \`${usedPrefix}${command} help\` untuk daftar subcommand.`)
}
handler.help = ['db <stores|get|keys|count|search|help>']
handler.tags = ['owner']
handler.command = /^(db|dbq|dbquery|dq|dbqu)$/i
handler.rowner = true

module.exports = handler
