// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/note.js
// Perubahan: lib/store sumber (database/notes.json) diganti global.db.data.notes (lowdb target,
// ikut tersimpan seperti plugins/game/lotre.js); userOf diganti m.sender; kontrak engine
// dipetakan ke kontrak target (m, { args, usedPrefix }).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const MAX = 50
function dbNotes() {
  if (!global.db) global.db = { data: {} }
  if (!global.db.data) global.db.data = {}
  if (!global.db.data.notes) global.db.data.notes = {}
  return global.db.data.notes
}

let handler = async (m, { args, usedPrefix }) => {
  const store = dbNotes()
  const notes = (store[m.sender] = store[m.sender] || [])
  const sub = (((args || [])[0] || 'list')).toLowerCase()

  if (sub === 'add' || sub === 'tambah') {
    const text = (args || []).slice(1).join(' ').trim()
    if (!text) return m.reply(`Contoh: ${usedPrefix}note add beli susu`)
    if (notes.length >= MAX) return m.reply(`Catatan penuh (maks ${MAX}). Hapus dulu dengan ${usedPrefix}note del <no>.`)
    notes.push({ text: text.slice(0, 500), time: Date.now() })
    return m.reply(`Catatan #${notes.length} disimpan.`)
  }

  if (sub === 'del' || sub === 'hapus') {
    const n = parseInt((args || [])[1], 10)
    if (!n || n < 1 || n > notes.length) return m.reply('Nomor catatan tidak valid.')
    notes.splice(n - 1, 1)
    return m.reply(`Catatan #${n} dihapus.`)
  }

  if (sub === 'clear') {
    store[m.sender] = []
    return m.reply('Semua catatan dihapus.')
  }

  if (!notes.length) return m.reply(`Belum ada catatan. Tambah dengan ${usedPrefix}note add <teks>`)
  m.reply(['*CATATAN KAMU*', '', ...notes.map((n, i) => `${i + 1}. ${n.text}`)].join('\n'))
}
handler.help = ['note add <teks> | list | del <no> | clear', 'catat add <teks> | list | del <no> | clear', 'notes add <teks> | list | del <no> | clear']
handler.tags = ['tools']
handler.command = /^(note|catat|notes)$/i

module.exports = handler
