// Diadaptasi dari xorizn-bot (ISC) src/plugins/info/dashboard.js — Stage 5 Batch A, 2026-11-29.
// Dashboard status server: CPU, RAM, heap, uptime, ping, jumlah plugin & user.
// Perubahan: kontrak xorizn ({name, command, run}, lib ui/richui/uiflow/
// interactive/db — tidak ada di target) diganti kontrak handler wabot-aq;
// statistik dihitung langsung dari modul `os` + `process` Node (tanpa kartu
// HTML/gambar dan tanpa tombol interaktif seperti sumber — versi teks saja).
// Kategori sumber adalah info (bukan owner), jadi TIDAK ada gate owner:
// siapa pun bisa melihat status server. File diletakkan di plugins/owner/
// mengikuti penempatan batch ini; gate ditentukan flag, bukan folder.
const os = require('os')

function bar(pct) {
  const filled = Math.max(0, Math.min(10, Math.round(pct / 10)))
  return '█'.repeat(filled) + '░'.repeat(10 - filled)
}

function fmtUptime(s) {
  s = Math.floor(s)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${d ? d + 'h ' : ''}${h ? h + 'j ' : ''}${m ? m + 'm ' : ''}${sec}d`
}

function fmtBytes(n) {
  if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB'
  if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB'
  return (n / 1024).toFixed(0) + ' KB'
}

let handler = async (m, { }) => {
  const cpus = os.cpus().length || 1
  const load = os.loadavg()[0] || 0
  const cpuPct = Math.min(100, (load / cpus) * 100)
  const totalMem = os.totalmem() || 1
  const freeMem = os.freemem()
  const ramPct = ((totalMem - freeMem) / totalMem) * 100
  const heap = process.memoryUsage()
  const heapPct = (heap.heapUsed / (heap.heapTotal || 1)) * 100
  const ts = Number(m.messageTimestamp || 0) * 1000
  const ping = ts ? Math.min(9999, Math.max(1, Date.now() - ts)) : 0
  const totalPlugins = global.plugins ? Object.keys(global.plugins).length : 0
  const totalUsers = global.db?.data?.users ? Object.keys(global.db.data.users).length : 0
  const totalChats = global.db?.data?.chats ? Object.keys(global.db.data.chats).length : 0
  const body = [
    '―――《 ❝ DASHBOARD ❞ 》―――',
    '',
    '[ 📊 *STATUS SERVER* ]',
    `➥ CPU : ${bar(cpuPct)} ${Math.round(cpuPct)}% (load ${load.toFixed(2)} / ${cpus} core)`,
    `➥ RAM : ${bar(ramPct)} ${Math.round(ramPct)}% (${fmtBytes(totalMem - freeMem)} / ${fmtBytes(totalMem)})`,
    `➥ Heap : ${bar(heapPct)} ${Math.round(heapPct)}% (${fmtBytes(heap.heapUsed)})`,
    `➥ Uptime : ${fmtUptime(process.uptime())}`,
    ping ? `➥ Ping : ${ping} ms` : null,
    `➥ Sistem : ${os.platform()} ${os.arch()} • Node ${process.version}`,
    '',
    `➥ Fitur : ${totalPlugins} plugin`,
    `➥ User : ${totalUsers} • Grup/chat : ${totalChats}`,
  ].filter((l) => l !== null && l !== undefined).join('\n')
  await m.reply(body)
}
handler.help = ['dashboard']
handler.tags = ['info']
handler.command = /^(dashboard|sysinfo|serverinfo|das|sysi|ser)$/i

module.exports = handler
