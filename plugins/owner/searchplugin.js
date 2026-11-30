// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/searchplugin.js — Stage 5 Batch A, 2026-11-29.
// Cari dan tampilkan info plugin target.
// Perubahan: kontrak xorizn ({config, handler}, registry getAllPlugins) diganti
// kontrak handler wabot-aq; pencarian dilakukan dengan MEMBACA FILE sebagai teks
// dan mem-parsing handler.command/help/tags/flag (TIDAK me-require file —
// sumber me-require ulang file plugin, yang menjalankan ulang kode plugin).
// Cocokkan nama file ATAU salah satu command. Hanya-baca, tidak mengubah apa pun.
// Owner-only (rowner).
const fs = require('fs')
const path = require('path')

function parsePluginFile(filePath) {
  let code
  try { code = fs.readFileSync(filePath, 'utf8') } catch { return null }
  const info = { file: path.basename(filePath), filePath }
  const cmdMatch = code.match(/handler\.command\s*=\s*(\/(?:[^/\\]|\\.)+\/[a-z]*|\[[^\]]*\])/)
  if (cmdMatch) {
    const raw = cmdMatch[1].trim()
    if (raw.startsWith('/')) {
      const body = raw.slice(1, raw.lastIndexOf('/'))
      info.commands = body.split('|').map(s => s.replace(/\\(.)/g, '$1').replace(/^\^|\$$/g, '').replace(/[()]/g, '')).filter(Boolean)
    } else {
      info.commands = [...raw.matchAll(/['"`]([^'"`]+)['"`]/g)].map(x => x[1])
    }
  } else {
    info.commands = []
  }
  const helpMatch = code.match(/handler\.help\s*=\s*\[([^\]]*)\]/)
  info.help = helpMatch ? [...helpMatch[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map(x => x[1]) : []
  const tagsMatch = code.match(/handler\.tags\s*=\s*\[([^\]]*)\]/)
  info.tags = tagsMatch ? [...tagsMatch[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map(x => x[1]) : []
  info.rowner = /handler\.rowner\s*=\s*true/.test(code)
  info.owner = /handler\.owner\s*=\s*true/.test(code)
  info.premium = /handler\.premium\s*=\s*true/.test(code)
  info.admin = /handler\.admin\s*=\s*true/.test(code)
  info.group = /handler\.group\s*=\s*true/.test(code)
  info.private = /handler\.private\s*=\s*true/.test(code)
  info.limit = /handler\.limit\s*=\s*true/.test(code)
  return info
}

function scanPlugins(dir, out = []) {
  let entries
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const e of entries) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) scanPlugins(p, out)
    else if (e.isFile() && /\.m?js$/.test(e.name)) {
      const info = parsePluginFile(p)
      if (info) out.push(info)
    }
  }
  return out
}

let handler = async (m, { text, usedPrefix }) => {
  const name = (text || '').trim().toLowerCase()
  if (!name) {
    return m.reply(
      `🔍 *SEARCH PLUGIN*\n\n> Cari dan tampilkan info plugin\n\n*Cari berdasarkan nama file atau command:*\n` +
      `> \`${usedPrefix}splugin sticker\`\n> \`${usedPrefix}splugin menu\``
    )
  }
  const pluginsDir = path.join(process.cwd(), 'plugins')
  const all = scanPlugins(pluginsDir)
  const hits = all.filter(p => {
    const base = p.file.replace(/\.m?js$/, '').toLowerCase()
    if (base === name || base.includes(name)) return true
    return (p.commands || []).some(c => c.toLowerCase() === name || c.toLowerCase().includes(name))
  })
  if (!hits.length) return m.reply(`❌ *TIDAK DITEMUKAN*\n\n> Plugin \`${name}\` tidak ditemukan`)
  if (hits.length > 1) {
    const list = hits.slice(0, 10).map((p, i) => `${i + 1}. \`${p.file}\` — ${(p.commands || []).join(', ') || '-'}`).join('\n')
    return m.reply(`🔍 *${hits.length} PLUGIN COCOK:*\n\n${list}\n\n> Persempit dengan nama yang lebih spesifik.`)
  }
  const info = hits[0]
  return m.reply(
    `📋 *INFO PLUGIN*\n\n` +
    `📛 Nama file: \`${info.file}\`\n` +
    `🏷️ Command: \`${(info.commands || []).join(', ') || '-'}\`\n` +
    `📁 Kategori: \`${(info.tags || []).join(', ') || '-'}\`\n` +
    `📝 Help: \`${(info.help || []).join(' | ') || '-'}\`\n\n` +
    `🔓 Rowner: ${info.rowner ? '✅ Ya' : '❌ Tidak'}\n` +
    `👑 Owner: ${info.owner ? '✅ Ya' : '❌ Tidak'}\n` +
    `💎 Premium: ${info.premium ? '✅ Ya' : '❌ Tidak'}\n` +
    `🛡️ Admin: ${info.admin ? '✅ Ya' : '❌ Tidak'}\n` +
    `👥 Group: ${info.group ? '✅ Ya' : '❌ Tidak'}\n` +
    `🔒 Private: ${info.private ? '✅ Ya' : '❌ Tidak'}\n` +
    `🎫 Limit: ${info.limit ? '✅ Ya' : '❌ Tidak'}`
  )
}
handler.help = ['splugin <nama/command>']
handler.tags = ['owner']
handler.command = /^(findplugin|infoplugin|searchplugin|splugin|fin|nf|sea|spl)$/i
handler.rowner = true

module.exports = handler
