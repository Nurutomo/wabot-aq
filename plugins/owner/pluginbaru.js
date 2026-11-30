// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Adaptasi Stage 11 Batch C (2026-11-29) dari RYO-YAMADA-MD (GPL-3.0-or-later)
// untuk wabot-aq (Baileys 7 + lowdb target). Sumber: plugins/owner/pluginbaru.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); handler.rowner = true
// ditegakkan dispatcher lewat lib/permission.js (checkAccess).
// Tanpa patch fungsional: hanya daftar read-only 10 plugin terbaru (mtime)
// di folder plugins/; petunjuk `.gp` di akhir valid di target
// (plugins/owner/getplugins.js: /^(getp|gp|getplugins|getplugin)$/i).
// Isi sumber dipertahankan.
const fs = require('fs')
const path = require('path')

let handler = async (m, { conn, usedPrefix, command }) => {
  const pluginsDir = path.join(process.cwd(), 'plugins')

  if (!fs.existsSync(pluginsDir)) {
    return m.reply('❌ Folder plugins tidak ditemukan.')
  }

  const getFilesRecursively = (dir) => {
    let results = []
    const list = fs.readdirSync(dir)

    list.forEach(file => {
      const filePath = path.join(dir, file)
      const stat = fs.statSync(filePath)

      if (stat && stat.isDirectory()) {
        results = results.concat(getFilesRecursively(filePath))
      } else if (file.endsWith('.js')) {
        const relativePath = path.relative(pluginsDir, filePath).replace(/\\/g, '/')
        results.push({
          path: relativePath,
          mtime: stat.mtimeMs
        })
      }
    })

    return results
  }

  const files = getFilesRecursively(pluginsDir)

  if (files.length === 0) {
    return m.reply('📦 Tidak ada plugin yang ditemukan.')
  }

  files.sort((a, b) => b.mtime - a.mtime)

  const latest = files.slice(0, 10)

  let caption = `*\`DAFTAR PLUGIN TERBARU\`*\n\n`

  latest.forEach((file, index) => {
    const date = new Date(file.mtime).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      dateStyle: 'medium',
      timeStyle: 'short'
    })
    caption += `${index + 1}. *${file.path}*\n   🕒 ${date}\n\n`
  })

  caption += `💡 Gunakan *${usedPrefix}gp <path>* untuk mengambil source code.`

  await m.reply(caption.trim())
}

handler.help = ['newplugin', 'pluginbaru']
handler.tags = ['owner']
handler.command = /^(newplugin|pluginbaru|np)$|^newp$|^pru$/i
handler.rowner = true

module.exports = handler