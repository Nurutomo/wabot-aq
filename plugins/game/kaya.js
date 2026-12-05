// Adaptasi Stage 8 Batch A dari HITOSHIMD-V4 plugins/economy/kaya.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// .kaya — leaderboard orang terkaya (total money + bank).
// Perubahan dari sumber:
// - require ../../library/ekonomi (store JSON terpisah) DIBUANG; leaderboard
//   dialihkan ke lib/ekonomi.js target (global.db.data.users).
// - shorekeeper.sendMessage DIBUANG; diganti conn.reply target dengan
//   contextInfo mentionedJid.
// - CATATAN OVERLAP: plugins/game/leaderboard.js (.top koin / .ranking) sudah
//   meranking total money+bank (+invest, setelah pajak bank display-only).
//   .kaya dipertahankan karena kata perintahnya berbeda (kaya/rich/terkaya)
//   dan tampilannya lebih ringkas; datanya sama (money+bank target).
// Lisensi sumber MIT; file ini mengikuti lisensi repo target (GPL-3.0).
'use strict'
const eko = require('../../lib/ekonomi')

let handler = async (m, { conn }) => {
  const top = eko.leaderboard(10)
  if (!top.length) return m.reply('Belum ada data ekonomi sama sekali di bot ini.')

  const medali = ['🥇', '🥈', '🥉']
  const rows = top.map((u, i) => `${medali[i] || `${i + 1}.`} @${u.jid.split('@')[0]} — *Rp${eko.fmt(u.total)}*`).join('\n')

  return conn.reply(m.chat,
    `\`⌜ 🏆 Orang Terkaya ⌟\`\n\n${rows}`,
    m, { contextInfo: { mentionedJid: top.map((u) => u.jid) } }
  )
}

// [Audit bentrok 2026-12-04] 'kaya' milik plugins/cek/cekkaya.js (meter kekayaan).
handler.command = /^(rich|richest|terkaya|topkaya|ric|ter|topk)$/i
handler.help = ['terkaya']
handler.tags = ['ekonomi']

module.exports = handler
