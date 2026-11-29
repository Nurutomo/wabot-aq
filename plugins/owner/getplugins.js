// Diadaptasi dari HITOSHIMD-V4 (MIT) plugins/owner/getplugins.js — Stage 5 Batch A, 2026-11-29.
// Perubahan: kontrak handler wabot-aq; JALUR DIPERKETAT — nama file harus basename
// *.js tanpa '/' atau '..' (sumber memakai './plugins/' + text mentah sehingga
// '../config.js' bisa terbaca dari chat); pencarian rekursif di plugins/;
// kirim via conn.sendFile target; owner-only (rowner).
const fs = require('fs')
const path = require('path')

let handler = async (m, { conn, text, usedPrefix }) => {
  const name = (text || '').trim()
  if (!name) throw `Masukkan nama file plugin!\nContoh: ${usedPrefix}getplugin waifu.js`
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]*\.js$/.test(name) || name.includes('..')) {
    throw 'Nama file tidak valid. Hanya nama file *.js di dalam folder plugins (tanpa path).'
  }
  const pluginsDir = path.join(process.cwd(), 'plugins')
  let filePath = null
  const walk = (dir) => {
    let entries
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (filePath) return
      const p = path.join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name.toLowerCase() === name.toLowerCase()) filePath = p
    }
  }
  walk(pluginsDir)
  if (!filePath) throw `File plugin ${name} tidak ditemukan!`
  const buf = fs.readFileSync(filePath)
  await conn.sendFile(m.chat, buf, path.basename(filePath), `📦 *Plugin: ${path.basename(filePath)}*`, m)
}
handler.help = ['getplugin <namafile.js>']
handler.tags = ['owner']
handler.command = /^(getp|gp|getplugins|getplugin|gt|gtp)$/i
handler.rowner = true

module.exports = handler
