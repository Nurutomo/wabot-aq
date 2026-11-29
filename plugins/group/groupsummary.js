// Diadaptasi untuk wabot-aq dari xorizn-bot (src/engine/aurora/plugins/group/groupsummary.js
// + src/engine/aurora/src/lib/groupActivity.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: pelacak sumber (file JSON database/other/groupActivity.json) diganti
// pelacak in-memory di file ini (handler.all); data hilang saat bot restart.
// Command dihitung dari pesan yang cocok dengan global.prefix (prefix per grup
// tidak dipakai untuk deteksi ini). Entri dibuang setelah 7 hari (batas rekap
// maksimum 168 jam).
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const MAX_EVENTS = 10000
let cache = {} // chatJid -> { users: { jid: { messages: [ts], commands: [{ t, cmd }] } } }

function prune(data, now) {
  if (!data) return
  for (const jid of Object.keys(data.users || {})) {
    let u = data.users[jid]
    if (u.messages) u.messages = u.messages.filter(t => now - t < MAX_AGE_MS)
    if (u.commands) u.commands = u.commands.filter(c => now - c.t < MAX_AGE_MS)
    if ((!u.messages || !u.messages.length) && (!u.commands || !u.commands.length)) delete data.users[jid]
  }
}

function getSummary(chatJid, hours) {
  let data = cache[chatJid]
  let now = Date.now()
  if (!data) return { totalMessages: 0, totalCommands: 0, activeUsers: [], topCommands: [] }
  prune(data, now)
  let cutoff = now - hours * 3600e3
  let activeUsers = []
  let cmdCount = {}
  let totalMessages = 0, totalCommands = 0
  for (const [jid, u] of Object.entries(data.users || {})) {
    let messages = (u.messages || []).filter(t => t >= cutoff).length
    let commands = (u.commands || []).filter(c => c.t >= cutoff)
    totalMessages += messages
    totalCommands += commands.length
    for (let c of commands) cmdCount[c.cmd] = (cmdCount[c.cmd] || 0) + 1
    if (messages || commands.length) activeUsers.push({ jid, messages, commands: commands.length })
  }
  activeUsers.sort((a, b) => (b.messages + b.commands) - (a.messages + a.commands))
  let topCommands = Object.entries(cmdCount).sort((a, b) => b[1] - a[1]).map(([cmd, count]) => ({ cmd, count }))
  return { totalMessages, totalCommands, activeUsers, topCommands }
}

let handler = async (m, { args }) => {
  let hours = parseInt(args[0]) || 24
  if (hours < 1) hours = 1
  if (hours > 168) hours = 168
  let summary = getSummary(m.chat, hours)
  if (summary.totalMessages === 0 && summary.totalCommands === 0) {
    return m.reply(`📊 *GROUP SUMMARY*\n\n> Belum ada aktivitas tercatat dalam ${hours} jam terakhir.\n> Coba lagi nanti setelah ada yang chat.`)
  }
  let periodLabel = hours === 24 ? '24 jam' : `${hours} jam`
  let txt = `📊 *GROUP SUMMARY* (${periodLabel} terakhir)\n\n`
  txt += `╭┈┈⬡「 📈 *RINGKASAN* 」\n`
  txt += `┃ 💬 Total pesan: *${summary.totalMessages}*\n`
  txt += `┃ ⚡ Total command: *${summary.totalCommands}*\n`
  txt += `┃ 👥 User aktif: *${summary.activeUsers.length}*\n`
  txt += `╰┈┈┈┈┈┈┈⬡\n\n`
  let topUsers = summary.activeUsers.slice(0, 5)
  txt += `╭┈┈⬡「 🏆 *TOP USER AKTIF* 」\n`
  topUsers.forEach((u, i) => {
    let rank = i + 1
    let icon = rank === 1 ? '👑' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '🔹'
    let total = u.messages + u.commands
    txt += `┃ ${icon} @${u.jid.split('@')[0].split(':')[0]} — *${total}* aktivitas\n`
    txt += `┃    └─ 💬 ${u.messages} pesan, ⚡ ${u.commands} command\n`
  })
  txt += `╰┈┈┈┈┈┈┈⬡\n\n`
  if (summary.topCommands.length) {
    txt += `╭┈┈⬡「 🔥 *COMMAND TERPOPULER* 」\n`
    summary.topCommands.slice(0, 5).forEach((c, i) => {
      txt += `┃ ${i + 1}. \`${c.cmd}\` — ${c.count}x\n`
    })
    txt += `╰┈┈┈┈┈┈┈⬡\n\n`
  }
  txt += `> ✨ Terus aktif ya~`
  return m.reply(txt, m.chat, { contextInfo: { mentionedJid: topUsers.map(u => u.jid) } })
}
handler.all = async function (m) {
  if (!m.isGroup || m.fromMe || !m.sender || typeof m.text !== 'string') return
  let now = Date.now()
  let data = cache[m.chat] || (cache[m.chat] = { users: {} })
  let u = data.users[m.sender] || (data.users[m.sender] = { messages: [], commands: [] })
  u.messages.push(now)
  let prefix = global.prefix
  if (prefix && typeof prefix.test === 'function' && prefix.test(m.text)) {
    let cmd = m.text.replace(prefix, '').trim().split(/\s+/)[0]
    if (cmd) u.commands.push({ t: now, cmd: cmd.toLowerCase() })
  }
  let total = Object.values(data.users).reduce((a, x) => a + (x.messages.length + x.commands.length), 0)
  if (total > MAX_EVENTS) prune(data, now)
}
handler.help = ['groupsummary [jam]', 'gsummary [jam]', 'rekapgrup [jam]', 'aktivitasgrup [jam]']
handler.tags = ['group']
handler.command = /^(groupsummary|gsummary|rekapgrup|aktivitasgrup|gro|gsu|re|ak)$/i
handler.group = true

module.exports = handler
