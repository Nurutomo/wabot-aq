// [Stage 14 Batch E 2026-11-29] Adaptasi ke wabot-aq (Baileys 7 + lowdb target).
// Perubahan dari sumber dicatat di implementation-stage14-batchE.md.
import { executeRpAction } from "../../src/lib/features/elysia-roleplay.js";

const pluginConfig = {
  name: "cuddle",
  alias: ['manja'],
  category: "roleplay",
  description: "Aksi roleplay cuddle dengan animasi anime",
  usage: ".cuddle @user",
  example: ".cuddle @user",
  isOwner: false, isPremium: false, isGroup: false, isPrivate: false,
  cooldown: 4, energi: 0, isEnabled: true,
};

async function handler(m, { sock }) {
  await executeRpAction(m, sock, {
    action: "cuddle",
    emoji: "🫶",
    label: "Cuddle",
    needTarget: true,
    affectionDelta: 9,
    templateTarget: '{sender} bersandar manja di samping {target}! 🫶',
    templateSelf: '{sender} bergelung nyaman sendirian.',
  });
}

export { pluginConfig as config, handler };
