// Diadaptasi dari xorizn-bot src/plugins/tools/todo.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. createStore (lib/store sumber, tidak ada di target) diganti
// global.db.data.todo (lowdb target, mengikuti pola plugins/game/bank.js). Batas 50 tugas dipertahankan.
// Command dipertahankan: todo, tugas, daftartugas.
const MAX = 50

function getList(sender) {
  if (!global.db) global.db = { data: {} }
  if (!global.db.data) global.db.data = {}
  if (!global.db.data.todo) global.db.data.todo = { users: {} }
  if (!global.db.data.todo.users) global.db.data.todo.users = {}
  const users = global.db.data.todo.users
  if (!users[sender]) users[sender] = []
  return users[sender]
}

let handler = async (m, { args, usedPrefix }) => {
  const sender = m.sender
  const items = getList(sender)
  const sub = (args[0] || '').toLowerCase()
  const num = parseInt(args[1], 10)
  const bad = () => m.reply(`Nomor tidak valid. Lihat daftar: ${usedPrefix}todo`)
  if (sub === 'add' || sub === 'tambah') {
    const text = args.slice(1).join(' ').trim()
    if (!text) return m.reply(`Tulis tugasnya.\nContoh: ${usedPrefix}todo add beli beras`)
    if (items.length >= MAX) return m.reply(`Daftar penuh (maks ${MAX}). Hapus yang sudah selesai: ${usedPrefix}todo clear`)
    items.push({ t: text.slice(0, 200), done: false, at: Date.now() })
    return m.reply(`✅ Ditambahkan sebagai #${items.length}: ${text.slice(0, 200)}`)
  }
  if (sub === 'done' || sub === 'selesai' || sub === 'ok') {
    if (!items[num - 1]) return bad()
    items[num - 1].done = !items[num - 1].done
    return m.reply(`${items[num - 1].done ? '✅ Selesai' : '↩️ Dibuka lagi'}: ${items[num - 1].t}`)
  }
  if (sub === 'del' || sub === 'hapus') {
    if (!items[num - 1]) return bad()
    const [gone] = items.splice(num - 1, 1)
    return m.reply(`🗑️ Dihapus: ${gone.t}`)
  }
  if (sub === 'clear' || sub === 'bersihkan') {
    const before = items.length
    global.db.data.todo.users[sender] = items.filter((x) => !x.done)
    return m.reply(`🧹 ${before - global.db.data.todo.users[sender].length} tugas selesai dibersihkan.`)
  }
  if (!items.length) return m.reply(`Belum ada tugas.\nTambah: ${usedPrefix}todo add beli beras`)
  const open = items.filter((x) => !x.done).length
  await m.reply(
    [`📝 *TUGASMU* (${open} belum selesai)`, '', ...items.map((x, i) => `${i + 1}. ${x.done ? '✅ ~' + x.t + '~' : '⬜ ' + x.t}`), '', `${usedPrefix}todo done <no> • ${usedPrefix}todo del <no> • ${usedPrefix}todo clear`].join('\n')
  )
}
handler.help = ['todo add <tugas>']
handler.tags = ['tools']
handler.command = /^(todo|tugas|daftartugas|dafs)$/i

module.exports = handler
