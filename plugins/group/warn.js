// Adaptasi dari HITOSHIMD-V4 (MIT) — plugins/group/warn.js + library/warn.js — 2026-11-28.
// Perubahan: library/warn.js sumber (file JSON library/database/warn.json)
// diganti penyimpanan di global.db.data.chats[m.chat].warns (per grup,
// { maxWarn, users: { [jid]: { count, history } } }) — TIDAK memakai
// global.db.data.users[].warn agar tidak bentrok/hitung ganda dengan sistem
// warn target yang sudah ada (plugins/group/warning.js, .warn/.delwarn,
// maks 3 global). Command 'warn' TIDAK dibawa (dipakai warning.js) dan
// 'cekwarn' TIDAK dibawa (dipakai warning_cek.js); 'mywarn' adalah cek
// diri sendiri seperti cekwarn. Admin dicek per subcommand di dalam handler
// (mywarn boleh dipakai siapa saja, sisanya admin/owner).
// Lisensi sumber: MIT (© Kureza MD — Hitoshi MD V4).
'use strict'
const DEFAULT_MAX_WARN = 3

const cleanJid = (jid) => String(jid || '').split(':')[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net'
const numOf = (jid) => String(jid || '').split('@')[0].split(':')[0]

function getGroupWarn(m) {
  const chat = global.db.data.chats[m.chat] || (global.db.data.chats[m.chat] = {})
  if (!chat.warns || typeof chat.warns !== 'object') chat.warns = { maxWarn: DEFAULT_MAX_WARN, users: {} }
  if (!chat.warns.users) chat.warns.users = {}
  if (!('maxWarn' in chat.warns)) chat.warns.maxWarn = DEFAULT_MAX_WARN
  return chat.warns
}
function getWarn(g, jid) {
  const key = cleanJid(jid)
  if (!g.users[key]) g.users[key] = { count: 0, history: [] }
  return g.users[key]
}
function listWarn(g) {
  return Object.entries(g.users)
    .filter(([, u]) => (u.count || 0) > 0)
    .map(([jid, u]) => ({ jid, count: u.count }))
    .sort((a, b) => b.count - a.count)
}

function resolveTarget(m, args) {
  if (m.mentionedJid && m.mentionedJid[0]) return { target: m.mentionedJid[0], rest: args.slice(1) }
  if (m.quoted && m.quoted.sender) return { target: m.quoted.sender, rest: args.slice(0) }
  if (args[0] && /^\+?[0-9]{6,15}$/.test(args[0].replace(/[^0-9+]/g, ''))) {
    return { target: args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net', rest: args.slice(1) }
  }
  return { target: '', rest: args }
}

const rawSock = (conn) => (conn && conn.sock) || conn
async function kickUser(conn, chat, jid) {
  const sock = rawSock(conn)
  if (sock && typeof sock.groupParticipantsUpdate === 'function') {
    return sock.groupParticipantsUpdate(chat, [jid], 'remove')
  }
  if (conn && typeof conn.groupParticipantsUpdate === 'function') {
    return conn.groupParticipantsUpdate(chat, [jid], 'remove')
  }
  throw new Error('groupParticipantsUpdate tidak tersedia di koneksi ini')
}

let handler = async (m, { conn, command, args, usedPrefix, isAdmin, isOwner, isBotAdmin }) => {
  const _ALIASMAP = { 'addw': 'addwarn', 'lin': 'listwarn', 'rs': 'resetwarn', 'setm': 'setmaxwarn' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const cmd = String(command).toLowerCase()
  const g = getGroupWarn(m)
  const max = g.maxWarn || DEFAULT_MAX_WARN

  // mywarn: boleh siapa saja, target opsional (default diri sendiri)
  if (cmd === 'mywarn') {
    const { target } = resolveTarget(m, args)
    const jid = target || m.sender
    const u = getWarn(g, jid)
    return m.reply(`\`⌜ ⚠️ Cek Warn ⌟\`\n> ◦ User  : @${numOf(jid)}\n> ◦ Warn  : *${u.count || 0}/${max}*`, m.chat, { mentions: [jid] })
  }

  // Sisanya khusus admin grup / owner bot.
  if (!isAdmin && !isOwner) throw 'Fitur ini khusus admin grup.'

  if (cmd === 'listwarn') {
    const list = listWarn(g)
    if (!list.length) return m.reply('`⌜ ⚠️ List Warn ⌟`\n> ◦ Belum ada member yang kena warn di grup ini.')
    const rows = list.map((u, i) => `${i + 1}. @${numOf(u.jid)} — ${u.count}/${max}`).join('\n')
    return m.reply(`\`⌜ ⚠️ List Warn ⌟\`\n\n${rows}`, m.chat, { mentions: list.map((u) => u.jid) })
  }

  if (cmd === 'setmaxwarn') {
    const amount = parseInt(args[0], 10)
    if (!amount || amount < 1) throw `Format: ${usedPrefix}setmaxwarn <jumlah>\nContoh: ${usedPrefix}setmaxwarn 3`
    g.maxWarn = Math.max(1, Math.floor(amount))
    return m.reply(`\`⌜ ✅ Berhasil ⌟\`\n> ◦ Batas maksimal warn di grup ini diatur ke *${g.maxWarn}*.`)
  }

  const { target, rest } = resolveTarget(m, args)

  if (cmd === 'resetwarn') {
    if (String(args[0] || '').toLowerCase() === 'all' || String(args[0] || '').toLowerCase() === 'semua') {
      g.users = {}
      return m.reply('`⌜ ✅ Berhasil ⌟`\n> ◦ Semua data warn di grup ini sudah direset.')
    }
    if (!target) throw `Format: ${usedPrefix}resetwarn <@tag/nomor/reply> atau ${usedPrefix}resetwarn all`
    delete g.users[cleanJid(target)]
    return m.reply(`\`⌜ ✅ Berhasil ⌟\`\n> ◦ Warn @${numOf(target)} sudah direset.`, m.chat, { mentions: [target] })
  }

  if (!target) {
    throw (
      `Format: ${usedPrefix}${cmd} <@tag/nomor> [alasan]\n` +
      `Atau reply pesan orangnya lalu ketik: ${usedPrefix}${cmd} [alasan]`
    )
  }

  if (cmd === 'unwarn') {
    const u = getWarn(g, target)
    u.count = Math.max(0, (u.count || 0) - 1)
    return m.reply(`\`⌜ ✅ Berhasil ⌟\`\n> ◦ Warn @${numOf(target)} dikurangi.\n> ◦ Sisa  : *${u.count}/${max}*`, m.chat, { mentions: [target] })
  }

  // cmd === 'addwarn'
  const reason = rest.join(' ').trim() || '-'
  const u = getWarn(g, target)
  u.count = (u.count || 0) + 1
  u.history = u.history || []
  u.history.unshift({ reason, by: m.sender, time: Date.now() })
  u.history = u.history.slice(0, 20)

  if (u.count >= max) {
    delete g.users[cleanJid(target)]
    let kicked = false
    if (isBotAdmin) {
      try {
        await kickUser(conn, m.chat, target)
        kicked = true
      } catch (e) {
        console.error('[WARN] gagal kick:', e.message)
      }
    }
    return m.reply(
      '`⌜ 🚫 Warn Maksimal ⌟`\n' +
        `> ◦ User   : @${numOf(target)}\n` +
        `> ◦ Warn   : *${u.count}/${max}*\n` +
        `> ◦ Alasan : ${reason}\n` +
        `> ◦ Aksi   : ${kicked ? '*Dikeluarkan dari grup*' : '*Gagal dikeluarkan (bot bukan admin)*'}`,
      m.chat,
      { mentions: [target] }
    )
  }

  return m.reply(
    '`⌜ ⚠️ Warn ⌟`\n' +
      `> ◦ User   : @${numOf(target)}\n` +
      `> ◦ Warn   : *${u.count}/${max}*\n` +
      `> ◦ Alasan : ${reason}`,
    m.chat,
    { mentions: [target] }
  )
}
handler.help = ['addwarn <@tag> [alasan]', 'unwarn <@tag>', 'mywarn [@tag]', 'listwarn', 'resetwarn <@tag/all>', 'setmaxwarn <jumlah>']
handler.tags = ['group']
handler.command = /^(addwarn|listwarn|mywarn|resetwarn|setmaxwarn|unwarn|addw|lin|rs|setm)$/i
handler.group = true

module.exports = handler
