// Migrated from plugins-foreign/rara-rewrite/rara-group-social.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-group-social.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-group-social.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/group/groupmemory.js, groupshop.js, motw.js,
// rateuser.js, reactionrole.js Rara-AI): memori grup, toko mini grup,
// member of the week, rating member, role dari reaksi.
// Ditulis ulang dari nol; penyimpanan JSON tmp + sesi in-memory.
// BATASAN: groupmemory/motw/grupshop memakai pelacak aktivitas lokal
// (perintah & reaksi yang tercatat sejak bot restart) — tanpa hook pesan,
// koin hanya didapat lewat command (mis. .grupshop klaim harian) dan
// aktivitas yang dicatat lewat handler. reactionrole: pemetaan emoji→role
// tersimpan; pemberian role saat reaksi butuh hook reaksi dispatcher.
// Klaster: 366, 367, 372, 379, 381.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const STORE = path.join(os.tmpdir(), 'rara-group-social.json')
const COMMANDS = ['groupmemory', 'grupshop', 'motw', 'rateuser', 'reactionrole']

const SHOP_DEFAULT = [
  { id: 1, name: 'Badge Bintang', price: 100, type: 'badge', desc: 'Badge bintang di profil grup' },
  { id: 2, name: 'Badge Sultan', price: 500, type: 'badge', desc: 'Badge sultan, paling bergengsi' },
  { id: 3, name: 'Gelar Raja Chat', price: 300, type: 'title', desc: 'Gelar khusus di leaderboard' },
  { id: 4, name: 'Gelar Paling Rajin', price: 200, type: 'title', desc: 'Gelar untuk yang paling rajin' },
]
const VIBES = ['santai dan hangat', 'ramai dan seru', 'tenang tapi solid', 'penuh canda', 'aktif di malam hari']

function loadAll() { try { return JSON.parse(fs.readFileSync(STORE, 'utf8')) } catch { return {} } }
function saveAll(s) { try { fs.writeFileSync(STORE, JSON.stringify(s, null, 2), { mode: 0o600 }) } catch {} }
function getChat(chat) {
  const all = loadAll()
  if (!all[chat]) {
    all[chat] = {
      activity: {}, coins: {}, owned: {}, lastClaim: {},
      shop: JSON.parse(JSON.stringify(SHOP_DEFAULT)), shopSeq: 5,
      motw: { auto: false, history: [] },
      ratings: {}, reactionRoles: {},
    }
    saveAll(all)
  }
  return all[chat]
}
function setChat(chat, cfg) { const all = loadAll(); all[chat] = cfg; saveAll(all) }
const nameOf = (jid) => '@' + String(jid || '').split('@')[0]
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const onOff = (v) => v ? '✅ ON' : '❌ OFF'
const todayStr = () => new Date().toISOString().slice(0, 10)

// Pelacak aktivitas lokal (dipakai groupmemory/motw/grupshop).
function noteGroupActivity(chat, sender, n = 1) {
  if (!chat || !sender) return
  const cfg = getChat(chat)
  cfg.activity[sender] = (cfg.activity[sender] || 0) + n
  cfg.coins[sender] = (cfg.coins[sender] || 0) + n
  setChat(chat, cfg)
}

function parseArgs(m, ctx) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  if (!text && Array.isArray(ctx.args)) text = ctx.args.join(' ')
  return { command, text: text.trim(), args: text.trim().split(/\s+/).filter(Boolean) }
}
const isAdminLike = (m, ctx) => !!(m.isAdmin || ctx.isAdmin || m.isOwner || ctx.isOwner || m.isROwner || ctx.isROwner)
async function participantsOf(m, ctx) {
  const p = ctx.participants || m.participants || []
  const list = (Array.isArray(p) ? p : []).map((x) => typeof x === 'string' ? x : (x?.id || x?.jid || '')).filter(Boolean)
  if (list.length) return list
  const conn = ctx.conn || ctx.sock
  try {
    const meta = conn?.groupMetadata ? await conn.groupMetadata(m.chat) : null
    return (meta?.participants || []).map((x) => x?.id || x?.jid).filter(Boolean)
  } catch { return [] }
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'gop': 'grupshop', 'grpm': 'groupmemory', 'rat': 'rateuser', 'rctn': 'reactionrole' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { command, text, args } = parseArgs(m, ctx)
  const cmd = command
  try {
    if (!m.isGroup) { await m.reply('Perintah ini hanya bisa dipakai di grup.'); return }
    const cfg = getChat(m.chat)
    const sub = (args[0] || '').toLowerCase()
    const rest = args.slice(1).join(' ')

    if (cmd === 'groupmemory') {
      const entries = Object.entries(cfg.activity).sort((a, b) => b[1] - a[1])
      const top = entries[0]
      const total = entries.reduce((a, [, n]) => a + n, 0)
      const members = await participantsOf(m, ctx)
      await m.reply(`🧠 Memori Grup\n\n👥 Member: ${members.length}\n💬 Aktivitas tercatat: ${total} (sejak bot restart)\n🏆 Member teratas: ${top ? `${nameOf(top[0])} (${top[1]} aktivitas)` : '(belum ada data)'}\n✨ Vibe grup: ${pick(VIBES)}\n⭐ Momen: ${entries.length ? `${entries.length} member pernah tercatat aktif` : 'belum ada momen terekam — ajak member ngobrol dulu!'}\n\nCatatan: tanpa hook pesan, memori hanya mencatat aktivitas lewat command.`)
      return
    }

    if (cmd === 'grupshop') {
      if (sub === 'buy') {
        const id = parseInt(args[1], 10)
        const item = cfg.shop.find((x) => x.id === id)
        if (!item) { await m.reply('Item tidak ditemukan. Lihat daftar: .grupshop'); return }
        const coins = cfg.coins[m.sender] || 0
        if (coins < item.price) { await m.reply(`Koin kamu tidak cukup (${coins}/${item.price}). Kumpulkan koin lewat aktivitas grup dan .grupshop klaim.`); return }
        cfg.coins[m.sender] = coins - item.price
        if (!cfg.owned[m.sender]) cfg.owned[m.sender] = []
        cfg.owned[m.sender].push(item.id)
        setChat(m.chat, cfg)
        await m.reply(`🛍️ Berhasil membeli *${item.name}* seharga ${item.price} koin! Sisa koin: ${cfg.coins[m.sender]}.`)
        return
      }
      if (sub === 'add') {
        if (!isAdminLike(m, ctx)) { await m.reply('Menambah item toko khusus admin grup.'); return }
        const parts = rest.split('|').map((x) => x.trim()).filter(Boolean)
        const price = parseInt(parts[1], 10)
        if (!parts[0] || !price || price < 1) { await m.reply('Contoh: .grupshop add Badge Baru | 150 | badge'); return }
        const item = { id: cfg.shopSeq++, name: parts[0], price, type: parts[2] || 'badge', desc: parts[3] || '' }
        cfg.shop.push(item); setChat(m.chat, cfg)
        await m.reply(`Item #${item.id} ditambahkan: *${item.name}* (${item.price} koin, ${item.type}).`)
        return
      }
      if (sub === 'coins') {
        const target = m.mentionedJid?.[0] || m.sender
        const owned = (cfg.owned[target] || []).map((id) => cfg.shop.find((x) => x.id === id)?.name).filter(Boolean)
        await m.reply(`🪙 Koin ${nameOf(target)}: ${cfg.coins[target] || 0}\nItem dimiliki: ${owned.join(', ') || '-'}`)
        return
      }
      if (sub === 'leaderboard' || sub === 'top') {
        const rows = Object.entries(cfg.coins).sort((a, b) => b[1] - a[1]).slice(0, 10)
        if (!rows.length) { await m.reply('Belum ada koin. Klaim harian: .grupshop klaim'); return }
        await m.reply(`🏆 Leaderboard koin grup:\n` + rows.map(([id, c], i) => `${i + 1}. ${nameOf(id)} — ${c} koin`).join('\n'))
        return
      }
      if (sub === 'klaim' || sub === 'claim') {
        if (cfg.lastClaim[m.sender] === todayStr()) { await m.reply('Klaim harian sudah diambil hari ini. Coba lagi besok.'); return }
        cfg.lastClaim[m.sender] = todayStr()
        cfg.coins[m.sender] = (cfg.coins[m.sender] || 0) + 50
        cfg.activity[m.sender] = (cfg.activity[m.sender] || 0) + 1
        setChat(m.chat, cfg)
        await m.reply(`🎁 Klaim harian: +50 koin! Total koin kamu: ${cfg.coins[m.sender]}.`)
        return
      }
      await m.reply(`🛍️ Toko Grup — koin kamu: ${cfg.coins[m.sender] || 0}\n\n${cfg.shop.map((it) => `#${it.id} ${it.name} — ${it.price} koin (${it.type})${it.desc ? ' — ' + it.desc : ''}`).join('\n')}\n\n.grupshop buy <id> | .grupshop add <nama> | <harga> | <tipe> (admin)\n.grupshop coins | .grupshop leaderboard | .grupshop klaim`)
      return
    }

    if (cmd === 'motw') {
      if (sub === 'auto') {
        if (!isAdminLike(m, ctx)) { await m.reply('Pengaturan MOTW otomatis khusus admin grup.'); return }
        if (args[1] !== 'on' && args[1] !== 'off') { await m.reply('.motw auto on|off'); return }
        cfg.motw.auto = args[1] === 'on'; setChat(m.chat, cfg)
        await m.reply(`MOTW otomatis ${args[1] === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.`)
        return
      }
      if (sub === 'reset') {
        if (!isAdminLike(m, ctx)) { await m.reply('Reset MOTW khusus admin grup.'); return }
        cfg.activity = {}; cfg.motw.history = []; setChat(m.chat, cfg)
        await m.reply('Data aktivitas MOTW direset.')
        return
      }
      if (sub === 'history') {
        const rows = cfg.motw.history.slice(-10).map((h) => `${h.week}: ${nameOf(h.who)} (${h.count})`).join('\n') || '(belum ada riwayat)'
        await m.reply(`📜 Riwayat Member of the Week:\n${rows}`)
        return
      }
      const entries = Object.entries(cfg.activity).sort((a, b) => b[1] - a[1])
      if (!entries.length) { await m.reply('Belum ada data aktivitas minggu ini.\n\n.motw | .motw auto on|off | .motw reset | .motw history'); return }
      const [who, count] = entries[0]
      const week = new Date().toISOString().slice(0, 10)
      if (!cfg.motw.history.some((h) => h.week === week && h.who === who)) {
        cfg.motw.history.push({ week, who, count }); setChat(m.chat, cfg)
      }
      await m.reply(`👑 Member of the Week:\n${nameOf(who)} — ${count} aktivitas tercatat!\n\nSelamat! 🎉\n\nRunner-up: ${entries.slice(1, 4).map(([id, c]) => `${nameOf(id)} (${c})`).join(', ') || '-'}`)
      return
    }

    if (cmd === 'rateuser') {
      const target = m.mentionedJid?.[0]
      const stars = parseInt(args[args.length - 1] === target ? '' : args.find((a) => /^[1-5]$/.test(a)), 10)
      const comment = args.filter((a) => a !== String(stars) && !a.startsWith('@')).join(' ')
      if (!target || !stars) { await m.reply('Contoh: .rateuser @user 5 Boss gede'); return }
      if (!cfg.ratings[target]) cfg.ratings[target] = []
      cfg.ratings[target].push({ by: m.sender, stars, comment: comment || '-', at: new Date().toISOString() })
      setChat(m.chat, cfg)
      const list = cfg.ratings[target]
      const avg = (list.reduce((a, r) => a + r.stars, 0) / list.length).toFixed(1)
      await m.reply(`⭐ Rating untuk ${nameOf(target)}: ${'⭐'.repeat(stars)}${'☆'.repeat(5 - stars)} (${stars}/5)\n"${comment || '-'}" — ${nameOf(m.sender)}\n\nRata-rata ${nameOf(target)}: ${avg}/5 dari ${list.length} rating.`)
      return
    }

    if (cmd === 'reactionrole') {
      if (sub === 'add') {
        if (!isAdminLike(m, ctx)) { await m.reply('Mengatur reaction role khusus admin grup.'); return }
        if (!m.quoted?.key?.id) { await m.reply('Reply pesan target dulu, lalu: .reactionrole add <emoji> <nama role>'); return }
        const emoji = args[1]
        const role = args.slice(2).join(' ')
        if (!emoji || !role) { await m.reply('Contoh: .reactionrole add 🎮 Gamer (reply pesan target)'); return }
        cfg.reactionRoles[emoji] = { role, msgId: m.quoted.key.id }
        setChat(m.chat, cfg)
        await m.reply(`✅ Reaction role ditambahkan: ${emoji} → *${role}* (pada pesan yang di-reply).\nCatatan: pemberian role saat member bereaksi butuh hook reaksi dispatcher.`)
        return
      }
      if (sub === 'list' || !sub) {
        const rows = Object.entries(cfg.reactionRoles).map(([e, v]) => `${e} → ${v.role} (pesan ${String(v.msgId).slice(0, 12)}…)`).join('\n') || '(belum ada mapping)'
        await m.reply(`🎭 Reaction roles:\n${rows}\n\n.reactionrole add <emoji> <role> (reply pesan) | .reactionrole del <emoji>`)
        return
      }
      if (sub === 'del') {
        if (!isAdminLike(m, ctx)) { await m.reply('Menghapus reaction role khusus admin grup.'); return }
        const emoji = args[1]
        if (!cfg.reactionRoles[emoji]) { await m.reply('Mapping tidak ditemukan.'); return }
        delete cfg.reactionRoles[emoji]; setChat(m.chat, cfg)
        await m.reply(`Mapping ${emoji} dihapus.`)
        return
      }
      await m.reply('.reactionrole add <emoji> <role> (reply pesan) | list | del <emoji>')
      return
    }

    await m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply(`❌ ${cmd} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

const config = {
  name: 'groupmemory',
  alias: [...COMMANDS.slice(1), 'grpm', 'gop', 'rat', 'rctn'],
  category: 'group',
  description: 'Fitur sosial grup: memori grup, toko mini koin, member of the week, rating member, role dari reaksi',
  usage: '.groupmemory | .grupshop | .motw | .rateuser @user <1-5> <komentar> | .reactionrole add <emoji> <role>',
}
handler.command = [...COMMANDS, "gop", "grpm", "rat", "rctn"]
handler.help = ['groupmemory', 'grupshop | buy <id> | add <nama> | <harga> | <tipe> | coins | leaderboard | klaim', 'motw | auto on|off | reset | history', 'rateuser @user <1-5> <komentar>', 'reactionrole add <emoji> <role> (reply pesan) | list | del <emoji>']
handler.tags = ['group']
handler.group = true

module.exports = handler
module.exports.noteGroupActivity = noteGroupActivity
