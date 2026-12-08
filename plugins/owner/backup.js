// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari games-wabot (GPL-3.0-or-later)
// plugins/backup.js — salin database.json ke berkas lokal bertanggal.
// TIDAK mengirim database ke mana pun (hanya salinan lokal di folder bot),
// jadi aman dari aturan backup-mengirim-keluar.
// Patch lokal:
// - global.DATABASE.save() tidak ada di target (lowdb) -> global.db.write().
// - MessageType lama (@adiwajshing/baileys) dibuang; error cukup dicatat +
//   dibalas ke owner. Salin pakai copyFileSync (bukan callback).
// - DevMode tidak ada di target -> dibuang.
const fs = require('fs')
const path = require('path')

let handler = async (m) => {
  try {
    const d = new Date()
    const date = d.toLocaleDateString('id', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    if (global.db && typeof global.db.write === 'function') {
      await global.db.write()
    }
    const src = path.join(process.cwd(), 'database.json')
    const dest = path.join(process.cwd(), `database ${date}.json`)
    if (!fs.existsSync(src)) {
      return m.reply('database.json tidak ditemukan.')
    }
    fs.copyFileSync(src, dest)
    m.reply(`Berhasil!!\nDatabase disalin ke: database ${date}.json`)
    console.log('database.json was copied to database ' + date + '.json')
  } catch (e) {
    console.error(e)
    m.reply('Gagal membuat backup lokal: ' + (e.message || e))
  }
}

handler.help = ['backup']
handler.tags = ['owner']
handler.command = /^(backup)$/i
handler.owner = true

module.exports = handler
