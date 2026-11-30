// Adaptasi dari ShiraoriBOT-V3 (MIT) plugins/sourcecode.js — Stage 7 Batch C (2026-11-29).
// Perubahan:
// - Identitas sumber DIBUANG total: "ShiraoriBOT", dev "Iyam", repo
//   github.com/ilmanhdyt/shiraoribot-v3, owner wa.me/6281…xxxx (data
//   pribadi pemilik sumber) -> diganti identitas target: wabot-aq v2.7.0,
//   repo https://github.com/Azaelve/wabot-aq, owner wa.me/(global.owner[0]).
// - Logika lookup user sumber (resolveTargetUser + getDbUser + cek premium)
//   DIBUANG: output caption tidak memakai data user sama sekali — lookup itu
//   hanya validasi yang tidak relevan untuk info source code.
// - Command `sc` TIDAK dipakai: sudah bentrok dengan plugin soundcloud target
//   (/^(sc|soundcloud|scdl|scplay|soundclouddl)$/i, plugins/downloader/
//   soundcloud.js). Hanya `sourcecode` yang dipasang.
// - Tombol navigasi nativeFlowMessage sumber tidak dipertahankan (butuh
//   proto Baileys lama); diganti teks biasa.
// - Tanpa API, tanpa API key.
let fs = require('fs')
let path = require('path')

let handler = async (m, { conn }) => {
  let pkg = {}
  try { pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8')) } catch {}
  let botName = pkg.name || 'wabot-aq'
  let version = pkg.version || '-'
  let caption =
`╭─〔 SOURCE CODE 〕
│
│ 🤖 Bot      : ${botName} v${version}
│ 👨‍💻 Dev     : Azaelve
│
│ 📂 Repository
│ https://github.com/Azaelve/wabot-aq
│
│ 📂 Original (upstream)
│ https://github.com/Nurutomo/wabot-aq
│
│ 📌 Language  : JavaScript (CommonJS)
│ 📦 Library   : Baileys 7
│ 🗄️ Database  : JSON Local
│ ⚖️ Lisensi   : GPL-3.0
│
│ ⭐ Jangan lupa kasih bintang!
╰──────────────

👑 Owner : wa.me/${(global.owner && global.owner[0]) || ''}
📂 Repo  : https://github.com/Azaelve/wabot-aq
`
  return m.reply(caption.trim())
}

handler.help = ['sourcecode']
handler.tags = ['info']
handler.command = /^(sourcecode|sour)$/i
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
