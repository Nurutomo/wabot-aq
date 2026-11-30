// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 12 Batch D 2026-11-29] tqto — ditulis ulang ke data target (pola Stage 7).
// Sumber RYO-YAMADA-MD/plugins/info/tqto.js menampilkan daftar credit donor
// (nama + repo + thumbnail donor) — TIDAK disalin. Versi ini hanya teks target.
let handler = async (m) => {
  const teks = `
*Terima Kasih — wabot-aq*

Bot: *wabot-aq* (Azaelve/wabot-aq)
Owner: Muhammad — ${(global.owner && global.owner[0]) || ''}
Base / upstream: Nurutomo/wabot-aq
Library: Baileys 7

Terima kasih untuk:
❏ Semua user & tester bot ini
❏ Para kontributor open-source di balik Baileys & wabot-aq
`.trim()
  await m.reply(teks)
}

handler.help = ['tqto']
handler.tags = ['info']
handler.command = /^(tqto|thanks)$/i

module.exports = handler