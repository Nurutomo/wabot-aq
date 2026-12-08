// [Stage 10 Batch E] Diadaptasi dari RTXZY-MD (MIT). Patch lokal: lihat implementation-stage10-batchE.md
const moneymins = 1
let handler = async (m, { conn, command, args }) => {
  { const __u = global.db.data.users[m.sender]; if (typeof __u.bank !== 'number') __u.bank = 0 }

  let count = command.replace(/^pull/i, '')
  count = count ? /all/i.test(count) ? Math.floor(global.db.data.users[m.sender].bank / moneymins) : parseInt(count) : args[0] ? parseInt(args[0]) : 1
  count = Math.max(1, count)
  if (global.db.data.users[m.sender].bank >= moneymins * count) {
    global.db.data.users[m.sender].bank -= moneymins * count
    global.db.data.users[m.sender].money += count
    conn.reply(m.chat, `🚩 -${moneymins * count} ATM\n+ ${count} Money`, m)
  } else conn.reply(m.chat, `🚩 ATM you are left ${count} !!`, m)
}
handler.help = ['pull *<amount>*', 'pullall']
handler.tags = ['rpg']
// [Audit bentrok 2026-12-04] dijangkarkan: 'pull' tanpa jangkar menelan .gachapull.
handler.command = /^pull([0-9]+)$|^pull$|^pullall$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.limit = true
handler.admin = false
handler.botAdmin = false
handler.rpg = true

handler.fail = null
handler.exp = 0

module.exports = handler