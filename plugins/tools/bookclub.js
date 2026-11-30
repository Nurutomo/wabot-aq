// Migrated from plugins-foreign/rara-rewrite/rara-otherA-bookclub.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-bookclub.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-bookclub.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aibookclub.js): klub baca buku di grup —
// start (admin), join, discuss (AI), summary, info, end. Ditulis ulang dari nol
// dengan penyimpanan in-memory per grup (hilang saat restart). Diskusi memakai
// AI tanpa key milik bot (lib/unlimitedai.cjs) sebagai moderator klub.
const { UnlimitedAI } = require('../../lib/unlimitedai.cjs')

const COMMANDS = ['aibookclub', 'bookclub']

const config = {
  name: 'aibookclub',
  alias: ['bookclub', 'aibo', 'boo'],
  category: 'smart',
  description: 'Klub baca buku di grup — start, join, diskusi (AI), ringkasan',
  usage: 'bookclub start <judul> [hari] | bookclub join | bookclub discuss <bab> | bookclub summary <bab> <teks> | bookclub info | bookclub end'
}

const clubs = new Map() // gid -> club
const isAdminLike = (m) => !!(m.isAdmin || m.isOwner || m.isROwner)
const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const gid = m.chat
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  const isGroup = !!m.isGroup || String(gid || '').endsWith('@g.us')
  if (!isGroup) {
    await m.reply('👥 Book club hanya bisa dipakai di grup.')
    return
  }
  if (sub === 'start' || sub === 'mulai') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    const last = args[args.length - 1]
    const days = /^\d+$/.test(last || '') ? parseInt(last, 10) : 7
    const title = (days !== 7 || /^\d+$/.test(last || '') ? args.slice(1, -1) : args.slice(1)).join(' ').trim()
    if (!title) {
      await m.reply(`Format: ${p}bookclub start <judul buku> [durasi hari]\n💡 Contoh: ${p}bookclub start Atomic Habits`)
      return
    }
    const data = { title, startedBy: m.sender, startedAt: Date.now(), deadlineDays: days, members: [m.sender], discussions: [], summaries: {}, status: 'reading' }
    clubs.set(gid, data)
    await m.reply(`📚 *BOOK CLUB DIMULAI*\n\nBuku: ${title}\nDurasi: ${days} hari\nStatus: Reading\n\nKetik ${p}bookclub join untuk ikut\nKetik ${p}bookclub discuss <bab> untuk diskusi\nKetik ${p}bookclub summary <bab> <ringkasan> untuk submit ringkasan`)
    return
  }
  if (sub === 'join' || sub === 'ikut') {
    const c = clubs.get(gid)
    if (!c) { await m.reply(`Belum ada book club. Mulai dulu: ${p}bookclub start <judul buku>`); return }
    if (c.members.includes(m.sender)) { await m.reply('Kamu sudah ikut book club ini.'); return }
    c.members.push(m.sender)
    await m.reply(`✅ Kamu bergabung dengan book club *${c.title}*.\nAnggota sekarang: ${c.members.length} orang.`)
    return
  }
  if (sub === 'discuss' || sub === 'diskusi') {
    const c = clubs.get(gid)
    if (!c) { await m.reply(`Belum ada book club. Mulai dulu: ${p}bookclub start <judul buku>`); return }
    const topic = args.slice(1).join(' ').trim()
    if (!topic) { await m.reply(`Format: ${p}bookclub discuss <bab/topik>\nContoh: ${p}bookclub discuss bab 1`); return }
    await react(m, '🧠')
    try {
      const ans = await UnlimitedAI(`Kamu moderator klub baca buku. Buku: "${c.title}". Topik diskusi: "${topic}". Berikan 3 pertanyaan diskusi yang menarik + satu insight singkat. Bahasa Indonesia, ringkas.`)
      c.discussions.push({ topic, by: m.sender, ts: Date.now() })
      await m.reply(`💬 *DISKUSI — ${topic}*\nBuku: ${c.title}\n\n${String(ans || '').slice(0, 1500)}`)
    } catch (e) {
      await m.reply(`💬 *DISKUSI — ${topic}*\nBuku: ${c.title}\n\nAI moderator sedang tidak bisa dihubungi. Coba lagi nanti.`)
    }
    return
  }
  if (sub === 'summary' || sub === 'ringkas') {
    const c = clubs.get(gid)
    if (!c) { await m.reply(`Belum ada book club. Mulai dulu: ${p}bookclub start <judul buku>`); return }
    const bab = args[1]
    const text = args.slice(2).join(' ').trim()
    if (!bab || !text) { await m.reply(`Format: ${p}bookclub summary <bab> <ringkasanmu>`); return }
    c.summaries[m.sender] = c.summaries[m.sender] || {}
    c.summaries[m.sender][bab] = text
    await m.reply(`✅ Ringkasan bab ${bab} tersimpan. Terima kasih sudah berbagi!`)
    return
  }
  if (sub === 'info' || sub === 'cek' || !sub) {
    const c = clubs.get(gid)
    if (!c) { await m.reply(`Belum ada book club di grup ini.\nMulai: ${p}bookclub start <judul buku>`); return }
    const daysLeft = Math.max(0, c.deadlineDays - Math.floor((Date.now() - c.startedAt) / 86400000))
    const sumCount = Object.values(c.summaries).reduce((a, x) => a + Object.keys(x).length, 0)
    await m.reply(
      `📚 *BOOK CLUB — INFO*\n\n` +
      `Buku: ${c.title}\n` +
      `Status: ${c.status}\n` +
      `Anggota: ${c.members.length} orang\n` +
      `Sisa waktu: ${daysLeft} hari\n` +
      `Diskusi: ${c.discussions.length} topik\n` +
      `Ringkasan masuk: ${sumCount}`
    )
    return
  }
  if (sub === 'end' || sub === 'selesai') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    const c = clubs.get(gid)
    if (!c) { await m.reply('Belum ada book club yang berjalan.'); return }
    clubs.delete(gid)
    await m.reply(`🏁 *BOOK CLUB SELESAI*\n\nBuku: ${c.title}\nAnggota: ${c.members.length} orang\nDiskusi: ${c.discussions.length} topik\n\nTerima kasih sudah membaca bareng! 📚`)
    return
  }
  await m.reply(`❌ Sub-perintah tidak dikenal.\nKetik ${p}bookclub info untuk status, atau ${p}bookclub start <judul> untuk mulai.`)
}

handler.command = [...COMMANDS, "aibo", "boo"]
handler.help = ['bookclub start <judul>', 'bookclub join', 'bookclub info']
handler.tags = ['smart']

module.exports = handler