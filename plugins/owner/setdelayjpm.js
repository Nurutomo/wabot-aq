// Set delay JPM — atur jeda antar kirim JPM ke grup (owner-only).
// Diadaptasi Stage 8 Batch B (2026-11-29) dari xorizn-bot (ISC)
// src/engine/aurora/plugins/jpm/setdelayjpm.js.
// Perbedaan dari sumber:
//   - Kontrak aurora -> kontrak wabot-aq; db.setting('jedaJpm') engine aurora
//     diganti lib/jpm.js (store bersama keluarga JPM) supaya delay ini
//     benar-benar dipakai .jpm/.jpmht/.jpmupdate/.autojpm.
//   - Tombol interactiveButtons sumber DIBUANG (target tidak memakai pola
//     itu); diganti teks biasa. Range dipertahankan: 1000–30000 ms.
const { getDelay, setDelay } = require('../../lib/jpm')

let handler = async (m, { text, usedPrefix }) => {
  const input = (text || '').trim()
  const current = getDelay()

  if (!input) {
    return m.reply(
      `⏱️ *JPM DELAY*\n\n` +
      `> Delay saat ini: *${current}ms* (${(current / 1000).toFixed(1)}s)\n\n` +
      `*CARA PAKAI:*\n` +
      `> \`${usedPrefix}setdelayjpm <ms>\`\n\n` +
      `*CONTOH:*\n` +
      `> \`${usedPrefix}setdelayjpm 3000\` → 3 detik\n` +
      `> \`${usedPrefix}setdelayjpm 5000\` → 5 detik\n` +
      `> \`${usedPrefix}setdelayjpm 10000\` → 10 detik\n\n` +
      `> Range: *1000ms - 30000ms*`
    )
  }

  const ms = parseInt(input)
  if (isNaN(ms) || ms < 1000 || ms > 30000) {
    return m.reply(`❌ Delay harus antara *1000ms* (1s) sampai *30000ms* (30s).`)
  }

  setDelay(ms)
  return m.reply(
    `✅ *DELAY JPM DIUBAH*\n\n` +
    `> Sebelumnya: *${current}ms* (${(current / 1000).toFixed(1)}s)\n` +
    `> Sekarang: *${ms}ms* (${(ms / 1000).toFixed(1)}s)\n\n` +
    `> Estimasi 100 grup: *${Math.ceil((100 * ms) / 60000)} menit*`
  )
}

handler.help = ['setdelayjpm <ms>']
handler.tags = ['owner']
handler.command = /^(setdelayjpm|delayjpm|jedajpm|setjedajpm|setd|dly|je|setj)$/i
handler.rowner = true

module.exports = handler
