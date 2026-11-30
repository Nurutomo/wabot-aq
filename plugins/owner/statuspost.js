// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-statuspost.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-statuspost.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-statuspost.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Posting status/story WA dari bot (owner only)

async function handler(m, { conn, text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  try {
    const sock = conn?.sock || conn
    if (typeof sock.sendMessage !== 'function') return m.reply('Socket bot tidak bisa mengirim status.')
    let buf = null
    if (m.quoted && typeof m.quoted.download === 'function') {
      try { const b = await m.quoted.download(); if (b && b.length > 100) buf = Buffer.from(b) } catch {}
    }
    if (!buf && typeof m.download === 'function') {
      try { const b = await m.download(); if (b && b.length > 100) buf = Buffer.from(b) } catch {}
    }
    if (buf) {
      await sock.sendMessage('status@broadcast', { image: buf, caption: raw || '' })
      return m.reply(`✅ Status gambar terkirim (${(buf.length / 1024).toFixed(1)} KB)${raw ? ' dengan caption.' : '.'}`)
    }
    if (!raw) return m.reply(`Pakai: ${usedPrefix}swpost <teks>\nAtau reply gambar dengan caption ${usedPrefix}swpost <teks opsional>\nContoh: ${usedPrefix}swpost Halo semua, bot lagi online!`)
    await sock.sendMessage('status@broadcast', { text: raw })
    return m.reply('✅ Status teks terkirim.')
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'statuspost',
  alias: ["postsw", "swpost", "sst"],
  category: 'owner',
  description: 'Posting status/story WA dari bot (owner only)',
  usage: '.swpost <teks>',
  isOwner: true,
}
handler.command = ["statuspost", "postsw", "swpost", "sst"]
handler.help = ["swpost <teks>", "swpost (reply gambar + caption)"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler