// Blacklist Auto JPM — kecualikan grup dari Auto JPM (owner-only).
// Diadaptasi Stage 8 Batch B (2026-11-29) dari xorizn-bot (ISC)
// src/engine/aurora/plugins/jpm/blautojpm.js.
// Perbedaan dari sumber:
//   - Kontrak aurora -> kontrak wabot-aq; db.setting('autoJpmBlacklist')
//     engine aurora diganti lib/jpm.js (store bersama keluarga JPM).
//   - Pasangan sumbernya adalah autojpm engine aurora (TIDAK dipasang di
//     batch ini); di target, blacklist ini DIWIRING ke Auto JPM HITOSHIMD
//     (.autojpm/.runjpm + scheduler lib/jpm.js memfilter autoBlacklist),
//     jadi perintah ini tetap berfungsi.
//   - contextInfo newsletter saluran sumber DIBUANG.
//   - Perilaku dipertahankan: tanpa argumen tampilkan daftar; `add` tanpa
//     JID mem-blacklist grup tempat perintah diketik; `del` kebalikannya.
const { getAutoBlacklist, setAutoBlacklist } = require('../../lib/jpm')

let handler = async (m, { args, usedPrefix, command }) => {
  const a = args || []
  // Hati-hati: 'blacklistautojpm' sendiri mengandung substring 'list' — daftar
  // hanya bila alias listblautojpm dipakai atau argumen pertama 'list'/kosong.
  const action = String(command || '').toLowerCase() === 'listblautojpm' ? 'list' : (a[0] || '').toLowerCase()
  let blacklist = getAutoBlacklist()

  if (!action || action === 'list') {
    if (blacklist.length === 0) {
      return m.reply(
        `📋 *BLACKLIST AUTO JPM*\n\n` +
        `> Belum ada grup yang di-blacklist\n\n` +
        `*USAGE:*\n` +
        `> \`${usedPrefix}blautojpm add\` - Blacklist grup ini\n` +
        `> \`${usedPrefix}blautojpm del\` - Hapus dari blacklist`
      )
    }
    let txt = `📋 *BLACKLIST AUTO JPM*\n\n`
    txt += `> Total: *${blacklist.length}* grup\n\n`
    const isThisBlacklisted = blacklist.includes(m.chat)
    txt += `> Grup ini: *${isThisBlacklisted ? '✅ Blacklisted' : '❌ Tidak'}*\n\n`
    txt += `*USAGE:*\n`
    txt += `> \`${usedPrefix}blautojpm add\` - Blacklist grup ini\n`
    txt += `> \`${usedPrefix}blautojpm del\` - Hapus dari blacklist`
    return m.reply(txt)
  }

  if (action === 'add') {
    const jids = a.length > 1 ? a.slice(1).join('').split(',').filter(j => j.includes('@g.us')) : [m.chat]
    if (jids.length === 0 || !jids[0].includes('@g.us')) {
      return m.reply(`❌ Format JID grup tidak valid atau bot tidak di dalam grup.`)
    }
    let added = 0
    let duplicate = 0
    for (const targetGroup of jids) {
      if (!blacklist.includes(targetGroup)) {
        blacklist.push(targetGroup)
        added++
      } else duplicate++
    }
    setAutoBlacklist(blacklist)
    return m.reply(
      `✅ *BLACKLIST AUTO JPM*\n\n` +
      `> Berhasil ditambah: \`${added}\` grup\n` +
      `> Sudah ada: \`${duplicate}\` grup\n` +
      `> Total blacklist: \`${blacklist.length}\` grup\n\n` +
      `_Grup-grup ini tidak akan menerima Auto JPM lagi._`
    )
  }

  if (action === 'del' || action === 'remove' || action === 'hapus') {
    const jids = a.length > 1 ? a.slice(1).join('').split(',').filter(j => j.includes('@g.us')) : [m.chat]
    if (jids.length === 0 || !jids[0].includes('@g.us')) {
      return m.reply(`❌ Format JID grup tidak valid atau bot tidak di dalam grup.`)
    }
    let removed = 0
    for (const targetGroup of jids) {
      const index = blacklist.indexOf(targetGroup)
      if (index !== -1) {
        blacklist.splice(index, 1)
        removed++
      }
    }
    setAutoBlacklist(blacklist)
    return m.reply(
      `✅ *UNBLACKLIST AUTO JPM*\n\n` +
      `> Berhasil dihapus: \`${removed}\` grup\n` +
      `> Sisa blacklist: \`${blacklist.length}\` grup\n\n` +
      `_Grup-grup ini akan menerima Auto JPM lagi._`
    )
  }

  return m.reply(`❌ Action tidak valid. Gunakan: \`add\`, \`del\`, atau \`list\``)
}

handler.help = ['blautojpm <add/del/list>']
handler.tags = ['owner']
handler.command = /^(blautojpm|blacklistautojpm|autojpmbl|listblautojpm|blau|bpm|tjp|lpm)$/i
handler.rowner = true

module.exports = handler
