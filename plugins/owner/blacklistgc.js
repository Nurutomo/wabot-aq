// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/blacklistgc.js — Stage 5 Batch A, 2026-11-29.
// Blacklist grup: bot mengabaikan grup yang di-blacklist.
// Perubahan: kontrak xorizn ({config, handler}, db getDatabase) diganti kontrak
// handler wabot-aq + global.db.data.chats target.
// TIDAK ADA MEKANISME BARU: sumber memakai field `isBanned` + `blacklistedAt`
// pada data grup — field `isBanned` yang SAMA sudah dipakai & ditegakkan target
// (handler.js: bila chat.isBanned, semua plugin ditolak kecuali .unbanchat;
// plugins/owner/banchat.js & unbanchat.js). Jadi plugin ini adalah pengelola
// daftar di atas mekanisme yang sudah ada, BUKAN daftar paralel.
// .blacklistgc [<id>/link] | .unblacklistgc [<id>] | .listblgc
// Owner-only (rowner).
const rawSock = (conn) => (conn && conn.sock) || conn

function extractInviteCode(input = '') {
  const match = String(input || '').trim().match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/i)
  return match?.[1] || null
}

async function resolveGcJid(sock, input, m) {
  if (!input) return m.isGroup ? m.chat : null
  input = String(input).trim()
  if (input.endsWith('@g.us')) return input
  if (/^\d+$/.test(input)) return `${input}@g.us`
  const code = extractInviteCode(input)
  if (code) {
    try {
      const info = await sock.groupGetInviteInfo(code)
      if (info?.id) return info.id
    } catch (e) {
      throw `❌ Link grup tidak valid!\nError: ${e.message}`
    }
  }
  return null
}

async function getGroupName(sock, jid) {
  try {
    const meta = await sock.groupMetadata(jid)
    return meta?.subject || jid
  } catch (_) {
    return jid
  }
}

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const _ALIASMAP = { 'blck': 'blacklistgc', 'lstb': 'listblacklistgc', 'lic': 'listblgc', 'unbl': 'unblacklistgc' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = rawSock(conn)
  const cmd = (command || '').toLowerCase()
  const isAdd = ['blacklistgc', 'blgc'].includes(cmd)
  const isDel = ['unblacklistgc', 'unblgc'].includes(cmd)
  const isList = ['listblacklistgc', 'listblgc'].includes(cmd)
  if (!global.db.data.chats) global.db.data.chats = {}
  const chats = global.db.data.chats

  if (isList) {
    const banned = Object.entries(chats).filter(([, g]) => g && g.isBanned)
    if (!banned.length) {
      return m.reply(`📋 *DAFTAR BLACKLIST GRUP*\n\n> Belum ada grup yang di-blacklist.\n\n> Gunakan \`${usedPrefix}blacklistgc <id>\` untuk menambahkan`)
    }
    let txt = `📋 *DAFTAR BLACKLIST GRUP* (${banned.length})\n\n`
    let no = 1
    for (const [jid, g] of banned) {
      const nama = await getGroupName(sock, jid)
      const since = g.blacklistedAt ? new Date(g.blacklistedAt).toLocaleDateString('id-ID') : '-'
      txt += `${no++}. *${nama}*\n   🆔 \`${jid}\`\n   📅 Sejak: ${since}\n`
    }
    txt += `\n> Total: \`${banned.length}\` grup di-blacklist`
    return m.reply(txt)
  }

  if (!isAdd && !isDel) {
    return m.reply(
      `🚫 *BLACKLIST GRUP*\n\n` +
      `> \`${usedPrefix}blacklistgc <id>\` — Blacklist grup\n` +
      `> \`${usedPrefix}blacklistgc\` (di grup) — Blacklist grup ini\n` +
      `> \`${usedPrefix}unblacklistgc <id>\` — Hapus blacklist\n` +
      `> \`${usedPrefix}listblgc\` — Lihat daftar blacklist`
    )
  }

  const target = await resolveGcJid(sock, args[0], m)
  if (!target) return m.reply(`❌ Masukkan ID/link grup!\n*Contoh: ${usedPrefix}blacklistgc 120363xxx@g.us*`)
  if (!chats[target]) chats[target] = {}
  const groupData = chats[target]
  const groupName = await getGroupName(sock, target)

  if (isAdd) {
    if (groupData.isBanned) {
      return m.reply(`⚠️ Grup *${groupName}* sudah di-blacklist.\n\n> Gunakan \`${usedPrefix}unblacklistgc\` untuk menghapus`)
    }
    groupData.isBanned = true
    groupData.blacklistedAt = Date.now()
    if (global.db.write) await global.db.write()
    return m.reply(`✅ *GRUP DI-BLACKLIST*\n\n📋 Grup: *${groupName}*\n🆔 \`${target}\`\n\n> Bot tidak akan merespons di grup ini sampai blacklist dibuka.`)
  }
  // isDel
  if (!groupData.isBanned) return m.reply(`⚠️ Grup *${groupName}* tidak ada di blacklist.`)
  groupData.isBanned = false
  delete groupData.blacklistedAt
  if (global.db.write) await global.db.write()
  return m.reply(`✅ *BLACKLIST DIBUKA*\n\n📋 Grup: *${groupName}*\n🆔 \`${target}\`\n\n> Bot bisa dipakai lagi di grup ini.`)
}
handler.help = ['blacklistgc <id>', 'unblacklistgc <id>', 'listblgc']
handler.tags = ['owner']
handler.command = /^(blacklistgc|blgc|listblacklistgc|listblgc|unblacklistgc|unblgc|blck|lstb|lic|unbl)$/i
handler.rowner = true

module.exports = handler
