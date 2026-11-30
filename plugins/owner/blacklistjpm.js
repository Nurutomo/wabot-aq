// Blacklist JPM — kecualikan grup dari JPM manual (owner-only).
// Diadaptasi Stage 8 Batch B (2026-11-29) dari xorizn-bot (ISC)
// src/engine/aurora/plugins/jpm/blacklistjpm.js.
// Perbedaan dari sumber:
//   - Kontrak aurora -> kontrak wabot-aq; db.setting('jpmBlacklist') engine
//     aurora diganti lib/jpm.js (store bersama keluarga JPM) supaya
//     pengecualian ini benar-benar dipakai .jpm/.jpmht/.jpmupdate.
//   - Sub-perintah dipertahankan: `blacklistjpm add <jid1>,<jid2>`,
//     `blacklistjpm del <jid1>,<jid2>`, `blacklistjpm list`, tanpa argumen
//     tampilkan bantuan. Alias listblacklistjpm -> tampilkan daftar.
//   - Teks sumber dipertahankan isinya, format disederhanakan (tanpa emoji
//     berlebihan); nama grup di daftar diambil via sock.groupMetadata.
const { getBlacklist, setBlacklist } = require('../../lib/jpm')

const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const _ALIASMAP = { 'blm': 'blacklistjpm', 'jp': 'jpmblacklist', 'lim': 'listblacklistjpm' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = rawSock(conn)
  const cmd = String(command || '').toLowerCase()
  const a = args || []
  // Hati-hati: 'blacklistjpm' sendiri mengandung substring 'list' — daftar
  // hanya bila alias listblacklistjpm dipakai atau argumen pertama 'list'.
  const action = cmd === 'listblacklistjpm' ? 'list' : (a[0] || '').toLowerCase()
  let blacklist = getBlacklist()

  if (action === 'add' && a.length > 1) {
    const jids = a.slice(1).join('').split(',').filter(j => j.includes('@g.us'))
    if (jids.length === 0) return m.reply(`❌ Format JID grup tidak valid! (Harus mengandung @g.us)`)
    let added = 0
    let duplicate = 0
    for (const targetGroup of jids) {
      if (!blacklist.includes(targetGroup)) {
        blacklist.push(targetGroup)
        added++
      } else duplicate++
    }
    setBlacklist(blacklist)
    return m.reply(
      `🚫 *DITAMBAHKAN KE BLACKLIST JPM*\n\n` +
      `> Berhasil ditambah: \`${added}\` grup\n` +
      `> Sudah ada: \`${duplicate}\` grup\n` +
      `> Total blacklist: \`${blacklist.length}\` grup\n\n` +
      `_Grup-grup ini tidak akan menerima JPM lagi._`
    )
  }

  if (action === 'del' || action === 'remove' || action === 'hapus') {
    if (a.length > 1) {
      const jids = a.slice(1).join('').split(',').filter(j => j.includes('@g.us'))
      if (jids.length === 0) return m.reply(`❌ Format JID grup tidak valid! (Harus mengandung @g.us)`)
      let removed = 0
      for (const targetGroup of jids) {
        const index = blacklist.indexOf(targetGroup)
        if (index !== -1) {
          blacklist.splice(index, 1)
          removed++
        }
      }
      setBlacklist(blacklist)
      return m.reply(
        `✅ *DIHAPUS DARI BLACKLIST JPM*\n\n` +
        `> Berhasil dihapus: \`${removed}\` grup\n` +
        `> Sisa blacklist: \`${blacklist.length}\` grup`
      )
    }
  }

  if (action === 'list') {
    if (blacklist.length === 0) {
      return m.reply(`📋 *JPM BLACKLIST*\n\n> Tidak ada grup yang di-blacklist`)
    }
    let listText = `📋 *JPM BLACKLIST*\n\n> Total: \`${blacklist.length}\` grup\n\n`
    for (let i = 0; i < blacklist.length; i++) {
      const groupId = blacklist[i]
      try {
        const meta = await sock.groupMetadata(groupId)
        listText += `${i + 1}. ${meta.subject}\n`
      } catch (e) {
        listText += `${i + 1}. ${groupId}\n`
      }
    }
    return m.reply(listText)
  }

  return m.reply(
    `📢 *JPM BLACKLIST (DAFTAR HITAM)*\n\n` +
    `Fitur ini digunakan untuk mengecualikan grup-grup tertentu agar tidak dikirimi pesan Broadcast JPM oleh owner.\n\n` +
    `*PENGGUNAAN:*\n` +
    `• \`${usedPrefix}blacklistjpm list\` — Lihat semua daftar grup yg diblacklist\n` +
    `• \`${usedPrefix}blacklistjpm add <jid1>,<jid2>\` — Tambahkan grup ke blacklist\n` +
    `• \`${usedPrefix}blacklistjpm del <jid1>,<jid2>\` — Hapus grup dari blacklist\n\n` +
    `*CONTOH:*\n` +
    `> \`${usedPrefix}blacklistjpm add 1203631@g.us,1203632@g.us\`\n\n` +
    `*STATISTIK SAAT INI:*\n` +
    `> Grup diblacklist: \`${blacklist.length}\` grup`
  )
}

handler.help = ['blacklistjpm <add/del/list>']
handler.tags = ['owner']
handler.command = /^(blacklistjpm|bljpm|jpmbl|jpmblacklist|listblacklistjpm|blm|jp|lim)$/i
handler.rowner = true

module.exports = handler
