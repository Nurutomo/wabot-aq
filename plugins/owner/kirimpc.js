// [Stage 15 Batch B 2026-11-29] SALVAGE dari xorizn-bot (ISC)
// src/plugins/owner/owner-extra.js — hanya 2 sub-perintah yang selamat:
// kirimpc + statusowner. Sisanya TIDAK dipasang:
//  - getdb: MENGIRIM file database.json keluar (dilarang aturan batch).
//  - cleartmp: ada di daftar JANGAN PERNAH install.
//  - banchat/unbanchat/listbanchat: duplikat (plugins/owner/banchat.js sudah
//    ada; listbanchat bentrok dispatch dengan plugins/tools/bannedList.js).
//  - resetlimit: duplikat plugins-foreign/rtxzy/owner-resetlimit.js.
//  - anticall/autoread: duplikat sistem .enable (plugins/group/enable.js).
//  - autotyping: tidak ada titik efek di handler.js target (dead switch).
//  - grepplugin: duplikat plugins-foreign/RYO-YAMADA-MD/plugins/owner/cariplugin.js.
//  - lib xorizn (ownerx/db/utils) tidak ada di target.
// statusowner ditulis ulang membaca state ASLI target (setting anticall/
// autoread, jumlah chat/user di-ban, kebijakan limit, owner/premium).
const handler = async (m, { conn, args, text, usedPrefix, command }) => {
  const _ALIASMAP = { 'kir': 'kirimpc', 'stt': 'statusowner' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const prefix = usedPrefix || '.'
  const cmd = (command || '').toLowerCase()

  if (cmd === 'kirimpc') {
    const num = (args[0] || '').replace(/\D/g, '')
    const isi = (args || []).slice(1).join(' ').trim()
    if (num.length < 8 || !isi) {
      return m.reply(`Format: ${prefix}kirimpc 628xxx pesan\nContoh: ${prefix}kirimpc 628123456789 Halo!`)
    }
    const target = `${num}@s.whatsapp.net`
    await conn.reply(target, isi)
    return m.reply(`✅ Pesan terkirim ke ${num}.`)
  }

  if (cmd === 'statusowner') {
    const setting = (global.db && global.db.data && global.db.data.settings && global.db.data.settings[conn.user.jid]) || {}
    const chats = (global.db && global.db.data && global.db.data.chats) || {}
    const users = (global.db && global.db.data && global.db.data.users) || {}
    const bannedChats = Object.values(chats).filter(c => c && c.isBanned).length
    const bannedUsers = Object.values(users).filter(u => u && u.banned).length
    const ownerList = (global.owner || []).join(', ') || '-'
    const premList = (global.prems || []).join(', ') || '-'
    return m.reply(
      [
        '👑 *STATUS KONTROL OWNER*',
        '',
        `${setting.anticall ? '🟢' : '🔴'} anticall — Tolak telepon otomatis`,
        `${setting.autoread ? '🟢' : '🔴'} autoread — Baca pesan otomatis (centang biru)`,
        `🔇 Chat di-banchat: ${bannedChats}`,
        `🚫 User di-ban: ${bannedUsers}`,
        `👑 Owner: ${ownerList}`,
        `⭐ Premium: ${premList}`,
        '📦 Limit: 10/user, reset harian 00:00 WIB',
        '',
        `Ubah: ${prefix}enable anticall / ${prefix}enable autoread`,
      ].join('\n')
    )
  }

  return m.reply(`Pakai: ${prefix}kirimpc <nomor> <pesan> atau ${prefix}statusowner`)
}

handler.help = ['kirimpc', 'statusowner']
handler.tags = ['owner']
handler.command = ['kirimpc', 'statusowner', 'kir', 'stt']
handler.owner = true

module.exports = handler
