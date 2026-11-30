// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/tools/getnumber.js -> plugins/tools/getnumber.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Impor bridge + client tak terpakai dihapus; logika murni (quoted/mention/teks/sender).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "getnumber",
    alias: ["getn"],
    category: "tools",
    description: "getnumber",
    usage: ".getnumber",
    example: ".getnumber",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  async function handler(m, { sock, conn, text, usedPrefix, command }) {
      let number = '';

      if (m.quoted) {
          const quotedSender = m.quoted.sender || m.quoted.key?.participant || m.quoted.key?.remoteJid || '';
          number = quotedSender.replace(/[^0-9]/g, '');
      } else if (m.mentionedJid && m.mentionedJid.length > 0) {
          number = m.mentionedJid[0].replace(/[^0-9]/g, '');
      } else if (text) {
          number = text.replace(/[^0-9]/g, '');
      } else {
          number = m.sender.replace(/[^0-9]/g, '');
      }

      if (!number) return m.reply(`*ᴄᴏɴᴛᴏʜ:* \`${usedPrefix + command} @tag/reply\``);

      return m.reply(`📋 *Nomor:* \`${number}\``);
  };
module.exports = wrapRichbot(pluginConfig, handler)