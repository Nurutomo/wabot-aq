// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/snippet.js — Stage 5 Batch A, 2026-11-29.
// Simpan snippet kode: .snippet add <nama> | <kode>, .snippet get <nomor|nama>,
// .snippet list, .snippet del <nomor|nama>; alias addcode/savecode, showcode,
// listcode/codelist, delcode/delsnippet.
// Perubahan: kontrak xorizn ({config, handler}, db getDatabase, AIRich, upload
// Catbox) diganti kontrak handler wabot-aq + global.db.data.snippets (store
// baru di database.json, maks 200 snippet, kode maks 4000 karakter).
// TIDAK DIPORT: lampiran gambar + upload Catbox (butuh AIRich & upload eksternal)
// — snippet di sini teks/kode saja. Owner-only (rowner).
function getSnippets() {
  if (!global.db.data.snippets || typeof global.db.data.snippets !== 'object') {
    global.db.data.snippets = {}
  }
  return global.db.data.snippets
}

async function saveDb() {
  if (global.db.write) await global.db.write()
}

function resolveKey(input, snippets) {
  const trimmed = String(input || '').trim()
  const keys = Object.keys(snippets)
  if (/^\d+$/.test(trimmed)) {
    const idx = parseInt(trimmed, 10) - 1
    return keys[idx] ?? null
  }
  return snippets[trimmed] ? trimmed : null
}

const MAX_SNIPPETS = 200
const MAX_CODE = 4000

let handler = async (m, { text, usedPrefix, command }) => {
  const usedAlias = (command || '').toLowerCase()
  const raw = (text || '').trim()
  const aliasMap = {
    addcode: 'add', savecode: 'add',
    showcode: 'get',
    listcode: 'list', codelist: 'list',
    delcode: 'del', delsnippet: 'del',
  }
  let sub, rest
  if (aliasMap[usedAlias]) {
    sub = aliasMap[usedAlias]
    rest = raw
  } else {
    const parts = raw.split(' ')
    sub = (parts.shift() || '').toLowerCase()
    rest = parts.join(' ')
  }
  if (!sub || !['add', 'get', 'list', 'del'].includes(sub)) {
    return m.reply(
      `📦 *SNIPPET*\n\n` +
      `> \`${usedPrefix}snippet add <nama> | <kode>\`\n` +
      `> \`${usedPrefix}snippet get <nomor|nama>\`\n` +
      `> \`${usedPrefix}snippet list\`\n` +
      `> \`${usedPrefix}snippet del <nomor|nama>\``
    )
  }
  const snippets = getSnippets()
  if (sub === 'add') {
    const [name, ...contentParts] = rest.split('|')
    const key = (name || '').trim()
    const content = contentParts.join('|').trim()
    if (!key || !content) {
      return m.reply(`❌ Format salah.\n\nContoh:\n${usedPrefix}snippet add fixSticker | const x = 1;`)
    }
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(key)) {
      return m.reply('❌ Nama snippet hanya boleh huruf, angka, _ dan -, maks 40 karakter.')
    }
    if (content.length > MAX_CODE) return m.reply(`❌ Kode terlalu panjang (maks ${MAX_CODE} karakter).`)
    if (!snippets[key] && Object.keys(snippets).length >= MAX_SNIPPETS) {
      return m.reply(`❌ Sudah ada ${MAX_SNIPPETS} snippet. Hapus dulu yang tidak dipakai.`)
    }
    snippets[key] = { content, savedAt: new Date().toISOString(), savedBy: m.sender }
    await saveDb()
    return m.reply(`✅ Snippet "*${key}*" tersimpan.`)
  }
  if (sub === 'get') {
    const key = resolveKey(rest, snippets)
    if (!key) return m.reply(`❌ Snippet "${rest.trim()}" tidak ditemukan.`)
    const snip = snippets[key]
    const idx = Object.keys(snippets).indexOf(key) + 1
    const code = snip.content.length > 3500 ? snip.content.slice(0, 3500) + '\n…(dipotong)' : snip.content
    return m.reply(
      `📌 *${key}*\nNomor: ${idx} • Disimpan: ${new Date(snip.savedAt).toLocaleString('id-ID')}\n\n` +
      '```javascript\n' + code + '\n```'
    )
  }
  if (sub === 'list') {
    const keys = Object.keys(snippets)
    if (!keys.length) return m.reply('📭 Belum ada snippet tersimpan.')
    const rows = keys.map((k, i) => `${i + 1}. ${k} (${snippets[k].content.length} char, ${new Date(snippets[k].savedAt).toLocaleDateString('id-ID')})`).join('\n')
    return m.reply(`📋 *Daftar Snippet* (${keys.length})\n\n${rows}\n\n> Gunakan ${usedPrefix}snippet get <nomor|nama> untuk lihat isinya`)
  }
  if (sub === 'del') {
    const key = resolveKey(rest, snippets)
    if (!key) return m.reply(`❌ Snippet "${rest.trim()}" tidak ditemukan.`)
    delete snippets[key]
    await saveDb()
    return m.reply(`🗑️ Snippet "*${key}*" dihapus.`)
  }
}
handler.help = ['snippet <add|get|list|del>', 'addcode <nama> | <kode>']
handler.tags = ['owner']
handler.command = /^(addcode|codelist|delcode|delsnippet|listcode|savecode|showcode|snippet|addc|cod|delc|dls|lie|sav|sho|sni)$/i
handler.rowner = true

module.exports = handler
