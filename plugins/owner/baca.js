// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/owner/baca.js -> plugins/owner/baca.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// Adaptasi Stage 11 Batch B (2026-11-29) dari richbot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: plugins/owner/baca.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); isOwner: true pada config
// dipetakan adapter menjadi wrapped.owner = true, ditegakkan dispatcher
// lewat lib/permission.js (checkAccess).
// Patch lokal:
// - sock.readMessages tidak ada di LegacyClient (lib/wa/legacy.js) ->
//   pakai socket Baileys mentah (sock.sock || sock), pola Stage 9;
//   readMessages terverifikasi ada di Baileys 7.0.0-rc14
//   (LegacyClient.chatRead memakainya secara internal);
// - m.react -> m.react?.(...) (tidak ada di smsg target,
//   lib/wa/normalize.js).
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: ["baca", "read", "markread"],
  alias: ["mark"],
  category: "owner",
  description: "Tandai pesan sebagai sudah dibaca",
  usage: ".baca",
  example: ".baca",
  isOwner: true,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

async function handler(m, { sock }) {
  try {
    const raw = (sock && sock.sock) || sock;
    await raw.readMessages([m.key]);
    await m.react?.("✅");
    return m.reply("📖 *Pesan ditandai sudah dibaca*");
  } catch (err) {
    return m.reply(`❌ Gagal: ${err.message}`);
  }
}
module.exports = wrapRichbot(pluginConfig, handler)