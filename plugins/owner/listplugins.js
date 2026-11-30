// Stage 5 Batch C #120 — daftar file plugin (adaptasi HITOSHIMD-V4 plugins/owner/listplugins.js, MIT)
// Perubahan dari sumber: path './plugins' (relatif terhadap cwd, rapuh) diganti
// path absolut dari __dirname; logika rekursif dipertahankan. Read-only, tanpa
// tulis/hapus file. Gate: handler.rowner (sumber isCreator).
const fs = require('fs')
const path = require('path')

const PLUGINS_DIR = path.join(__dirname, '..')

let handler = async (m) => {
    const getAllPlugins = (dir) => {
        let results = []
        const files = fs.readdirSync(dir)
        for (const file of files) {
            const fullPath = path.join(dir, file)
            if (fs.statSync(fullPath).isDirectory()) {
                results = results.concat(getAllPlugins(fullPath))
            } else if (file.endsWith('.js')) {
                results.push(path.relative(PLUGINS_DIR, path.resolve(fullPath)))
            }
        }
        return results
    }
    let dir
    try {
        dir = getAllPlugins(PLUGINS_DIR)
    } catch (e) {
        return m.reply(`❌ Gagal membaca folder plugins: ${e.message}`)
    }
    if (!dir.length) return m.reply('Tidak ada file plugins')
    let teks = `\n*Daftar plugin (${dir.length} file):*\n`
    for (let e of dir) teks += `* ${e}\n`
    m.reply(teks)
}

handler.help = ['listplugins']
handler.tags = ['owner']
handler.command = /^(listplugin|listplugins|lstp|lns)$/i
handler.rowner = true

module.exports = handler
