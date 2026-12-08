// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-join.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-join.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-join.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/approvejoin.js, rejectjoin.js,
// whitelist.js):
// .setujugabung <nomor> <linkgrup> (owner) — setujui member yang request
//   join grup (via sock.groupParticipantsUpdate approve; link grup
//   diselesaikan ke JID via groupGetInviteInfo, atau langsung @g.us).
// .tolakgabung <nomor> <linkgrup> (owner) — tolak join request (reject).
// .wl [on|off|add|remove|list] (owner) — mode whitelist: bila ON, bot
//   hanya merespon nomor whitelist (owner selalu bisa akses). add/remove
//   memakai model data wabot sendiri: global.db.data.users[jid].whitelist
//   (sama seperti plugins/owner/addWhitelist.js target) + daftar nomor di
//   settings.whitelistList untuk perintah list.
// Penyimpanan: memori proses + cermin global.db bila tersedia.
// TIDAK mengubah daftar owner.
const MEM = globalThis.__raraOwnerB_mem || (globalThis.__raraOwnerB_mem = new Map())
function clone(v) { try { return v === undefined ? v : JSON.parse(JSON.stringify(v)) } catch { return v } }
function dbData() { try { return globalThis.db?.data || globalThis.global?.db?.data || null } catch { return null } }
function dbSettings() { try { const d = dbData(); return d && d.settings && typeof d.settings === 'object' ? d.settings : null } catch { return null } }
function loadSetting(key, fallback) {
  if (MEM.has(key)) return MEM.get(key)
  const s = dbSettings()
  if (s && s[key] !== undefined) { const v = clone(s[key]); MEM.set(key, v); return v }
  const v = typeof fallback === 'function' ? fallback() : clone(fallback)
  MEM.set(key, v); return v
}
function saveSetting(key, value) { MEM.set(key, value); try { const s = dbSettings(); if (s) s[key] = value } catch {} }
function argText(m, ctx = {}) {
  if (Array.isArray(ctx.args) && ctx.args.length) return ctx.args.map(String).join(' ').trim()
  if (Array.isArray(m.args) && m.args.length) return m.args.map(String).join(' ').trim()
  const t = String(ctx.text ?? '').trim()
  if (t) return t
  const raw = String(m.text || m.body || '').trim()
  const cmd = String(ctx.command || m.command || '')
  let s = raw.replace(/^[!#./\\]/, '')
  if (cmd && s.toLowerCase().startsWith(cmd.toLowerCase())) s = s.slice(cmd.length)
  return s.trim()
}
const argList = (m, ctx) => argText(m, ctx).split(/\s+/).filter(Boolean)
function ownerDenied(m, ctx = {}) {
  const vals = [m.isOwner, m.isROwner, ctx.isOwner, ctx.isROwner]
  return vals.some(v => v === false) && !vals.some(v => v === true)
}
function getSock(ctx = {}) { return ctx.sock || ctx.conn?.sock || ctx.conn || null }
function normalizeNumber(input) {
  let num = String(input || '').replace(/[^0-9]/g, '')
  if (num.startsWith('08')) num = '62' + num.slice(1)
  else if (num.startsWith('0')) num = '62' + num.slice(1)
  return num
}
function extractInviteCode(input) {
  if (!input) return null
  const match = input.match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/)
  if (match) return match[1]
  if (/^[A-Za-z0-9]{15,}$/.test(input)) return input
  return null
}
async function resolveGroup(sock, groupInput) {
  if (groupInput.includes('@g.us')) {
    let name = 'Grup'
    try { const meta = await sock.groupMetadata(groupInput); name = meta.subject || 'Grup' } catch {}
    return { groupId: groupInput, groupName: name }
  }
  const code = extractInviteCode(groupInput)
  if (!code) return { error: 'Link grup tidak valid.\n\nFormat link: https://chat.whatsapp.com/xxxxx' }
  try {
    const info = await sock.groupGetInviteInfo(code)
    return { groupId: info.id, groupName: info.subject || 'Grup' }
  } catch (e) {
    return { error: 'Gagal dapet nih info grup dari link.\n\nError: ' + (e.message || 'Unknown error') + '\n\nPastikan link grup valid dan bot masih anggota grup.' }
  }
}
async function cmdJoinDecision(m, ctx, prefix, approve) {
  const sock = getSock(ctx)
  const verb = approve ? 'setujugabung' : 'tolakgabung'
  let targetNumber = ''
  let groupInput = ''
  if (Array.isArray(m.mentionedJid) && m.mentionedJid.length) {
    targetNumber = m.mentionedJid[0].replace(/[^0-9]/g, '')
    groupInput = argList(m, ctx).find(a => a.includes('chat.whatsapp.com') || a.includes('@g.us')) || ''
  } else {
    const args = argList(m, ctx)
    targetNumber = (args[0] || '').replace(/[^0-9]/g, '')
    groupInput = args[1] || ''
  }
  if (!targetNumber) {
    return m.reply(`Format: *${prefix}${verb} <nomor> <linkgrup>*\n\nContoh: ${prefix}${verb} 628xxx https://chat.whatsapp.com/xxxxx`)
  }
  if (targetNumber.startsWith('0')) targetNumber = '62' + targetNumber.slice(1)
  if (!groupInput) {
    return m.reply(`Link grup tidak ditemukan.\n\nFormat: ${prefix}${verb} <nomor> <linkgrup>\nContoh: ${prefix}${verb} 628xxx https://chat.whatsapp.com/xxxxx`)
  }
  const resolved = await resolveGroup(sock, groupInput)
  if (resolved.error) return m.reply(resolved.error)
  const participantJid = targetNumber + '@s.whatsapp.net'
  try {
    await sock.groupParticipantsUpdate(resolved.groupId, [participantJid], approve ? 'approve' : 'reject')
    return m.reply(approve
      ? `BERHASIL SETUJUI JOIN REQUEST\n\nUser: ${targetNumber}\nGrup: ${resolved.groupName}\nStatus: Disetujui`
      : `JOIN REQUEST DITOLAK\n\nUser: ${targetNumber}\nGrup: ${resolved.groupName}\nStatus: Ditolak`)
  } catch (error) {
    return m.reply(approve
      ? `Gagal menyetujui join request.\n\nError: ${error.message || 'Unknown error'}\n\nPastikan bot adalah admin grup dan user masih pending.`
      : `Gagal menolak join request.\n\nError: ${error.message || 'Unknown error'}\n\nPastikan bot adalah admin grup dan user masih pending.`)
  }
}

// ── wl ──
function whitelistList() {
  const list = loadSetting('whitelistList', [])
  return Array.isArray(list) ? list : []
}
function saveWhitelistList(list) {
  saveSetting('whitelistList', list)
  try {
    const d = dbData()
    if (d) {
      if (!d.users) d.users = {}
      for (const n of list) { const jid = n + '@s.whatsapp.net'; if (!d.users[jid]) d.users[jid] = {}; d.users[jid].whitelist = true }
    }
  } catch {}
}
function resolveWlTarget(m, ctx, restArgs) {
  let raw = ''
  if (m.quoted?.sender) raw = m.quoted.sender
  else if (Array.isArray(m.mentionedJid) && m.mentionedJid.length) raw = m.mentionedJid[0]
  else if (restArgs?.[0]) raw = restArgs[0]
  if (!raw) return ''
  return normalizeNumber(raw)
}
async function cmdWl(m, ctx, prefix) {
  const args = argList(m, ctx)
  const action = (args[0] || '').toLowerCase().trim()
  const mode = loadSetting('whitelistMode', false)
  const list = whitelistList()
  if (!action) {
    return m.reply(`📌 *Mode Whitelist: ${mode ? 'ON' : 'OFF'}*\n\nJumlah nomor terdaftar: ${list.length}\n\n💡 \`${prefix}wl on\` — aktifkan mode (bot hanya merespon nomor whitelist)\n\`${prefix}wl add <nomor>\` — tambah nomor\n\`${prefix}wl list\` — lihat daftar`)
  }
  if (action === 'on' || action === 'enable') {
    saveSetting('whitelistMode', true)
    return m.reply(`✅ *Mode Whitelist Aktif*\n\nBot hanya merespon nomor yang ada di whitelist\nOwner selalu bisa akses bot`)
  }
  if (action === 'off' || action === 'disable') {
    saveSetting('whitelistMode', false)
    return m.reply(`❌ *Mode Whitelist Nonaktif*\n\nBot merespon semua nomor lagi`)
  }
  if (action === 'add' || action === 'tambah') {
    const target = resolveWlTarget(m, ctx, args.slice(1))
    if (!target || target.length < 10 || target.length > 15) {
      return m.reply(`❌ *Gagal*\n\nMasukkan nomor yang valid, tag user, atau reply pesannya\n\n💡 Contoh: \`${prefix}wl add 6281234567890\``)
    }
    const exists = list.some(n => { const c = String(n).replace(/[^0-9]/g, ''); return c === target || c.endsWith(target) || target.endsWith(c) })
    if (exists) return m.reply(`❌ *Gagal*\n\nNomor \`${target}\` sudah ada di whitelist`)
    list.push(target); saveWhitelistList(list)
    return m.reply(`✅ *Berhasil*\n\n+\`${target}\` ditambahkan ke whitelist\nTotal nomor: ${list.length}`)
  }
  if (action === 'remove' || action === 'delete' || action === 'hapus') {
    const target = resolveWlTarget(m, ctx, args.slice(1))
    if (!target) return m.reply(`❌ *Gagal*\n\nMasukkan nomor yang mau dihapus\n\n💡 Contoh: \`${prefix}wl remove 6281234567890\``)
    const idx = list.findIndex(n => { const c = String(n).replace(/[^0-9]/g, ''); return c === target || c.endsWith(target) || target.endsWith(c) })
    if (idx === -1) return m.reply(`❌ *Gagal*\n\nNomor \`${target}\` tidak ada di whitelist`)
    const removed = list.splice(idx, 1)[0]; saveWhitelistList(list)
    try {
      const d = dbData()
      if (d?.users?.[removed + '@s.whatsapp.net']) d.users[removed + '@s.whatsapp.net'].whitelist = false
    } catch {}
    return m.reply(`✅ *Berhasil*\n\n-\`${removed}\` dihapus dari whitelist\nTotal nomor: ${list.length}`)
  }
  if (action === 'list' || action === 'daftar') {
    if (!list.length) return m.reply(`📌 *Whitelist Kosong*\n\nMode: ${mode ? 'ON' : 'OFF'}\n\n💡 Tambah dengan \`${prefix}wl add <nomor>\``)
    let text = `📌 *Daftar Whitelist* (${list.length})\n\n`
    list.forEach((n, i) => { text += `${i + 1}. +${n}\n` })
    return m.reply(text)
  }
  return m.reply(`Mode bot hanya merespon nomor whitelist\n\n${prefix}wl on/off, add/remove <nomor/tag/reply>, list\nContoh: ${prefix}wl add 6281234567890`)
}

const config = {
  name: 'setujugabung',
  alias: ['tolakgabung', 'wl', 'stj', 'tlk'],
  category: 'owner',
  description: 'Setujui/tolak join request grup + mode whitelist (owner)',
  usage: '.setujugabung <nomor> <linkgrup> | .tolakgabung <nomor> <linkgrup> | .wl <on|off|add|remove|list>',
  isOwner: true
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'stj': 'setujugabung', 'tlk': 'tolakgabung' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  if (ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  if (cmd === 'setujugabung') return cmdJoinDecision(m, ctx, prefix, true)
  if (cmd === 'tolakgabung') return cmdJoinDecision(m, ctx, prefix, false)
  if (cmd === 'wl') return cmdWl(m, ctx, prefix)
  return m.reply(`Perintah tidak dikenal.`)
}

handler.command = ['setujugabung', 'tolakgabung', 'wl', 'stj', 'tlk']
handler.help = ['setujugabung <nomor> <linkgrup>', 'tolakgabung <nomor> <linkgrup>', 'wl <on|off|add|remove|list>']
handler.tags = ['owner']

module.exports = handler