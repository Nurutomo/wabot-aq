// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Adaptasi Stage 11 Batch C (2026-11-29) dari RYO-YAMADA-MD (GPL-3.0-or-later)
// untuk wabot-aq (Baileys 7 + lowdb target). Sumber: plugins/owner/setppbot.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); handler.owner = true
// ditegakkan dispatcher lewat lib/permission.js (checkAccess).
// Patch lokal:
// - hapus m.react (tidak ada di smsg target, lib/wa/normalize.js);
// - Toolkit.toUrl tidak pernah diimpor sumber (ReferenceError) -> buffer
//   dikirim langsung, tanpa upload URL;
// - conn.updateProfilePicture LegacyClient hanya terima Buffer/path, bukan
//   { url } -> pakai socket Baileys mentah (conn.sock || conn);
// - conn.user.id tidak ada di LegacyClient (pakai .jid) -> fallback berantai.
const handler = async (m, { conn }) => {
  try {
    const q = m.quoted || m
    const mime = q.mimetype || q.msg?.mimetype

    if (!mime?.startsWith('image/')) {
      return m.reply('Reply foto yang mau dijadikan PP bot.')
    }

    const buffer = await q.download()
    if (!buffer) throw 'Gagal download foto!'

    const raw = (conn && conn.sock) || conn
    const botJid = (conn && conn.user && (conn.user.jid || conn.user.id)) || (raw && raw.user && raw.user.id)
    if (!botJid) throw 'JID bot tidak diketahui.'

    await raw.updateProfilePicture(botJid, buffer)
    m.reply('Foto profil bot berhasil diubah.')
  } catch (e) {
    console.error(e)
    m.reply(`Gagal: ${e.message || e}`)
  }
}

handler.help = ['setppbot']
handler.tags = ['owner']
handler.command = ['setppbot', 'stpp']
handler.owner = true

module.exports = handler