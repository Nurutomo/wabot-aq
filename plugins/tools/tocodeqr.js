// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/tools/tocodeqr.js -> plugins/tools/tocodeqr.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch D 2026-11-29] Adaptasi xorizn-bot zenith tools/tocodeqr.js — sock->conn, branding donor -> wabot-aq. api.qrserver.com live (probe 200 PNG).
const pluginConfig = {
  name: "tocodeqr",
  alias: ["qrurl", "linktoqr", "toco", "lnkt"],
  category: "tools",
  description: "Convert link menjadi QR Code",
  usage: ".tocodeqr <link>",
  example: ".tocodeqr https://youtube.com",
  cooldown: 3,
  energi: 0,
  isOwner: false,
  isGroup: false,
  isPrivate: false,
  isPremium: false,
  isEnabled: true,
};

async function handler(m, { conn }) {

  const text = m.args[0]

  if (!text) {
    return m.reply(
`🌸 *WABOT-AQ QR GENERATOR*

Konichiwa darling ${m.pushName || ""} ✨

Gunakan seperti ini yaa :

.tocodeqr https://example.com

wabot-aq akan mengubah link itu
menjadi QR Code yang bisa discan 😋`
    )
  }

  try {

    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(text)}`

    await conn.sendMessage(m.chat, {
      image: { url: qrUrl },
      caption:
`💗 *WABOT-AQ QR CODE*

🔗 Link :
${text}

✨ Scan QR ini untuk membuka link nya yaa darling`
    }, { quoted: m })

  } catch (err) {

    m.reply(
`❌ *ERROR*

wabot-aq gagal membuat QR Code 😢

${err.message}`
    )

  }

}

module.exports = wrapRichbot(pluginConfig, handler);
