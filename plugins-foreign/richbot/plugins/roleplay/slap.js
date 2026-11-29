// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
import { executeRpAction } from "../../src/lib/features/elysia-roleplay.js";

const pluginConfig = {
  name: "slap",
  alias: ['tampar'],
  category: "roleplay",
  description: "Aksi roleplay tampar dengan animasi anime",
  usage: ".slap @user",
  example: ".slap @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "slap",
    emoji: "👋",
    label: "Tampar",
    needTarget: true,
    affectionDelta: -2,
    templateTarget: '{sender} menampar {target} dengan penuh drama! 👋💥',
    templateSelf: '{sender} menepuk pipinya sendiri biar sadar!',
  });
}

export { pluginConfig as config, handler };
