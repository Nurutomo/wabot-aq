// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/renamepg.js — Stage 5 Batch A, 2026-11-29.
// Rename file plugin di folder plugins/.
// Perubahan: kontrak xorizn ({config, handler}, hotReloadPlugin) diganti kontrak
// handler wabot-aq; hotReload tidak dipanggil — target memuat ulang plugin
// lewat file watcher (lib/plugin-loader.js + main.js), jadi rename langsung
// dikenali bot tanpa restart.
// PENGAMAN: kedua nama harus basename *.js (tanpa path, tanpa '..'); file asal
// harus ada di plugins/; file tujuan TIDAK boleh sudah ada (tidak menimpa).
// PERINGATAN: rename mengubah kunci plugin (path relatif) — statistik/cooldown
// yang tersimpan untuk nama lama tidak ikut pindah. Owner-only (rowner).
const fs = require('fs')
const path = require('path')

const PLUGINS_DIR = path.join(process.cwd(), 'plugins')
const NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9._-]*\.js$/

function findPluginFile(pluginName) {
  const walk = (dir) => {
    let entries
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return null }
    for (const e of entries) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) {
        const found = walk(p)
        if (found) return found
      } else if (e.name.toLowerCase() === `${pluginName}.js`) {
        return { filePath: p, folderPath: dir, file: e.name }
      }
    }
    return null
  }
  return walk(PLUGINS_DIR)
}

let handler = async (m, { args, usedPrefix }) => {
  const oldRaw = (args[0] || '').replace(/\.js$/, '')
  const newRaw = (args[1] || '').replace(/\.js$/, '')
  if (!oldRaw || !newRaw) {
    return m.reply(
      `✏️ *RENAME PLUGIN*\n\n> \`${usedPrefix}renamepg <namalama.js> <namabaru.js>\`\n\n` +
      `> Contoh:\n> \`${usedPrefix}renamepg wa-me wa-me-v2\``
    )
  }
  const oldName = `${oldRaw}.js`
  const newName = `${newRaw}.js`
  if (!NAME_RE.test(oldName) || !NAME_RE.test(newName) || oldName.includes('..') || newName.includes('..')) {
    return m.reply('❌ Nama file tidak valid. Hanya nama file *.js tanpa path (huruf, angka, titik, _ dan -).')
  }
  if (oldName.toLowerCase() === newName.toLowerCase()) {
    return m.reply('❌ Nama lama dan nama baru sama.')
  }
  const found = findPluginFile(oldRaw.toLowerCase())
  if (!found) return m.reply(`❌ Plugin "${oldName}" tidak ditemukan di folder plugins.`)
  const newFilePath = path.join(found.folderPath, newName)
  if (fs.existsSync(newFilePath)) {
    return m.reply(`❌ File tujuan "${newName}" sudah ada di folder yang sama. Rename dibatalkan (tidak menimpa).`)
  }
  try {
    fs.renameSync(found.filePath, newFilePath)
  } catch (e) {
    return m.reply(`❌ Gagal rename: ${e.message}`)
  }
  return m.reply(
    `✅ *Plugin berhasil di-rename*\n\n> 📁 Folder: \`${path.relative(process.cwd(), found.folderPath)}\`\n` +
    `> Lama: \`${found.file}\`\n> Baru: \`${newName}\`\n\n` +
    `> Bot memuat ulang plugin lewat file watcher — tidak perlu restart.`
  )
}
handler.help = ['renamepg <lama.js> <baru.js>']
handler.tags = ['owner']
handler.command = /^(renamapl|renamepg|renamepl|renameplugin|rn|rnm|rnmp|rin)$/i
handler.rowner = true

module.exports = handler
