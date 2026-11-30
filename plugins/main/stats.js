// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/main/stats.js -> plugins/main/stats.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 16 Batch F 2026-11-29] REWRITE dari richbot
// plugins/main/stats.js (ISC, atribusi dipertahankan).
// Alasan rewrite (bukan salin verbatim):
// - Sumber memakai sock.sendTableV2 (metode xorizn-baileys, tidak ada di
//   LegacyClient maupun socket Baileys 7) + ctx richbot (db, uptime, config)
//   yang tidak disediakan dispatcher target + impor error lib richbot.
// - Ditulis ulang sebagai teks biasa dari data target: global.db (lowdb),
//   global.prems (array nomor premium di config.js), os/process.
// - Alias 'stat' DIPANGKAS (dipakai plugins/tools/statistik.js lokal).
//   Tersisa: stats, botstats, status.
const os = require('os')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: 'stats',
  alias: ['botstats', 'status', 'bots'],
  category: 'main',
  description: 'Menampilkan statistik bot',
  usage: '.stats',
  example: '.stats',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 0,
  isEnabled: true
}

function formatBytes (bytes) {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

function formatUptime (ms) {
  const seconds = Math.floor(ms / 1000)
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  const parts = []
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`)

  return parts.join(' ')
}

async function handler (m) {
  try {
    const users = (global.db && global.db.data && global.db.data.users) || {}
    const chats = (global.db && global.db.data && global.db.data.chats) || {}
    const memUsed = process.memoryUsage()
    const cpuUsage = os.loadavg()[0].toFixed(2)
    const totalMem = os.totalmem()
    const freeMem = os.freemem()
    const usedMem = totalMem - freeMem

    const totalUsers = Object.keys(users).length
    const totalGroups = Object.keys(chats).filter(id => String(id).endsWith('@g.us')).length
    const prems = global.prems
    const premiumCount = Array.isArray(prems) ? prems.length : (prems && prems.size) || 0

    const text =
      '📊 *Bot Statistics*\n\n' +
      `Bot: wabot-aq\n` +
      `Uptime: ${formatUptime(process.uptime() * 1000)}\n` +
      `Users: ${totalUsers} | Premium: ${premiumCount} | Groups: ${totalGroups}\n\n` +
      `Platform: ${os.platform()} ${os.arch()}\n` +
      `Node: ${process.version}\n` +
      `CPU Load: ${cpuUsage}%\n` +
      `RAM: ${formatBytes(usedMem)} / ${formatBytes(totalMem)}\n` +
      `Heap: ${formatBytes(memUsed.heapUsed)} / ${formatBytes(memUsed.heapTotal)}\n` +
      `Updated: ${new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' })}`

    await m.reply(text)
  } catch (error) {
    console.error('[Stats] Error:', error.message)
    m.reply(`❌ Gagal mengambil statistik: ${error.message || error}`)
  }
}
module.exports = wrapRichbot(pluginConfig, handler)