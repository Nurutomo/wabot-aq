// Adapted for wabot-aq — Stage 15 Batch C (2026-11-29). Source: RTXZY-MD (MIT).
const { performance } = require('perf_hooks');
const os = require('node:os');
const { execFile } = require('node:child_process');
const { readFile } = require('node:fs/promises');

// node-os-utils 3.1.0 tidak lagi menyediakan API lama (osu.cpu/mem/drive/
// netstat/os) — diganti modul bawaan Node (os + df + /proc/net/dev).
function cpuSample () {
  let idle = 0, total = 0
  for (const c of os.cpus()) {
    for (const k in c.times) total += c.times[k]
    idle += c.times.idle
  }
  return { idle, total }
}
async function cpuUsage () {
  const a = cpuSample()
  await new Promise(r => setTimeout(r, 100))
  const b = cpuSample()
  const idle = b.idle - a.idle, total = b.total - a.total
  if (!total) return 0
  return Math.round(100 * (1 - idle / total))
}
function driveInfo () {
  return new Promise((resolve) => {
    execFile('df', ['-k', '/'], (err, stdout) => {
      if (err) return resolve(null)
      const lines = String(stdout).trim().split('\n')
      const row = lines.slice(1).find(l => /\s\/$/.test(l)) || lines[1]
      if (!row) return resolve(null)
      const parts = row.trim().split(/\s+/)
      const totalKb = Number(parts[1]), usedKb = Number(parts[2])
      if (!totalKb) return resolve(null)
      resolve({ totalGb: (totalKb / 1024 / 1024).toFixed(1), usedGb: (usedKb / 1024 / 1024).toFixed(1), usedPercentage: parts[4] || '' })
    })
  })
}
async function netInOut () {
  try {
    const txt = await readFile('/proc/net/dev', 'utf8')
    let rx = 0, tx = 0
    for (const line of txt.split('\n')) {
      const m = line.match(/^\s*([^:]+):\s*(.+)$/)
      if (!m || m[1].trim() === 'lo') continue
      const f = m[2].trim().split(/\s+/)
      rx += Number(f[0]) || 0
      tx += Number(f[8]) || 0
    }
    return { inputMb: (rx / 1024 / 1024).toFixed(1), outputMb: (tx / 1024 / 1024).toFixed(1) }
  } catch { return null }
}
let handler = async(m, { conn, command, usedPrefix, DevMode }) => {
    try {
        let NotDetect = 'Not Detect'
        let old = performance.now()
        let cpuCore = os.cpus().length
        let OS = os.platform()
        let cpuModel = (os.cpus()[0] || {}).model || NotDetect
        let cpuPer
        let p1 = cpuUsage().then(v => { cpuPer = v }).catch(() => {
            cpuPer = NotDetect
        })
        let driveTotal, driveUsed, drivePer
        let p2 = driveInfo().then(info => {
            if (!info) throw new Error('no drive')
            driveTotal = (info.totalGb + ' GB'),
                driveUsed = info.usedGb,
                drivePer = info.usedPercentage
        }).catch(() => {
            driveTotal = NotDetect,
                driveUsed = NotDetect,
                drivePer = NotDetect
        })
        let ramTotal, ramUsed
        let p3 = (async () => {
            ramTotal = Math.round(os.totalmem() / 1024 / 1024),
                ramUsed = Math.round((os.totalmem() - os.freemem()) / 1024 / 1024)
        })().catch(() => {
            ramTotal = NotDetect,
                ramUsed = NotDetect
        })
        let netsIn, netsOut
        let p4 = netInOut().then(info => {
            if (!info) throw new Error('no net')
            netsIn = (info.inputMb + ' MB'),
                netsOut = (info.outputMb + ' MB')
        }).catch(() => {
            netsIn = NotDetect,
                netsOut = NotDetect
        })
        await Promise.all([p1, p2, p3, p4])
        await conn.reply(m.chat, `_Testing ${command }..._`, m)
        let _ramTotal = (ramTotal + ' MB')
        let neww = performance.now()
        

var txt = `
*「 Status 」*
OS : *${OS}*
CPU Model : *${cpuModel}*
CPU Core : *${cpuCore} Core*
CPU : *${cpuPer}%*
Ram : *${ramUsed} / ${_ramTotal}(${/[0-9.+/]/g.test(ramUsed) &&  /[0-9.+/]/g.test(ramTotal) ? Math.round(100 * (ramUsed / ramTotal)) + '%' : NotDetect})*
Drive : *${driveUsed} / ${driveTotal} (${drivePer})*
Ping : *${Math.round(neww - old)} ms*
Internet IN : *${netsIn}*
Internet OUT : *${netsOut}*
`
conn.sendMessage(m.chat, { image: { url: 'https://telegra.ph/file/ec8cf04e3a2890d3dce9c.jpg' }, caption: txt, mentions: [m.sender] }, { quoted: m });
        console.log(OS)
    } catch (e) {
        console.log(e)
        conn.reply(m.chat, 'Error: ' + (e.message || e), m)
        if (DevMode) {
            for (let jid of global.owner.map(v => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').filter(v => v != conn.user.jid)) {
                conn.reply(jid, 'Status.js error\nNo: *' + m.sender.split `@` [0] + '*\nCommand: *' + m.text + '*\n\n*' + e + '*', m)
            }
        }
    }
}
handler.help = ['statbot', 'botstat', 'botstatus', 'botstatusbot']
handler.tags = ['info']
handler.command = /^(botstat|statbot|botstatus|botstatusbot)$|^btst$|^sttb$|^bus$|^bott$/i

module.exports = handler

function clockString(ms) {
    let h = Math.floor(ms / 3600000)
    let m = Math.floor(ms / 60000) % 60
    let s = Math.floor(ms / 1000) % 60
    console.log({ ms, h, m, s })
    return [h, m, s].map(v => v.toString().padStart(2, 0)).join(':')
}
