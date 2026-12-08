// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/healthcheck.js — Stage 5 Batch A, 2026-11-29.
// Cek kesehatan bot + laporan otomatis berkala ke owner.
// Perubahan: kontrak xorizn ({config, handler}, lib healthCheck — tidak ada di
// target) diganti kontrak handler wabot-aq; statistik dikumpulkan langsung dari
// `os`/`process`/global.db (uptime, heap, RAM, load, jumlah user/chat/plugin,
// status koneksi). Auto-report memakai setInterval in-memory (hilang saat bot
// restart) dan dikirim ke nomor owner pertama di global.owner.
// Subcommand: (kosong)/now, auto <interval>, stop, status.
// Alias: health, hc, cekhealth, autohc, stophc, hcstatus.
// Owner-only (rowner).
const os = require('os')

const rawSock = (conn) => (conn && conn.sock) || conn

let auto = { timer: null, intervalMs: 0, intervalStr: '', reportCount: 0, startedAt: 0, sock: null }

function parseInterval(str) {
  const m = String(str || '').trim().toLowerCase().match(/^(\d+)\s*([smhd])$/)
  if (!m) return null
  const n = parseInt(m[1], 10)
  const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[m[2]]
  return n * mult
}

function fmtUptime(s) {
  s = Math.floor(s)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const mm = Math.floor((s % 3600) / 60)
  return `${d ? d + 'h ' : ''}${h ? h + 'j ' : ''}${mm}m`
}

function collectStats() {
  const cpus = os.cpus().length || 1
  const load = os.loadavg()[0] || 0
  const totalMem = os.totalmem() || 1
  const heap = process.memoryUsage()
  return {
    uptime: fmtUptime(process.uptime()),
    cpuPct: Math.min(100, (load / cpus) * 100),
    ramPct: ((totalMem - os.freemem()) / totalMem) * 100,
    ramUsed: totalMem - os.freemem(),
    ramTotal: totalMem,
    heapUsed: heap.heapUsed,
    heapTotal: heap.heapTotal || 1,
    users: global.db?.data?.users ? Object.keys(global.db.data.users).length : 0,
    chats: global.db?.data?.chats ? Object.keys(global.db.data.chats).length : 0,
    plugins: global.plugins ? Object.keys(global.plugins).length : 0,
    connected: !!(global.conn && global.conn.user),
    node: process.version,
    platform: `${os.platform()} ${os.arch()}`,
  }
}

function formatReport(s, title) {
  const fmtMB = (n) => (n / 1048576).toFixed(1) + ' MB'
  return (
    `🩺 *${title}*\n\n` +
    `> 🟢 Status: ${s.connected ? 'Terhubung' : '⚠️ Tidak terhubung'}\n` +
    `> ⏱️ Uptime: ${s.uptime}\n` +
    `> 💻 CPU: ${s.cpuPct.toFixed(1)}% (load ${os.loadavg()[0].toFixed(2)})\n` +
    `> 🧠 RAM: ${s.ramPct.toFixed(1)}% (${fmtMB(s.ramUsed)} / ${fmtMB(s.ramTotal)})\n` +
    `> 📦 Heap: ${fmtMB(s.heapUsed)} / ${fmtMB(s.heapTotal)}\n` +
    `> 👤 User: ${s.users} • 💬 Chat: ${s.chats} • 🔌 Plugin: ${s.plugins}\n` +
    `> ⚙️ ${s.platform} • Node ${s.node}`
  )
}

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const _ALIASMAP = { 'cekh': 'cekhealth', 'hcs': 'hcstatus', 'he': 'healthcheck' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = rawSock(conn)
  const cmd = (command || '').toLowerCase()
  let sub = (args[0] || '').toLowerCase()
  if (cmd === 'autohc') sub = 'auto'
  if (cmd === 'stophc') sub = 'stop'
  if (cmd === 'hcstatus') sub = 'status'
  if (!sub) sub = 'now'

  if (sub === 'now' || sub === 'cek' || sub === 'check') {
    return m.reply(formatReport(collectStats(), 'HEALTH CHECK'))
  }
  if (sub === 'auto') {
    const intervalStr = args[1] || ''
    const ms = parseInterval(intervalStr)
    if (!ms) {
      return m.reply(
        `❌ Interval tidak valid.\n\n> \`${usedPrefix}healthcheck auto <interval>\`\n\n` +
        `> \`${usedPrefix}healthcheck auto 30m\` — tiap 30 menit\n` +
        `> \`${usedPrefix}healthcheck auto 1h\` — tiap 1 jam\n` +
        `> \`${usedPrefix}healthcheck auto 6h\` — tiap 6 jam\n` +
        `> \`${usedPrefix}healthcheck auto 1d\` — tiap 1 hari`
      )
    }
    if (ms < 5 * 60000) return m.reply('❌ Interval minimal 5 menit.')
    if (ms > 24 * 3600000) return m.reply('❌ Interval maksimal 1 hari.')
    if (auto.timer) clearInterval(auto.timer)
    auto = { timer: null, intervalMs: ms, intervalStr, reportCount: 0, startedAt: Date.now(), sock }
    auto.timer = setInterval(async () => {
      try {
        auto.reportCount++
        const owner = (global.owner && global.owner[0]) || ''
        const jid = owner ? String(owner).replace(/[^0-9]/g, '') + '@s.whatsapp.net' : m.chat
        await auto.sock.sendMessage(jid, { text: formatReport(collectStats(), `AUTO HEALTH CHECK (${auto.intervalStr})`) })
      } catch (e) {
        console.error('[healthcheck] Gagal kirim auto report:', e.message)
      }
    }, ms)
    return m.reply(`✅ *AUTO HEALTH CHECK AKTIF*\n\n> ⏱️ Interval: *${intervalStr}*\n> Report pertama akan dikirim dalam *${intervalStr}* ke owner.\n> Matikan dengan \`${usedPrefix}healthcheck stop\``)
  }
  if (sub === 'stop') {
    if (!auto.timer) return m.reply('❌ *Auto health check belum aktif.*\n\n> Aktifkan dulu dengan `.healthcheck auto <interval>`')
    clearInterval(auto.timer)
    const count = auto.reportCount
    auto = { timer: null, intervalMs: 0, intervalStr: '', reportCount: 0, startedAt: 0, sock: null }
    return m.reply(`✅ *AUTO HEALTH CHECK DIMATIKAN*\n\n> Total report terkirim: *${count}x*`)
  }
  if (sub === 'status' || sub === 'info') {
    const on = !!auto.timer
    let txt = `🩺 *STATUS HEALTH CHECK*\n\n> 🔘 Auto report: ${on ? '✅ *ON*' : '❌ *OFF*'}\n`
    if (on) {
      txt += `> ⏱️ Interval: *${auto.intervalStr}*\n> 📨 Terkirim: *${auto.reportCount}x*\n` +
        `> ▶️ Sejak: ${new Date(auto.startedAt).toLocaleString('id-ID')}\n`
    }
    txt += `\n${formatReport(collectStats(), 'KONDISI SAAT INI')}`
    return m.reply(txt)
  }
  return m.reply(`❌ Subcommand tidak dikenal: ${sub}\n\nPakai: \`${usedPrefix}healthcheck\`, \`${usedPrefix}healthcheck auto <interval>\`, \`${usedPrefix}healthcheck stop\`, \`${usedPrefix}healthcheck status\``)
}
handler.help = ['healthcheck [auto <interval>|stop|status]']
handler.tags = ['owner']
handler.command = /^(autohc|cekhealth|hc|hcstatus|health|healthcheck|stophc|cekh|hcs|he)$/i
handler.rowner = true

module.exports = handler
