// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/owner/buatsaluran.js -> plugins/owner/buatsaluran.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// Adaptasi Stage 11 Batch B (2026-11-29) dari richbot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: plugins/owner/buatsaluran.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); isOwner: true pada config
// dipetakan adapter menjadi wrapped.owner = true, ditegakkan dispatcher
// lewat lib/permission.js (checkAccess).
// Patch lokal:
// - sock.newsletterCreate tidak ada di LegacyClient (lib/wa/legacy.js) ->
//   pakai socket Baileys mentah (sock.sock || sock), pola Stage 9;
//   newsletterCreate terverifikasi ada di Baileys 7.0.0-rc14
//   (node_modules/baileys/lib/Socket/newsletter.js);
// - m.react -> m.react?.(...) (tidak ada di smsg target,
//   lib/wa/normalize.js).
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: ["buatsaluran", "createsaluran", "createnewsletter"],
  alias: ["bts", "crts", "crtn"],
  category: "owner",
  description: "Buat saluran/newsletter baru",
  usage: ".buatsaluran <nama>|<deskripsi>",
  example: ".buatsaluran Info Bot|Update terbaru bot kami",
  isOwner: true,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
};

async function handler(m, { sock }) {
  const raw = (sock && sock.sock) || sock;
  const text = m.text?.trim() || "";
  const pipeIdx = text.indexOf("|");

  let name, description;
  if (pipeIdx === -1) {
    name = text;
    description = "";
  } else {
    name = text.substring(0, pipeIdx).trim();
    description = text.substring(pipeIdx + 1).trim();
  }

  if (!name || name.length < 2) {
    return m.reply(
      "📢 *ʙᴜᴀᴛ sᴀʟᴜʀᴀɴ*\n\n" +
        "> `.buatsaluran Nama Saluran`\n" +
        "> `.buatsaluran Nama|Deskripsi`\n\n" +
        "📝 Contoh:\n" +
        "> `.buatsaluran Info Bot`\n" +
        "> `.buatsaluran Info Bot|Update terbaru bot kami`",
    );
  }

  try {
    const result = await raw.newsletterCreate(name, description || undefined);
    const saluranId = result?.id || result?.thread_metadata?.id || "unknown";
    const saluranName = result?.name || name;
    await m.react?.("✅");
    return m.reply(
      `📢 *sᴀʟᴜʀᴀɴ ᴅɪʙᴜᴀᴛ*\n\n` +
        `> Nama: ${saluranName}\n` +
        (description ? `> Deskripsi: ${description}\n` : "") +
        `> ID: ${saluranId}\n` +
        `> Subscribers: ${result?.subscribers || 0}\n\n` +
        `_Saluran dibuat lewat akun bot._`,
    );
  } catch (err) {
    return m.reply(`❌ Gagal membuat saluran: ${err.message}`);
  }
}
module.exports = wrapRichbot(pluginConfig, handler)