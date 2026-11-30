// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/extra/owner/setbio.js -> plugins/owner/setbio.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Adaptasi Stage 11 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/plugins/extra/owner/setbio.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); handler.owner = true
// ditegakkan dispatcher lewat lib/permission.js (checkAccess).
// Patch lokal: client.updateProfileStatus tidak ada di LegacyClient
// (lib/wa/legacy.js) -> pakai socket Baileys mentah (conn.sock || conn),
// pola Stage 9. Branding sumber dipertahankan (teks generik).
let handler = async (m, { sock, conn, text, usedPrefix, command }) => {
  const raw = (conn && conn.sock) || conn || sock
  const input = (text || '').trim()

  if (!input) {
    return m.reply(`Harap masukkan teks bio baru!\nContoh:\n${usedPrefix}${command} Bot WhatsApp Multi-Device`)
  }

  try {
    await raw.updateProfileStatus(input)
    return m.reply(`✓ Sukses mengubah Bio / Status Bot menjadi:\n"${input}"`)
  } catch (e) {
    return m.reply(`Gagal mengubah Bio Bot:\n${e.message || e}`)
  }
}

handler.command = ['setbio', 'setstatus', 'setstatusbot', 'setbiobot', 'stst', 'stbb']
handler.owner = true
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botadmin = false
handler.noJadiBot = false

module.exports = handler;
