// Stage 5 Batch C #119 — hapus file plugin (adaptasi HITOSHIMD-V4 plugins/owner/delplugins.js, MIT)
// PENGERASAN dari sumber: sumber memakai "./plugins/" + text.toLowerCase()
// tanpa validasi — "../" bisa keluar dari folder plugins (path traversal) dan
// file langsung dihapus tanpa backup. Versi target: path harus tetap di dalam
// plugins/, harus .js, dan file dibackup dulu ke <nama>.bak.delplugin sebelum
// dihapus. Gate: handler.rowner (sumber isCreator).
const fs = require('fs')
const path = require('path')

const PLUGINS_DIR = path.join(__dirname, '..')

let handler = async (m, { text }) => {
    if (!text) return m.reply('Nama file plugins?\nContoh: .delplugin owner/namafile.js')
    const rel = String(text).trim().replace(/\\/g, '/')
    if (!rel.endsWith('.js') || rel.startsWith('/') || rel.split('/').includes('..')) {
        return m.reply('Nama file tidak valid. Pakai path relatif di dalam folder plugins, berakhiran .js (tanpa ..).')
    }
    const target = path.resolve(PLUGINS_DIR, rel)
    if (!target.startsWith(PLUGINS_DIR + path.sep) || !target.endsWith('.js')) {
        return m.reply('Nama file tidak valid.')
    }
    if (!fs.existsSync(target)) return m.reply('File plugins tidak ditemukan!')
    const backup = target + '.bak.delplugin'
    fs.copyFileSync(target, backup)
    fs.unlinkSync(target)
    return m.reply(`Berhasil menghapus file plugins *${rel}*\nBackup: *${rel}.bak.delplugin*`)
}

handler.help = ['delplugin <namafile.js>']
handler.tags = ['owner']
handler.command = /^(delplugins|delplugin|delp|dlp)$/i
handler.rowner = true

module.exports = handler
