// Diadaptasi dari xorizn-bot src/plugins/tools/waping.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: S.wrap (lib/engine/core sumber, tidak ada di target) dibuang; ditulis ulang ke kontrak handler wabot-aq.
// Logika ping TCP port 443 + DNS lookup + daftar server WhatsApp/Meta dipertahankan verbatim.
// React via sock.sendMessage diganti: tanpa react, langsung balas hasil (target memakai m.reply).
// Command dipertahankan: waping, pingwa, cekjaringan, waport.
const net = require('node:net')
const dns = require('node:dns/promises')
const { performance } = require('node:perf_hooks')

const pingHost = (host, port = 443, timeout = 4000) => {
  return new Promise((resolve) => {
    const start = performance.now()
    const socket = new net.Socket()
    socket.setTimeout(timeout)
    socket.connect(port, host, () => {
      const latency = performance.now() - start
      socket.destroy()
      resolve(parseFloat(latency.toFixed(1)))
    })
    socket.on('error', () => { socket.destroy(); resolve(null) })
    socket.on('timeout', () => { socket.destroy(); resolve(null) })
  })
}

const getStatusBadge = (ms) => {
  if (ms === null) return '❌ *TIMEOUT*'
  if (ms < 40) return `⚡ *${ms} ms* (Kilat)`
  if (ms < 100) return `🟢 *${ms} ms* (Stabil)`
  if (ms < 200) return `🟡 *${ms} ms* (Sedang)`
  return `🔴 *${ms} ms* (Lambat)`
}

let handler = async (m) => {
  const serverList = [
    {
      category: 'tools',
      servers: [
        { host: 'web.whatsapp.com', name: 'WhatsApp Web / Socket API' },
        { host: 'g.whatsapp.net', name: 'Group & Chat Protocol Router' },
        { host: 'api.whatsapp.com', name: 'WhatsApp Universal Web API' },
        { host: 'www.whatsapp.com', name: 'WhatsApp Main Portal' }
      ]
    },
    {
      category: '🖼️ MEDIA & CDN GATEWAY',
      servers: [
        { host: 'mmg.whatsapp.net', name: 'Media Gateway (Upload/Send)' },
        { host: 'pps.whatsapp.net', name: 'Profile Picture CDN Server' },
        { host: 'static.whatsapp.net', name: 'Sticker & Static Assets' },
        { host: 'v.whatsapp.net', name: 'VN & Audio Streaming CDN' }
      ]
    },
    {
      category: '⚙️ TELEMETRY & META CLOUD',
      servers: [
        { host: 'dit.whatsapp.net', name: 'Multi-Device Sync & Telemetry' },
        { host: 'crashlogs.whatsapp.net', name: 'Crash & Error Monitoring' },
        { host: 'graph.facebook.com', name: 'Meta Graph Backbone API' }
      ]
    }
  ]
  let dnsTime = '0.0'
  try {
    const dStart = performance.now()
    await dns.lookup('web.whatsapp.com')
    dnsTime = (performance.now() - dStart).toFixed(1)
  } catch { dnsTime = 'Error' }
  const allServers = serverList.flatMap((c) => c.servers)
  const pingResults = await Promise.all(allServers.map(async (s) => ({ ...s, latency: await pingHost(s.host, 443) })))
  const resultMap = new Map(pingResults.map((r) => [r.host, r.latency]))
  let totalLatency = 0
  let activeCount = 0
  let textArr = [
    `╭─── 🌐 *WHATSAPP NETWORK BENCHMARK* ───╮`,
    `│ 📡 *DNS Lookup :* \`${dnsTime} ms\``,
    `│ 🕒 *Waktu Uji  :* \`${new Date().toLocaleTimeString('id-ID')} WIB\``,
    `╰────────────────────────────────────────╯`,
    ''
  ]
  for (const group of serverList) {
    textArr.push(`┌───  *${group.category}*`)
    for (const s of group.servers) {
      const ms = resultMap.get(s.host)
      if (ms !== null) { totalLatency += ms; activeCount++ }
      textArr.push(`│ ▢ *${s.name}*`)
      textArr.push(`│   └─ \`${s.host}\` : ${getStatusBadge(ms)}`)
    }
    textArr.push(`└───────────────────────────────`, '')
  }
  const avgLatency = activeCount > 0 ? (totalLatency / activeCount).toFixed(1) : '0.0'
  textArr.push(
    `╭─── 📊 *STATUS KONEKSI SERVER* ───╮`,
    `│ • Server Aktif : *${activeCount}/${allServers.length} Server*`,
    `│ • Rata-rata    : *${avgLatency} ms*`,
    `│ • Kualitas     : ${parseFloat(avgLatency) < 60 ? '🚀 *Sangat Kilat*' : '🟢 *Stabil & Optimal*'}`,
    `╰──────────────────────────────────╯`,
    '',
    `_Network Diagnostics Completed_`
  )
  await m.reply(textArr.join('\n'))
}
handler.help = ['waping', 'pingwa', 'cekjaringan']
handler.tags = ['tools', 'info']
handler.command = /^(waping|pingwa|cekjaringan|waport|ckj)$/i
handler.limit = true

module.exports = handler
