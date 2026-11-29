// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/owner/carinamaplugin.js (ISC)
// untuk wabot-aq — 2026-11-29 (Stage 5 Batch B).
// Adaptasi: kontrak xorizn ({config, handler}, m.reply/m.react, require() tiap file
// plugin buat baca config) -> handler wabot-aq. File plugin TIDAK di-require
// (hindari eksekusi kode apa pun saat chat); semua info dibaca STATIS dari teks
// file: handler.command (regex/array/string), handler.help, handler.tags, flag
// rowner/owner/mods/premium — plus pola command:/name:/alias: buat plugins-foreign.
// Scan: plugins/ + plugins-foreign/ (rekursif, lewati node_modules/.git).
// Command dipertahankan: carinamaplugin, cnp, namafile. Owner-only (rowner).
'use strict'
const fs = require('fs')
const path = require('path')

const MAX_RESULTS = 10
const MAX_FILES = 5000
const SKIP_DIRS = new Set(['node_modules', '.git'])

function walkJs(dir, out) {
  if (out.length >= MAX_FILES) return
  let entries
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const e of entries) {
    if (out.length >= MAX_FILES) return
    const full = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue
      walkJs(full, out)
    } else if (e.isFile() && e.name.endsWith('.js')) {
      out.push(full)
    }
  }
}

function extractStrings(inner) {
  const out = []
  const re = /['"]([^'"]+)['"]/g
  let m
  while ((m = re.exec(inner)) !== null) out.push(m[1])
  return out
}

// Ambil alternatif literal dari pola sederhana ^(a|b|c)$ ; null bila pola kompleks.
function literalAlternatives(body) {
  let b = body.trim()
  if (b.startsWith('^')) b = b.slice(1)
  if (b.endsWith('$')) b = b.slice(0, -1)
  if (!/^\(.+\)$/.test(b)) return null
  const inner = b.slice(1, -1)
  if (/[()[\]{}?*+]/.test(inner.replace(/\\./g, ''))) return null
  return inner.split('|').map(s => s.replace(/\\(.)/g, '$1')).filter(Boolean)
}

function parsePluginFile(filePath, relPath) {
  let src
  try { src = fs.readFileSync(filePath, 'utf8') } catch { return null }
  const info = {
    file: path.basename(filePath),
    path: relPath,
    category: path.basename(path.dirname(filePath)),
    commands: [],
    pattern: '',
    help: [],
    tags: [],
    flags: [],
  }
  // handler.command = /.../flags
  const reMatch = src.match(/handler\.command\s*=\s*(\/(?:[^/\\]|\\.)+\/[a-z]*)/)
  if (reMatch) {
    info.pattern = reMatch[1]
    try {
      const lit = reMatch[1]
      const last = lit.lastIndexOf('/')
      const re = new RegExp(lit.slice(1, last), lit.slice(last + 1))
      // Pola catch-all (cocok string kosong, mis. /(?:)/i di exec.js) tidak
      // memberi info — jangan dipakai buat matching.
      if (!re.test('')) {
        info.regex = re
        const alts = literalAlternatives(lit.slice(1, last))
        if (alts) info.commands.push(...alts)
      }
    } catch { /* pola tidak bisa dikompilasi: abaikan */ }
  }
  // handler.command = ['a', 'b'] / handler.command = 'a'
  const arrMatch = src.match(/handler\.command\s*=\s*\[([^\]]*)\]/)
  if (arrMatch) info.commands.push(...extractStrings(arrMatch[1]))
  const strMatch = src.match(/handler\.command\s*=\s*['"]([^'"]+)['"]/)
  if (strMatch) info.commands.push(strMatch[1])
  // Gaya foreign (xorizn/dll): command: [...], name: 'x', alias: [...]
  const cmdArr = src.match(/(?:^|[^a-zA-Z0-9_.])command\s*:\s*\[([^\]]*)\]/m)
  if (cmdArr) info.commands.push(...extractStrings(cmdArr[1]))
  const nameMatch = src.match(/(?:^|[^a-zA-Z0-9_.])name\s*:\s*['"]([^'"]+)['"]/)
  if (nameMatch && !info.commands.includes(nameMatch[1])) info.commands.push(nameMatch[1])
  const aliasArr = src.match(/(?:^|[^a-zA-Z0-9_.])alias\s*:\s*\[([^\]]*)\]/m)
  if (aliasArr) info.commands.push(...extractStrings(aliasArr[1]))
  info.commands = [...new Set(info.commands)]
  // handler.help = [...] (maks 5 baris buat tampilan)
  const helpMatch = src.match(/handler\.help\s*=\s*\[([\s\S]*?)\]/)
  if (helpMatch) info.help = extractStrings(helpMatch[1]).slice(0, 5)
  const tagsMatch = src.match(/handler\.tags\s*=\s*\[([^\]]*)\]/)
  if (tagsMatch) info.tags = extractStrings(tagsMatch[1])
  for (const f of ['rowner', 'owner', 'mods', 'premium']) {
    if (new RegExp(`handler\\.${f}\\s*=\\s*true`).test(src)) info.flags.push(f)
  }
  return info
}

function matchInfo(info, keyword) {
  if (info.regex) {
    try { if (info.regex.test(keyword)) return 'exact' } catch { /* abaikan */ }
  }
  for (const c of info.commands) {
    const lc = c.toLowerCase()
    if (lc === keyword) return 'exact'
    if (lc.includes(keyword)) return 'partial'
  }
  if (info.file.toLowerCase().replace(/\.js$/, '').includes(keyword)) return 'partial'
  return null
}

let handler = async (m, { text, usedPrefix }) => {
  const keyword = (text || '').trim().toLowerCase()
  if (!keyword) {
    return m.reply(
      `⭐ *Cari Nama Plugin*\n\n` +
      `Kasih keyword-nya dulu ya~\n\n` +
      `*Cara pakai:*\n` +
      `*${usedPrefix}cnp <nama command atau alias>*\n\n` +
      `_Contoh: ${usedPrefix}cnp rvoown_\n` +
      `_Contoh: ${usedPrefix}cnp sticker_`
    )
  }

  const root = path.join(__dirname, '..', '..')
  const files = []
  for (const base of ['plugins', 'plugins-foreign']) walkJs(path.join(root, base), files)

  const results = []
  for (const f of files) {
    const info = parsePluginFile(f, path.relative(root, f))
    if (!info) continue
    const how = matchInfo(info, keyword)
    if (how) results.push({ info, exact: how === 'exact' })
  }
  results.sort((a, b) => (b.exact - a.exact))

  if (results.length === 0) {
    return m.reply(
      `⭐ *Cari Nama Plugin*\n\n` +
      `Gak ketemu plugin dengan keyword *"${keyword}"*~\n` +
      `Mungkin nama atau alias-nya beda. Coba keyword lain ya.`
    )
  }

  let out = `⭐ *Hasil Cari Plugin*\n\nKetemu *${results.length}* plugin untuk keyword *"${keyword}"*:\n\n`
  const shown = results.slice(0, MAX_RESULTS)
  shown.forEach(({ info }, i) => {
    const badges = []
    if (info.flags.includes('rowner')) badges.push('👑 R-Owner Only')
    else if (info.flags.includes('owner')) badges.push('👑 Owner Only')
    if (info.flags.includes('mods')) badges.push('🛡️ Mods')
    if (info.flags.includes('premium')) badges.push('💎 Premium')
    out += `*${i + 1}. ${info.file}*\n`
    out += `│ 📂 Path: \`${info.path}\`\n`
    out += `│ 📁 Kategori: \`${info.category}\`\n`
    if (info.commands.length) out += `│ 🏷️ Command: ${info.commands.map(c => `\`${c}\``).join(', ')}\n`
    else if (info.pattern) out += `│ 🏷️ Pola: \`${info.pattern}\`\n`
    if (info.tags.length) out += `│ 🔖 Tag: ${info.tags.join(', ')}\n`
    if (info.help.length) out += `│ 📝 Help: ${info.help.map(h => `\`${h}\``).join(', ')}\n`
    out += `│ 🔒 Akses: ${badges.length ? badges.join(', ') : 'Semua user'}\n\n`
  })
  if (results.length > MAX_RESULTS) out += `_...dan ${results.length - MAX_RESULTS} hasil lainnya._\n`
  out += `\n_Dipindai ${files.length} file plugin (statis, tanpa menjalankan kode)._`
  return m.reply(out)
}

handler.help = ['cnp <command/alias>', 'carinamaplugin <command/alias>', 'namafile <command/alias>']
handler.tags = ['owner']
handler.command = /^(carinamaplugin|cnp|namafile|crn|nam)$/i
handler.rowner = true

module.exports = handler
