// Adaptasi dari games-wabot (GPL-3.0) plugins/totalfeature.js — Stage 7 Batch C (2026-11-29).
// Perubahan:
// - conn.sendButton sumber -> m.reply teks biasa (lebih tahan terhadap
//   perbedaan signature sendButton antar versi Baileys).
// - global.plugins sudah ada di target (lib/plugin-loader.js) — dipakai langsung.
// - Selain jumlah plugin, ditampilkan juga jumlah command (dihitung dari
//   handler.help tiap plugin) agar angkanya bermakna.
// - Tanpa API, tanpa API key.
let handler = async (m, { conn }) => {
  let plugins = Object.values(global.plugins || {}).filter(v => v && v.help && v.tags)
  let totalfeatures = plugins.length
  let totalCmd = 0
  for (let plugin of plugins) {
    let helps = Array.isArray(plugin.help) ? plugin.help : [plugin.help]
    totalCmd += helps.length
  }
  return m.reply(`🧩 *Total fitur:* ${totalfeatures} plugin\n🔧 *Total command:* ${totalCmd} command\n\nKetik *.menu* untuk melihat daftarnya.`)
}

handler.help = ['totalfeature']
handler.tags = ['info']
handler.command = /^(totalfeature|ttl)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botAdmin = false
handler.fail = null
handler.exp = 0
handler.limit = false

module.exports = handler
