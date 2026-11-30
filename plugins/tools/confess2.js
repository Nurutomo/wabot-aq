// Migrated from plugins-foreign/rara-rewrite/rara-otherA-confess2.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-confess2.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-confess2.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/confess-menfess/confess2.js): confess anonim /
// non-anonim ke channel terpusat, dengan reply per confess, like (dedup), list,
// detail, mode anon, stats, hapus (owner). Ditulis ulang dari nol dengan
// penyimpanan in-memory (hilang saat restart — dicatat di balasan). Channel tujuan
// disetel dengan .confess2 setchannel di grup/channel itu.
const COMMANDS = ['confess2', 'confessv2', 'confessv3', 'confessch', 'confesschannel']

const config = {
  name: 'confess2',
  alias: ['confessv2', 'confessv3', 'confessch', 'confesschannel', 'conf', 'cnf', 'cnfs', 'coh', 'cel'],
  category: 'confess menfess',
  description: 'Confess ke channel terpusat: anonim/non-anonim + reply, like, stats',
  usage: 'confess2 <pesan> | confess2 say <pesan> | confess2 reply <id> <balasan> | confess2 like <id> | confess2 list | confess2 read <id/nomor> | confess2 setchannel | confess2 mode <anon/nonanon> | confess2 stats'
}

const SUBS = new Set(['confess', 'kirim', 'say', 'ngomong', 'reply', 'balas', 'like', 'suka', 'list', 'daftar', 'read', 'baca', 'del', 'hapus', 'setchannel', 'mode', 'stats', 'statistik', 'help', 'bantuan', 'menu'])
const ch = { channel: null, mode: 'anon', posts: [], seq: 0 }
const isOwner = (m) => !!(m.isOwner || m.isROwner)

function genId() {
  return 'CF' + String(++ch.seq).padStart(4, '0')
}
function findPost(key) {
  const k = String(key || '').toUpperCase()
  return ch.posts.find((p) => p.id === k) || ch.posts[Number(k) - 1] || null
}
function buildPost(p) {
  const lines = [
    `💌 *CONFESS #${p.number} — ${p.id}*`,
    '',
    p.text,
    '',
    `👤 ${p.anon ? 'Anonim' : p.authorName}`,
    `❤️ ${p.likes.size} suka · 💬 ${p.replies.length} balasan`,
    `🕐 ${new Date(p.ts).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`,
    '',
    `💬 Balas: .confess2 reply ${p.id} <pesan>`,
    `❤️ Suka: .confess2 like ${p.id}`,
    `📖 Detail: .confess2 read ${p.number}`
  ]
  return lines.join('\n')
}
function helpText(p) {
  return [
    '💌 *CONFESS V2 — CHANNEL TERPUSAT*', '',
    `🔒 Anonim : ${p}confess2 <pesan>`,
    `👤 Non-anonim : ${p}confess2 say <pesan>`,
    `💬 REPLY — ${p}confess2 reply <id> <balasan>`,
    `❤️ LIKE — ${p}confess2 like <id>`,
    `📋 LIST — ${p}confess2 list`,
    `📖 DETAIL — ${p}confess2 read <id/nomor>`,
    `📢 SET CHANNEL — ${p}confess2 setchannel (di grup tujuan)`,
    `🔀 MODE — ${p}confess2 mode <anon/nonanon>`,
    `📊 STATS — ${p}confess2 stats`,
    `🗑️ HAPUS — ${p}confess2 del <id/nomor> (owner)`,
    '',
    ch.channel ? `📢 Channel saat ini: ${ch.channel}` : '⚠️ Channel belum disetel — confess hanya tersimpan & bisa dibaca lewat list/read.',
    `🔀 Mode default: ${ch.mode === 'anon' ? 'anonim' : 'non-anonim'}`,
    '',
    '_Data tersimpan di memori bot (hilang saat restart)._'
  ].join('\n')
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? '').trim()
  const args = raw.split(/\s+/).filter(Boolean)
  const first = String(args[0] || '').toLowerCase()
  const sub = SUBS.has(first) ? first : ''
  const rest = sub ? args.slice(1) : args

  if (!raw) {
    await m.reply(helpText(p))
    return
  }
  if (sub === 'help' || sub === 'bantuan' || sub === 'menu') {
    await m.reply(helpText(p))
    return
  }
  if (sub === 'setchannel') {
    ch.channel = m.chat
    await m.reply(`📢 *CHANNEL CONFESS DISETEL*\n\nConfess baru akan dikirim ke chat ini.\nMode: ${ch.mode === 'anon' ? 'anonim' : 'non-anonim'}`)
    return
  }
  if (sub === 'mode') {
    const mode = String(args[1] || '').toLowerCase()
    if (mode !== 'anon' && mode !== 'nonanon') {
      await m.reply(`Format: ${p}confess2 mode <anon/nonanon>\nMode saat ini: ${ch.mode}`)
      return
    }
    ch.mode = mode
    await m.reply(`🔀 Mode confess diubah ke: *${mode === 'anon' ? 'anonim' : 'non-anonim'}*`)
    return
  }
  if (sub === 'stats' || sub === 'statistik') {
    const likes = ch.posts.reduce((a, x) => a + x.likes.size, 0)
    const replies = ch.posts.reduce((a, x) => a + x.replies.length, 0)
    await m.reply(
      `📊 *STATISTIK CONFESS*\n\n` +
      `▪ Total confess: ${ch.posts.length}\n` +
      `▪ Total like: ${likes}\n` +
      `▪ Total balasan: ${replies}\n` +
      `▪ Channel: ${ch.channel || 'belum disetel'}\n` +
      `▪ Mode: ${ch.mode}`
    )
    return
  }
  if (sub === 'list' || sub === 'daftar') {
    if (!ch.posts.length) {
      await m.reply('📋 Belum ada confess.\nKirim dengan: ' + p + 'confess2 <pesan>')
      return
    }
    const lines = ['📋 *DAFTAR CONFESS*', '']
    ch.posts.slice(-20).forEach((x) => {
      lines.push(`#${x.number} ${x.id} — ${x.text.slice(0, 60)}${x.text.length > 60 ? '…' : ''} (❤️ ${x.likes.size})`)
    })
    lines.push('', `Baca detail: ${p}confess2 read <id/nomor>`)
    await m.reply(lines.join('\n'))
    return
  }
  if (sub === 'read' || sub === 'baca') {
    const post = findPost(rest[0])
    if (!post) {
      await m.reply(`❌ Confess "${rest[0] || ''}" tidak ditemukan.\nLihat daftar: ${p}confess2 list`)
      return
    }
    const lines = [buildPost(post)]
    if (post.replies.length) {
      lines.push('', '💬 *Balasan:*')
      post.replies.forEach((r, i) => lines.push(`${i + 1}. ${r.anon ? 'Anonim' : r.authorName}: ${r.text}`))
    }
    await m.reply(lines.join('\n'))
    return
  }
  if (sub === 'like' || sub === 'suka') {
    const post = findPost(rest[0])
    if (!post) {
      await m.reply(`❌ Confess "${rest[0] || ''}" tidak ditemukan.`)
      return
    }
    if (post.likes.has(m.sender)) {
      post.likes.delete(m.sender)
      await m.reply(`💔 Like dicabut dari ${post.id}. Total suka: ${post.likes.size}`)
      return
    }
    post.likes.add(m.sender)
    await m.reply(`❤️ Kamu menyukai ${post.id}. Total suka: ${post.likes.size}`)
    return
  }
  if (sub === 'reply' || sub === 'balas') {
    const post = findPost(rest[0])
    const text = rest.slice(1).join(' ').trim()
    if (!post) {
      await m.reply(`❌ Confess "${rest[0] || ''}" tidak ditemukan.`)
      return
    }
    if (!text) {
      await m.reply(`Format: ${p}confess2 reply ${post.id} <balasan>`)
      return
    }
    post.replies.push({ text, authorName: m.pushName || m.sender.split('@')[0], anon: ch.mode === 'anon', ts: Date.now() })
    await m.reply(`💬 Balasanmu untuk ${post.id} tersimpan.`)
    if (ch.channel && ch.channel !== m.chat) {
      await sock.sendMessage(ch.channel, { text: `💬 *Balasan untuk ${post.id}*\n\n${text}\n\n👤 ${ch.mode === 'anon' ? 'Anonim' : (m.pushName || 'Seseorang')}` }).catch(() => {})
    }
    return
  }
  if (sub === 'del' || sub === 'hapus') {
    if (!isOwner(m)) {
      await m.reply('❌ Hanya owner yang bisa menghapus confess.')
      return
    }
    const post = findPost(rest[0])
    if (!post) {
      await m.reply(`❌ Confess "${rest[0] || ''}" tidak ditemukan.`)
      return
    }
    ch.posts = ch.posts.filter((x) => x !== post)
    await m.reply(`🗑️ Confess ${post.id} dihapus.`)
    return
  }
  // kirim confess (default / say / confess / ngomong)
  const anon = sub !== 'say' && sub !== 'ngomong' ? ch.mode === 'anon' : false
  const text = (sub === 'say' || sub === 'ngomong' || sub === 'confess' || sub === 'kirim' ? rest : args).join(' ').trim()
  if (!text) {
    await m.reply(helpText(p))
    return
  }
  if (text.length > 2000) {
    await m.reply('❌ Pesan confess maksimal 2000 karakter.')
    return
  }
  const post = {
    id: genId(), number: ch.posts.length + 1, text,
    authorName: m.pushName || m.sender.split('@')[0], author: m.sender,
    anon, likes: new Set(), replies: [], ts: Date.now()
  }
  ch.posts.push(post)
  if (ch.channel && ch.channel !== m.chat) {
    await sock.sendMessage(ch.channel, { text: buildPost(post) }).catch(() => {})
    await m.reply(`✅ Confess ${post.id} terkirim ke channel.`)
  } else {
    await m.reply(`✅ Confess tersimpan sebagai ${post.id}.\n\n${buildPost(post)}\n\n${ch.channel ? '' : '⚠️ Channel belum disetel — jalankan ' + p + 'confess2 setchannel di grup tujuan.'}`)
  }
}

handler.command = [...COMMANDS, "cel", "cnf", "cnfs", "coh", "conf"]
handler.help = ['confess2 <pesan>', 'confess2 list', 'confess2 stats']
handler.tags = ['confess menfess']

module.exports = handler