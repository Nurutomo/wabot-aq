let cp = require('child_process')
let handler = async (m, { conn, isROwner }) => {
  if (!isROwner) return
  if (global.conn.user.jid == conn.user.jid) {
    let stdout = cp.execSync('git remote set-url origin https://github.com/Azaelve/wabot-aq.git && git pull')
    if (isROwner) require('fs').readdirSync('plugins').map(v => global.reload('', v))
    m.reply(stdout.toString())
  }
}
handler.help = ['update']
handler.tags = ['host']
handler.command = /^update$/i
handler.rowner = true
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false

handler.admin = false
handler.botAdmin = false

handler.fail = null
handler.exp = 0

module.exports = handler
