// Adaptasi dari ShiraoriBOT-V3 (MIT) plugins/infobot.js — Stage 7 Batch C (2026-11-29).
// Keputusan duplikat: entri #25 (Shiraori) DIPASANG, entri #29 (games-wabot
// plugins/info.js) di-SKIP. Alasan: Shiraori lebih lengkap (statistik plugin/
// command/user/grup + uptime + mention owner) dan lebih mudah dibersihkan;
// games-wabot memakai global.DATABASE._data.users & global.linkGC (tidak ada
// di target) serta memuat nomor donasi pemilik sumber (data pribadi).
// Perubahan:
// - Bug sumber diperbaiki: `Object.values(plugins)` (variabel `plugins` tidak
//   pernah didefinisikan) -> `Object.values(global.plugins || {})`.
// - Identitas sumber diganti identitas target: nama bot dari package.json
//   (wabot-aq v2.7.0), developer Azaelve, repo https://github.com/Azaelve/wabot-aq,
//   owner dari global.owner (6287761341189). Nama/lokasi sumber dibuang.
// - Daftar fitur game sumber (RPG & Dungeon, Fishing & Hunting, Mining &
//   Crafting, Pet System, dsb.) TIDAK disalin mentah — diganti kategori yang
//   benar-benar ada di target (lihat direktori plugins/): downloader, game,
//   RPG, AI, stiker, tools, XP, grup.
// - Uptime dari global.timestamp.start (ada di target, main.js).
// - Tanpa API, tanpa API key.
let fs = require('fs')
let path = require('path')

let handler = async (m, { conn }) => {
  let pkg = {}
  try { pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8')) } catch {}
  let botName = pkg.name || 'wabot-aq'
  let version = pkg.version || '-'
  let uptimeMs = Date.now() - new Date(global.timestamp?.start || Date.now()).getTime()
  let uptimeStr = msToUptime(uptimeMs)
  let totalPlugin = Object.keys(global.plugins || {}).length
  let totalUser = Object.keys(global.db.data.users || {}).length
  let totalGrup = Object.keys(global.db.data.chats || {}).length
  let totalCmd = 0
  for (let plugin of Object.values(global.plugins || {})) {
    if (!plugin || plugin.disabled || !plugin.help) continue
    let helps = Array.isArray(plugin.help) ? plugin.help : [plugin.help]
    totalCmd += helps.length
  }
  let ownerNum = (global.owner && global.owner[0] || '6287761341189').replace(/[^0-9]/g, '')
  let teks = `
╭─「 🤖 *INFO BOT* 」
│
│  📛 *Nama:* ${botName} v${version}
│  👨‍💻 *Developer:* Azaelve
│  📍 *Lokasi:* Indonesia
│  🔧 *Prefix:* .
│
├─「 📊 *Statistik* 」
│
│  🧩 *Plugin:* ${totalPlugin} fitur
│  🔧 *Total Fitur:* ${totalCmd} command
│  👥 *Pengguna:* ${totalUser} user
│  🏘️ *Grup:* ${totalGrup} grup
│  ⏱️ *Uptime:* ${uptimeStr}
│
├─「 🎮 *Tentang Bot* 」
│
│  ${botName} adalah bot WhatsApp
│  multifungsi: downloader, game,
│  RPG, AI, stiker, tools, XP,
│  dan manajemen grup.
│
├─「 📂 *Source Code* 」
│
│  🔗 https://github.com/Azaelve/wabot-aq
│
├─「 📞 *Kontak* 」
│
│  👤 *Owner:* @${ownerNum}
│
╰─────────────────
`.trim()
  await conn.sendMessage(m.chat, {
    text: teks,
    contextInfo: { mentionedJid: [ownerNum + '@s.whatsapp.net'] }
  }, { quoted: m })
}

handler.help = ['infobot', 'botinfo', 'about']
handler.tags = ['info']
handler.command = /^(infobot|botinfo|about|nfb|boti)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botAdmin = false
handler.fail = null
handler.exp = 3
handler.limit = false

module.exports = handler

function msToUptime(ms) {
  let d = Math.floor(ms / (24 * 60 * 60 * 1000))
  let h = Math.floor((ms % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000))
  let m = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000))
  return `${d} hari ${h} jam ${m} menit`
}
