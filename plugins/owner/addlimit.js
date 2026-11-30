// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Adaptasi Stage 11 Batch C (2026-11-29) dari RYO-YAMADA-MD (GPL-3.0-or-later)
// untuk wabot-aq (Baileys 7 + lowdb target). Sumber: plugins/owner/addlimit.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); handler.rowner = true
// ditegakkan dispatcher lewat lib/permission.js (checkAccess).
// Patch lokal: jaga users[who].limit yang belum berupa angka (sumber langsung
// `+= jumlah` -> NaN bila field limit belum ada). conn.reply(m.chat, teks, m,
// { mentions }) sudah sesuai signature LegacyClient.reply. Isi pesan sumber
// dipertahankan.
let handler = async (m, { conn, text }) => {
  if (!text) throw 'Format:\n.addlimit @user 1000\n.addlimit 628xxxx 1000'

  let users = global.db.data.users
  let args = text.trim().split(/\s+/)
  let jumlah = parseInt(args[1]) || 1000
  let who

  if (m.quoted) {
    who = m.quoted.sender
  } else if (m.mentionedJid && m.mentionedJid.length) {
    who = m.mentionedJid[0]
  } else if (args[0].match(/^\d{5,}$/)) {
    who = args[0].replace(/\D/g, '') + '@s.whatsapp.net'
  }

  if (!who) throw 'Tag, reply, atau masukkan nomor user!'

  if (!users[who]) users[who] = { limit: 0 }
  if (typeof users[who].limit !== 'number') users[who].limit = 0
  users[who].limit += jumlah

  conn.reply(
    m.chat,
    `✅ *DONE*\n\n👤 User: @${who.split('@')[0]}\n➕ Limit: +${jumlah}`,
    m,
    { mentions: [who] }
  )
}

handler.help = ['addlimit @user <jumlah>', 'addlimit nomor <jumlah>']
handler.tags = ['owner']
handler.command = /^addlimit(user)?$|^ddl$|^ddlm$/i
handler.rowner = true

module.exports = handler