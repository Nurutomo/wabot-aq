// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Adaptasi Stage 12 Batch A (2026-11-29) dari RYO-YAMADA-MD (GPL-3.0-or-later) untuk wabot-aq
// (Baileys 7 + lowdb target). Dipasang via adapter ESM (lib/plugin-compat.js).
// Patch lokal: contoh prompt di pesan throw diganti netral; selebihnya verbatim.
// Endpoint image.pollinations.ai live (HTTP 200, 2026-11-29).
/*
✨ YuriPuki
💫 Nama Fitur: TextToImage
🤖 Type : Plugin Esm
🔗 Sumber : https://whatsapp.com/channel/0029VbATaq46BIErAvF4mv2c
*/

const axios = require('axios')

const getImageUrl = (prompt) => {
  const seed = Date.now().toString() + Math.floor(Math.random() * 1e6).toString()
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?seed=${seed}&enhance=true&nologo=true&model=flux`
}

let handler = async (m, { text, conn }) => {
  if (!text) throw 'Masukkan prompt, contoh: .text2img kucing astronot di bulan'

  const urlImage = getImageUrl(text)
  await conn.sendMessage(m.chat, {
    image: { url: urlImage },
    caption: `🖼️ Prompt: ${text}`
  }, { quoted: m })
}

handler.help = ['text2img <prompt>']
handler.tags = ['ai']
handler.command = /^text2img$|^teg$/i
handler.limit = true 
handler.register = true

module.exports = handler