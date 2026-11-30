// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/fun/halah.js -> plugins/fun/halah.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
const pluginConfig = {
  name: "halah",
  alias: ["hilih"],
  category: "fun",
  description: "Ubah teks ke gaya Halah/Hilih",
  usage: ".halah <teks> / .hilih <teks>",
  example: ".halah congratulations",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
}

function gayaHalah(text) {
  if (/cangratalataans|laval|rala|raward|samakan|sarang|barantaraksa|nashakaga chasata/i.test(text)) return null
  return text.replace(/[aeou]/gi, "a").replace(/congratulations/gi, "cangratalataans").replace(/you/gi, "yaa").replace(/level/gi, "laval").replace(/role/gi, "rala").replace(/reward/gi, "raward").replace(/semakin/gi, "samakan").replace(/sering/gi, "sarang").replace(/berinteraksi/gi, "barantaraksa").replace(/dengan/gi, "dangan").replace(/nishikigi chisato/gi, "nashakaga chasata").replace(/money/gi, "manay")
}
function gayaHilih(text) {
  if (/cingritilitiins|livil|rili|riwird|simikin|siring|birintiriksi|nishikigi chisiti/i.test(text)) return null
  return text.replace(/[aeou]/gi, "i").replace(/congratulations/gi, "cingritilitiins").replace(/you/gi, "yii").replace(/level/gi, "livil").replace(/role/gi, "rili").replace(/reward/gi, "riwird").replace(/semakin/gi, "simikin").replace(/sering/gi, "siring").replace(/berinteraksi/gi, "birintiriksi").replace(/dengan/gi, "dingin").replace(/nishikigi chisato/gi, "nishikigi chisiti").replace(/money/gi, "miniy")
}

async function handler(m, { command }) {
  const text = m.text?.trim() || ""
  if (!text) return m.reply(`🔁 Kirim teks setelah \`${m.prefix}${m.command}\` atau reply ke pesan teks.`)
  const out = command === "hilih" ? gayaHilih(text) : gayaHalah(text)
  if (!out) return m.reply("🚫 Teks ini sudah pernah diubah sebelumnya.")
  return m.reply(out)
}

module.exports = wrapRichbot(pluginConfig, handler);
