// Diadaptasi untuk wabot-aq dari xorizn-bot (src/plugins/group/topchat.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: pelacak aktivitas sumber (src/lib/activity.js, file JSON terpisah)
// diganti hitungan di global.db.data.chats[].topchat (tersimpan oleh save berkala
// main.js tiap 60 detik); pencatatan lewat handler.all di file ini. Data mulai
// dari nol saat pertama dipasang; reset hanya untuk admin/owner.
let handler = async (m, { args, isAdmin, isOwner }) => {
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}
  if ((args[0] || '').toLowerCase() === 'reset') {
    if (!isAdmin && !isOwner) throw 'Hanya admin yang bisa mereset statistik.'
    chat.topchat = {}
    return m.reply('Statistik aktivitas grup direset.')
  }
  let counts = chat.topchat && typeof chat.topchat === 'object' ? chat.topchat : {}
  let rows = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10)
  if (!rows.length) return m.reply('Belum ada data aktivitas di grup ini.')
  let medal = ['🥇', '🥈', '🥉']
  let total = Object.values(counts).reduce((a, b) => a + (b || 0), 0)
  let text = [
    '*📊 MEMBER PALING AKTIF*',
    '',
    ...rows.map(([num, n], i) => `${medal[i] || `${i + 1}.`} @${String(num).split('@')[0].split(':')[0]} — ${n} pesan`),
    '',
    `Total pesan tercatat: ${total}`
  ].join('\n')
  return m.reply(text, m.chat, { contextInfo: { mentionedJid: rows.map(([n]) => n) } })
}
handler.all = async function (m) {
  if (!m.isGroup || m.fromMe || !m.sender) return
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') return
  if (!chat.topchat || typeof chat.topchat !== 'object') chat.topchat = {}
  chat.topchat[m.sender] = (chat.topchat[m.sender] || 0) + 1
}
handler.help = ['topchat', 'topaktif', 'aktif']
handler.tags = ['group']
handler.command = /^(topchat|aktif|topaktif|topc|topa)$/i
handler.group = true

module.exports = handler
