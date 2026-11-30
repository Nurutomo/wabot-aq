// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/main/system.js -> plugins/main/system.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 16 Batch F 2026-11-29] adapter ESM dari richbot
// plugins/main/system.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Hapus impor config + child_process exec: `df -h /` diganti fs.statfsSync
//   (tanpa shell, tanpa user input). Cabang win32 dibuang (VPS Linux).
// - m.command tidak ada di m target -> command dari ctx dispatcher.
// - Alias 'latency' DIPANGKAS (dipakai ping.js batch ini) dan 'ping'
//   DIPANGKAS (dipakai plugins/tools/speed.js lokal).
//   Tersisa: system, ram, cpu, disk.
// - Bug sumber (formatSize(os.uptime()) yang salah format) dibuang.
const os = require('os')
const fs = require('fs')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: 'system',
  alias: ['ram', 'cpu', 'disk'],
  category: 'main',
  description: 'Menampilkan informasi sistem (RAM, CPU, Disk)',
  usage: '.ram | .cpu | .disk',
  isGroup: false,
  isBotAdmin: false,
  isAdmin: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true
}

function formatSize (bytes) {
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  if (bytes === 0) return '0 Byte'
  const i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)))
  return Math.round(bytes / Math.pow(1024, i), 2) + ' ' + sizes[i]
}

function getDiskUsage () {
  try {
    const st = fs.statfsSync('/')
    const total = st.blocks * st.bsize
    const free = st.bfree * st.bsize
    const used = total - free
    const pct = total ? ((used / total) * 100).toFixed(1) : '0'
    return `💿 *Disk Usage*\nTotal: ${formatSize(total)}\nUsed: ${formatSize(used)}\nFree: ${formatSize(free)}\nUse%: ${pct}%`
  } catch (e) {
    return '❌ Gagal mengambil info disk'
  }
}

function formatUptime (seconds) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  return `${hours}h ${minutes}m ${secs}s`
}

async function handler (m, { command }) {
  const cmd = String(command || '').toLowerCase()

  try {
    if (cmd === 'ram') {
      const totalMem = os.totalmem()
      const freeMem = os.freemem()
      const usedMem = totalMem - freeMem

      return m.reply(
        '💻 *RAM USAGE*\n\n' +
        `Total: ${formatSize(totalMem)}\n` +
        `Used: ${formatSize(usedMem)}\n` +
        `Free: ${formatSize(freeMem)}\n` +
        `Platform: ${os.platform()} (${os.arch()})`
      )
    }

    if (cmd === 'cpu') {
      const cpus = os.cpus()
      const model = cpus[0]?.model || 'Unknown'
      const speed = cpus[0]?.speed || 0
      const cores = cpus.length

      return m.reply(
        '🖥️ *CPU INFO*\n\n' +
        `Model: ${model}\n` +
        `Speed: ${speed} MHz\n` +
        `Cores: ${cores} Core(s)\n` +
        `Server Uptime: ${formatUptime(os.uptime())}`
      )
    }

    if (cmd === 'disk') {
      return m.reply(getDiskUsage())
    }

    if (cmd === 'system') {
      const totalMem = os.totalmem()
      const freeMem = os.freemem()
      return m.reply(
        '🖥️ *SYSTEM*\n\n' +
        `Platform: ${os.platform()} (${os.arch()})\n` +
        `Node: ${process.version}\n` +
        `RAM: ${formatSize(totalMem - freeMem)} / ${formatSize(totalMem)}\n` +
        `Uptime: ${formatUptime(os.uptime())}\n` +
        getDiskUsage()
      )
    }
  } catch (e) {
    console.error('System Plugin Error:', e)
    m.reply('❌ Terjadi kesalahan mengambil data sistem.')
  }
}
module.exports = wrapRichbot(pluginConfig, handler)