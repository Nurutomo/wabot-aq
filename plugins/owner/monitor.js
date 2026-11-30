// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-monitor.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-monitor.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-monitor.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/securityaudit.js,
// servermonitor.js, checkschedule.js, smartdigest.js):
// .securityaudit (owner) — laporan audit keamanan bot: mode bot, anti-call,
//   anti-spam DM/GC, 20 proteksi grup (grup ini), auto-backup, owner & akses,
//   user banned/diblokir, skor keamanan 0-100 + verdict + rekomendasi.
//   Dibaca dari global.db wabot (settings, chats grup ini, users).
// .servermonitor status|alert on|off|threshold <cpu|ram|disk> <n>|test
//   (owner) — kesehatan VPS (CPU, RAM, disk, uptime, load, memori proses)
//   via node:os + fs.statfs (TANPA shell/exec); alert = setelan ambang.
// .cekschedule (owner) — status scheduler yang dikelola rewrite Fase 7
//   (autobmkg, loker, smartdigest, servermonitor) + autoSholat (bila ON,
//   jadwal sholat hari ini diambil live dari Aladhan, kota Jakarta).
// .smartdigest now|auto on|off|settime HH:MM|reset (owner) — digest
//   aktivitas bot (pesan, command, grup, user teraktif) dari data wabot
//   (users/chats/stats + uptime proses).
// Penyimpanan: memori proses + cermin global.db settings bila tersedia.
const os = require('node:os')
const fs = require('node:fs')
const MEM = globalThis.__raraOwnerB_mem || (globalThis.__raraOwnerB_mem = new Map())
function clone(v) { try { return v === undefined ? v : JSON.parse(JSON.stringify(v)) } catch { return v } }
function dbData() { try { return globalThis.db?.data || globalThis.global?.db?.data || null } catch { return null } }
function dbSettings() { try { const d = dbData(); return d && d.settings && typeof d.settings === 'object' ? d.settings : null } catch { return null } }
function loadSetting(key, fallback) {
  if (MEM.has(key)) return MEM.get(key)
  const s = dbSettings()
  if (s && s[key] !== undefined) { const v = clone(s[key]); MEM.set(key, v); return v }
  const v = typeof fallback === 'function' ? fallback() : clone(fallback)
  MEM.set(key, v); return v
}
function saveSetting(key, value) { MEM.set(key, value); try { const s = dbSettings(); if (s) s[key] = value } catch {} }
function argText(m, ctx = {}) {
  if (Array.isArray(ctx.args) && ctx.args.length) return ctx.args.map(String).join(' ').trim()
  if (Array.isArray(m.args) && m.args.length) return m.args.map(String).join(' ').trim()
  const t = String(ctx.text ?? '').trim()
  if (t) return t
  const raw = String(m.text || m.body || '').trim()
  const cmd = String(ctx.command || m.command || '')
  let s = raw.replace(/^[!#./\\]/, '')
  if (cmd && s.toLowerCase().startsWith(cmd.toLowerCase())) s = s.slice(cmd.length)
  return s.trim()
}
const argList = (m, ctx) => argText(m, ctx).split(/\s+/).filter(Boolean)
function ownerDenied(m, ctx = {}) {
  const vals = [m.isOwner, m.isROwner, ctx.isOwner, ctx.isROwner]
  return vals.some(v => v === false) && !vals.some(v => v === true)
}
function fmtUptime(sec) {
  const s = Math.floor(sec)
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  if (d) return `${d} hari ${h} jam`
  if (h) return `${h} jam ${m} menit`
  return `${m} menit`
}
function fmtBytes(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + ' GB'
  if (n >= 1e6) return (n / 1e6).toFixed(0) + ' MB'
  return Math.round(n / 1024) + ' KB'
}

// ── securityaudit ──
const PROTECTIONS = [
  { key: 'antilink', name: 'Anti-Link' }, { key: 'antilinkgc', name: 'Anti-Link GC' },
  { key: 'antilinkall', name: 'Anti-Link All' }, { key: 'antivirtex', name: 'Anti-Virtex' },
  { key: 'antibug', name: 'Anti-Bug' }, { key: 'antikasar', name: 'Anti-Kasar' },
  { key: 'antitoxic', name: 'Anti-Toxic' }, { key: 'antispam', name: 'Anti-Spam GC' },
  { key: 'antijudol', name: 'Anti-Judol' }, { key: 'anti18plus', name: 'Anti-18+' },
  { key: 'anticaps', name: 'Anti-Caps' }, { key: 'antisticker', name: 'Anti-Sticker Spam' },
  { key: 'antivn', name: 'Anti-VN Spam' }, { key: 'antifoto', name: 'Anti-Foto' },
  { key: 'antivideo', name: 'Anti-Video' }, { key: 'antimedia', name: 'Anti-Media' },
  { key: 'antidocument', name: 'Anti-Dokumen' }, { key: 'antinomorluar', name: 'Anti-Nomor Luar' },
  { key: 'antibot', name: 'Anti-Bot Lain' }, { key: 'anticulik', name: 'Anti-Culik' }
]
async function cmdSecurityaudit(m, ctx, prefix) {
  const d = dbData() || {}
  const s = dbSettings() || {}
  const groupId = m.chat || ''
  const group = (d.chats && d.chats[groupId]) || {}
  const lines = [
    'Audit keamanan bot',
    'Tanggal: ' + new Date().toLocaleString('id-ID'),
    '',
    'STATUS BOT:'
  ]
  const isSelf = s.selfMode ?? false
  lines.push('Bot Mode: ' + (isSelf ? '*SELF (Aman)*' : '*public* — semua orang bisa pakai'))
  if (!isSelf) lines.push('⚠ Mode PUBLIC — siapapun bisa kirim perintah ke bot')
  lines.push('')
  lines.push('PROTEKSI TELEPON:')
  const antiCall = s.anticall ?? s.antiCall ?? false
  lines.push('Anti-Call: ' + (antiCall ? '✅ Aktif' : '❌ Nonaktif'))
  lines.push('')
  lines.push('PROTEKSI SPAM:')
  const antispamDMSetting = s.antispamDM
  const antiSpamDM = antispamDMSetting?.enabled === true || antispamDMSetting === true
  lines.push('Anti-Spam DM: ' + (antiSpamDM ? '✅ Aktif' : '❌ Nonaktif'))
  const antiSpamGC = group.antispam === true
  lines.push('Anti-Spam GC (grup ini): ' + (antiSpamGC ? '✅ Aktif' : '❌ Nonaktif'))
  lines.push('')
  lines.push('PROTEKSI GRUP:')
  let activeCount = 0
  for (const p of PROTECTIONS) {
    const active = group[p.key] === true
    if (active) activeCount++
    lines.push(p.name + ': ' + (active ? '✅ Aktif' : '❌ Nonaktif'))
  }
  lines.push('')
  lines.push('Total proteksi grup aktif: ' + activeCount + '/' + PROTECTIONS.length)
  lines.push('')
  lines.push('SESSION & DATA:')
  const backupEnabled = s.autobackup === true || loadSetting('autobackupDriveEnabled', false) === true
  lines.push('Auto-Backup: ' + (backupEnabled ? '✅ Aktif' : '❌ Nonaktif'))
  lines.push('')
  lines.push('OWNER & AKSES:')
  let ownerCount = 0
  try { ownerCount = Array.isArray(globalThis.owner) ? globalThis.owner.length : 0 } catch {}
  lines.push('Total Owner: ' + ownerCount)
  lines.push('Self Mode: ' + (isSelf ? '✅ Aktif (aman)' : '❌ Nonaktif'))
  lines.push('Only Admin: ' + ((s.onlyAdmin ?? false) ? '✅ Aktif' : '❌ Nonaktif'))
  lines.push('Only PC: ' + ((s.onlyPc ?? false) ? '✅ Aktif' : '❌ Nonaktif'))
  const usersData = d.users || {}
  let bannedCount = 0, blockedCount = 0
  for (const jid of Object.keys(usersData)) {
    if (usersData[jid]?.banned) bannedCount++
    if (usersData[jid]?.isBlocked) blockedCount++
  }
  lines.push('User dibanned: ' + bannedCount)
  lines.push('Nomor diblokir: ' + blockedCount)
  let score = 0
  if (isSelf) score += 25
  if (antiCall) score += 10
  if (antiSpamDM) score += 10
  if (antiSpamGC) score += 10
  if (activeCount >= 5) score += 10
  if (backupEnabled) score += 10
  if (isSelf) score += 10
  if (bannedCount >= 0) score += 5
  if (blockedCount >= 0) score += 5
  if (score > 100) score = 100
  const bar = '▰'.repeat(Math.floor(score / 10)) + '▱'.repeat(10 - Math.floor(score / 10))
  const verdict = score >= 80 ? 'SANGAT AMAN' : score >= 60 ? 'AMAN' : score >= 40 ? 'CUKUP AMAN' : 'PERLU PERHATIAN'
  lines.push('')
  lines.push('SKOR KEAMANAN:')
  lines.push(bar + ' ' + score + '/100')
  lines.push('')
  lines.push('Verdict: *' + verdict + '*')
  const recommendations = []
  if (!isSelf) recommendations.push(`Aktifkan Self Mode (${prefix}self) untuk batasi akses`)
  if (!antiCall) recommendations.push(`Aktifkan Anti-Call (${prefix}anticall on)`)
  if (!antiSpamDM) recommendations.push(`Aktifkan Anti-Spam DM (${prefix}antispamdm on)`)
  if (!backupEnabled) recommendations.push(`Aktifkan Auto-Backup (${prefix}autobackup on)`)
  if (activeCount < 5) recommendations.push('Aktifkan lebih banyak proteksi grup')
  if (recommendations.length > 0) {
    lines.push('')
    lines.push('REKOMENDASI:')
    recommendations.forEach((r, i) => lines.push((i + 1) + '. ' + r))
  } else {
    lines.push('')
    lines.push('Semua proteksi sudah aktif. Mantap!')
  }
  return m.reply(lines.join('\n'))
}

// ── servermonitor ──
function serverCfg() {
  const c = loadSetting('servermonitorCfg', null)
  if (c && typeof c === 'object') {
    if (c.alertEnabled === undefined) c.alertEnabled = false
    if (c.cpuThreshold === undefined) c.cpuThreshold = 80
    if (c.ramThreshold === undefined) c.ramThreshold = 85
    if (c.diskThreshold === undefined) c.diskThreshold = 90
    return c
  }
  const fresh = { alertEnabled: false, cpuThreshold: 80, ramThreshold: 85, diskThreshold: 90, lastAlert: 0 }
  saveSetting('servermonitorCfg', fresh); return fresh
}
function cpuUsage() {
  const cpus = os.cpus()
  let idle = 0, total = 0
  for (const cpu of cpus) { for (const type in cpu.times) total += cpu.times[type]; idle += cpu.times.idle }
  if (!total) return 0
  return Math.round(((total - idle) / total) * 100)
}
function diskUsage() {
  try {
    const st = fs.statfsSync('/')
    const total = st.blocks * st.bsize, free = st.bfree * st.bsize
    return { pct: total ? Math.round(((total - free) / total) * 100) : 0, total, free }
  } catch { return { pct: 0, total: 0, free: 0 } }
}
function healthSnapshot() {
  const totalMem = os.totalmem(), freeMem = os.freemem()
  const ram = Math.round(((totalMem - freeMem) / totalMem) * 100)
  const disk = diskUsage()
  return { cpu: cpuUsage(), ram, diskPct: disk.pct, totalMem, freeMem, diskTotal: disk.total, diskFree: disk.free, uptime: os.uptime(), load: os.loadavg().map(l => +l.toFixed(2)), cores: os.cpus().length, procMem: process.memoryUsage().rss }
}
async function cmdServermonitor(m, ctx, prefix) {
  const args = argList(m, ctx)
  const action = (args[0] || 'status').toLowerCase()
  const cfg = serverCfg()
  const save = () => saveSetting('servermonitorCfg', cfg)
  if (action === 'status') {
    const h = healthSnapshot()
    let text = `🖥️ *Server Monitor*\n\nCPU: ${h.cpu}% (${h.cores} cores)\nRAM: ${h.ram}% (${fmtBytes(h.totalMem - h.freeMem)} / ${fmtBytes(h.totalMem)})\nDisk: ${h.diskPct}% (sisa ${fmtBytes(h.diskFree)} / ${fmtBytes(h.diskTotal)})\nUptime: ${fmtUptime(h.uptime)}\nLoad: ${h.load.join(', ')}\nMemori proses bot: ${fmtBytes(h.procMem)}\n\nAlert: ${cfg.alertEnabled ? 'ON' : 'OFF'}\nAmbang: CPU ${cfg.cpuThreshold}% • RAM ${cfg.ramThreshold}% • Disk ${cfg.diskThreshold}%\n\n${prefix}servermonitor alert on/off — nyalakan/matikan alert\n${prefix}servermonitor threshold <cpu|ram|disk> <angka>\n${prefix}servermonitor test — cek ambang sekarang`
    return m.reply(text)
  }
  if (action === 'alert') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on') { cfg.alertEnabled = true; save(); return m.reply(`✅ Alert servermonitor diaktifkan.\n\nAmbang: CPU ${cfg.cpuThreshold}% • RAM ${cfg.ramThreshold}% • Disk ${cfg.diskThreshold}%`) }
    if (sub === 'off') { cfg.alertEnabled = false; save(); return m.reply(`❌ Alert servermonitor dimatikan.`) }
    return m.reply(`Format: ${prefix}servermonitor alert on/off\n\nStatus saat ini: ${cfg.alertEnabled ? 'ON' : 'OFF'}`)
  }
  if (action === 'threshold') {
    const which = (args[1] || '').toLowerCase()
    const val = parseInt(args[2], 10)
    const map = { cpu: 'cpuThreshold', ram: 'ramThreshold', disk: 'diskThreshold' }
    if (!map[which] || isNaN(val) || val < 1 || val > 100) return m.reply(`Format: ${prefix}servermonitor threshold <cpu|ram|disk> <1-100>\n\nSaat ini: CPU ${cfg.cpuThreshold}% • RAM ${cfg.ramThreshold}% • Disk ${cfg.diskThreshold}%`)
    cfg[map[which]] = val; save()
    return m.reply(`✅ Ambang ${which.toUpperCase()} diset: ${val}%`)
  }
  if (action === 'test') {
    const h = healthSnapshot()
    const over = []
    if (h.cpu >= cfg.cpuThreshold) over.push(`CPU ${h.cpu}% ≥ ${cfg.cpuThreshold}%`)
    if (h.ram >= cfg.ramThreshold) over.push(`RAM ${h.ram}% ≥ ${cfg.ramThreshold}%`)
    if (h.diskPct >= cfg.diskThreshold) over.push(`Disk ${h.diskPct}% ≥ ${cfg.diskThreshold}%`)
    return m.reply(`🧪 *Test Server Monitor*\n\nCPU: ${h.cpu}% (ambang ${cfg.cpuThreshold}%)\nRAM: ${h.ram}% (ambang ${cfg.ramThreshold}%)\nDisk: ${h.diskPct}% (ambang ${cfg.diskThreshold}%)\n\n${over.length ? '⚠️ MELEBIHI AMBANG:\n' + over.join('\n') : '✅ Semua metrik di bawah ambang.'}`)
  }
  return m.reply(`Gunakan: ${prefix}servermonitor status | alert on/off | threshold <cpu|ram|disk> <angka> | test`)
}

// ── cekschedule ──
async function fetchPrayerTimes() {
  try {
    const res = await fetch('https://api.aladhan.com/v1/timingsByCity?city=Jakarta&country=Indonesia&method=20', { signal: AbortSignal.timeout(15000) })
    if (!res.ok) return null
    const j = await res.json()
    return j?.data?.timings || null
  } catch { return null }
}
async function cmdCekschedule(m, ctx, prefix) {
  const s = dbSettings() || {}
  const lines = ['']
  const schedulers = []
  const bmkg = loadSetting('autobmkgCfg', null)
  schedulers.push({ name: 'Auto BMKG', key: 'autobmkg', running: bmkg?.enabled === true, description: 'Broadcast gempa BMKG otomatis ke target' })
  const loker = loadSetting('lokerCfg', null)
  schedulers.push({ name: 'Loker Otomatis', key: 'loker', running: loker?.enabled === true, description: 'Broadcast lowongan kerja otomatis (Remotive/Arbeitnow/TheMuse/Jobicy)' })
  const digest = loadSetting('smartdigestCfg', null)
  schedulers.push({ name: 'Smart Digest', key: 'smartdigest', running: digest?.autoEnabled === true, description: `Digest aktivitas harian (jam ${digest?.sendTime || '08:00'})` })
  const smon = loadSetting('servermonitorCfg', null)
  schedulers.push({ name: 'Server Monitor Alert', key: 'servermonitor', running: smon?.alertEnabled === true, description: `Alert CPU ${smon?.cpuThreshold ?? 80}% / RAM ${smon?.ramThreshold ?? 85}% / Disk ${smon?.diskThreshold ?? 90}%` })
  const wsw = loadSetting('weatherRealtime', null)
  schedulers.push({ name: 'Weather Watch', key: 'wsw', running: wsw?.notification === true, description: `Notifikasi cuaca (${wsw?.notificationMode || 'otomatis'}) — lokasi ${wsw?.location?.name || 'Jakarta'}` })
  let active = 0
  for (const sch of schedulers) {
    if (sch.running) active++
    lines.push(`${sch.running ? '✅' : '❌'} *${sch.name}*`)
    lines.push(`• Key: \`${sch.key}\``)
    lines.push(`• ${sch.description}`)
    lines.push('')
  }
  const sholatEnabled = s.autoSholat === true || loadSetting('autoSholat', false) === true
  lines.push(`${sholatEnabled ? '✅' : '❌'} *Sholat Scheduler*`)
  lines.push(`• Key: \`sholat\``)
  lines.push(`• Notifikasi waktu sholat (real-time)`)
  if (sholatEnabled) {
    lines.push(`• Lokasi: KOTA JAKARTA`)
    const times = await fetchPrayerTimes()
    if (times) {
      const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      const order = [['Subuh', times.Fajr], ['Dzuhur', times.Dhuhr], ['Ashar', times.Asr], ['Maghrib', times.Maghrib], ['Isya', times.Isha]]
      let next = null
      for (const [name, time] of order) { if (time && time > currentTime) { next = [name, time]; break } }
      if (!next) next = ['Subuh', times.Fajr]
      lines.push(`• Next: ${next[0]} (${next[1]} WIB)`)
    } else lines.push(`• _Gagal memuat jadwal_`)
  }
  lines.push(`---`)
  lines.push(`✅ Aktif: ${active + (sholatEnabled ? 1 : 0)}`)
  lines.push(`❌ Nonaktif: ${(schedulers.length - active) + (!sholatEnabled ? 1 : 0)}`)
  lines.push(``)
  lines.push(`CATATAN: scheduler di atas dikelola pengaturannya di sini; pengiriman terjadwalnya berjalan bila modul scheduler terkait aktif di bot.`)
  return m.reply(lines.join('\n'))
}

// ── smartdigest ──
function digestCfg() {
  const c = loadSetting('smartdigestCfg', null)
  if (c && typeof c === 'object') {
    if (c.autoEnabled === undefined) c.autoEnabled = false
    if (!c.sendTime) c.sendTime = '08:00'
    return c
  }
  const fresh = { autoEnabled: false, sendTime: '08:00' }
  saveSetting('smartdigestCfg', fresh); return fresh
}
function timeAgo(ms) {
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000)
  if (d) return d + 'd ' + h + 'h'
  if (h) return h + 'h ' + m + 'm'
  return m + 'm'
}
function buildDigest() {
  const d = dbData() || {}
  const users = d.users || {}
  const chats = d.chats || {}
  const stats = d.stats || {}
  const startedAt = Date.now() - Math.floor(process.uptime() * 1000)
  const elapsed = Date.now() - startedAt
  const prems = (() => { try { return Array.isArray(globalThis.prems) ? globalThis.prems.length : 0 } catch { return 0 } })()
  const sewaGroups = (() => { try { return Object.keys(d.sewa?.groups || {}).length } catch { return 0 } })()
  let text = `📊 *Smart Digest — Aktivitas Bot*\n\nPeriode: ${timeAgo(elapsed)} terakhir\nUptime proses: ${fmtUptime(process.uptime())}\nTotal user terdaftar: ${Object.keys(users).length}\nTotal chat/grup: ${Object.keys(chats).length}\nUser premium: ${prems}\nGrup sewa aktif: ${sewaGroups}\n\n`
  const topUsers = Object.entries(users).sort((a, b) => (b[1]?.exp || 0) - (a[1]?.exp || 0)).slice(0, 5)
  if (topUsers.length) {
    text += `User teraktif (berdasar exp):\n`
    topUsers.forEach(([jid, u], i) => { text += `${i + 1}. ${u?.name || jid.split('@')[0]} — exp ${u?.exp || 0}, level ${u?.level || 0}\n` })
    text += `\n`
  }
  const topChats = Object.entries(chats).slice(0, 5)
  if (topChats.length) {
    text += `Chat tercatat: ${topChats.length} (menampilkan maks 5)\n`
    topChats.forEach(([jid], i) => { text += `${i + 1}. ${jid}\n` })
  }
  return text.trim()
}
async function cmdSmartdigest(m, ctx, prefix) {
  const args = argList(m, ctx)
  const action = (args[0] || '').toLowerCase()
  const cfg = digestCfg()
  const save = () => saveSetting('smartdigestCfg', cfg)
  if (action === 'now') return m.reply(buildDigest())
  if (action === 'auto') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on') { cfg.autoEnabled = true; save(); return m.reply(`✅ Digest otomatis diaktifkan (jam ${cfg.sendTime}).`) }
    if (sub === 'off') { cfg.autoEnabled = false; save(); return m.reply(`❌ Digest otomatis dimatikan.`) }
    return m.reply(`Format: ${prefix}smartdigest auto on/off\n\nStatus saat ini: ${cfg.autoEnabled ? 'ON' : 'OFF'} (jam ${cfg.sendTime})`)
  }
  if (action === 'settime') {
    const t = args[1] || ''
    const match = t.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
    if (!match) return m.reply(`Format: ${prefix}smartdigest settime HH:MM\n\nContoh: ${prefix}smartdigest settime 08:00`)
    cfg.sendTime = `${match[1].padStart(2, '0')}:${match[2]}`; save()
    return m.reply(`✅ Jam digest diset: ${cfg.sendTime}`)
  }
  if (action === 'reset') {
    saveSetting('smartdigestCfg', { autoEnabled: false, sendTime: '08:00' })
    return m.reply(`✅ Digest direset (auto OFF, jam 08:00).`)
  }
  return m.reply(`Digest aktivitas bot harian\n\n${prefix}smartdigest now — kirim digest sekarang\n${prefix}smartdigest auto on/off — digest otomatis harian\n${prefix}smartdigest settime HH:MM — atur jam digest\n${prefix}smartdigest reset — reset pengaturan\n\nStatus: ${cfg.autoEnabled ? 'ON' : 'OFF'} • Jam: ${cfg.sendTime}`)
}

const COMMANDS = {
  securityaudit: cmdSecurityaudit,
  servermonitor: cmdServermonitor,
  cekschedule: cmdCekschedule,
  smartdigest: cmdSmartdigest
}

const config = {
  name: 'securityaudit',
  alias: ['servermonitor', 'cekschedule', 'smartdigest', 'secu', 'serv', 'cksc', 'smt'],
  category: 'owner',
  description: 'Monitor & laporan owner: audit keamanan, kesehatan server, jadwal scheduler, digest aktivitas',
  usage: '.securityaudit | .servermonitor <aksi> | .cekschedule | .smartdigest <aksi>',
  isOwner: true
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'cksc': 'cekschedule', 'secu': 'securityaudit', 'serv': 'servermonitor', 'smt': 'smartdigest' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const fn = COMMANDS[cmd]
  if (!fn) return m.reply(`Perintah tidak dikenal.`)
  if (ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  return fn(m, ctx, prefix)
}

handler.command = ['securityaudit', 'servermonitor', 'cekschedule', 'smartdigest', 'cksc', 'secu', 'serv', 'smt']
handler.help = ['securityaudit', 'servermonitor <status|alert|threshold|test>', 'cekschedule', 'smartdigest <now|auto|settime|reset>']
handler.tags = ['owner']

module.exports = handler