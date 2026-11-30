/**
 * lib/startup-report.js — Pesan laporan startup bot (WA).
 *
 * Dipakai main.js: setelah koneksi WhatsApp pertama berhasil, bot mengirim
 * SATU pesan ringkasan ke owner. Pesan ini TIDAK berisi nomor telepon, JID,
 * atau alamat IP apa pun (botJid/ownerJid diterima sebagai parameter tapi
 * TIDAK ditulis di badan pesan — owner sudah tahu pesannya untuk dia).
 *
 * Gaya (standar UI/UX 2026-11-30): emoji sebagai penanda tiap seksi, label
 * TEBAL format WhatsApp (*teks*), bahasa sederhana tanpa jargon (istilah
 * teknis selalu disertai penjelasan singkat), seksi dipisah garis pemisah.
 * Bagian plugin: RINGKASAN dulu di atas, DETAIL di bawah.
 *
 * Tombol WA: TIDAK dipakai di sini. LegacyClient.sendButton/send2Button
 * hanya menempel teks "[ Label ] perintah" ke pesan biasa — bukan tombol
 * interaktif sungguhan. Memakainya tidak menambah apa-apa dan bisa
 * menyesatkan. Sebagai gantinya pesan memakai daftar perintah BERNOMOR
 * yang bisa diketik (mis. "1. Ketik *.menu* ...").
 *
 * CommonJS, Node v22. Tidak ada dependensi selain modul bawaan (os, fs).
 * summarizePreflight dipakai kalau tersedia (lib/preflight.js, worker lain);
 * kalau belum ada, buildStartupMessage memakai data mentah preflight.
 */
'use strict'

const os = require('os')
const fs = require('fs')
const { formatUpdateNotice } = require('./update-check')

/** Pemisah antar seksi di pesan WhatsApp. */
const DIVIDER = '——————————'

/**
 * Info sistem mesin (VPS) tempat bot jalan.
 * @param {String} [rootDir='/'] folder yang dicek pemakaian disk-nya.
 * @returns {{ram:{usedMB:number,totalMB:number,usedPercent:number},
 *   storage:{usedGB:number,totalGB:number,usedPercent:number,path:string},
 *   cpu:{model:string,cores:number,load1:number},
 *   region:string, timezone:string, utcOffset:string}}
 */
function collectSystemInfo(rootDir) {
  const dir = rootDir || '/'

  // --- Memori (RAM) ---
  const totalMem = os.totalmem()
  const freeMem = os.freemem()
  const usedMem = Math.max(0, totalMem - freeMem)
  const ram = {
    usedMB: Math.round(usedMem / 1048576),
    totalMB: Math.round(totalMem / 1048576),
    usedPercent: totalMem > 0 ? Math.round((usedMem / totalMem) * 100) : 0,
  }

  // --- Penyimpanan (disk) ---
  let storage = { usedGB: 0, totalGB: 0, usedPercent: 0, path: dir }
  try {
    if (typeof fs.statfsSync === 'function') {
      const st = fs.statfsSync(dir)
      const total = st.blocks * st.bsize
      const free = st.bfree * st.bsize
      const used = Math.max(0, total - free)
      storage = {
        usedGB: Math.round((used / 1073741824) * 10) / 10,
        totalGB: Math.round((total / 1073741824) * 10) / 10,
        usedPercent: total > 0 ? Math.round((used / total) * 100) : 0,
        path: dir,
      }
    }
  } catch (e) {
    // Disk tidak bisa dibaca (mis. path tidak ada): laporkan 0, jangan throw.
  }

  // --- Otak komputer (CPU) ---
  const cpus = os.cpus() || []
  const load = os.loadavg() || [0]
  const cpu = {
    model: cpus.length > 0 && cpus[0].model ? String(cpus[0].model).trim() : 'tidak diketahui',
    cores: cpus.length,
    load1: Math.round((load[0] || 0) * 100) / 100,
  }

  // --- Zona waktu + offset UTC ---
  let timezone = 'tidak diketahui'
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'tidak diketahui'
  } catch (e) { /* biarkan 'tidak diketahui' */ }
  const offsetMin = -new Date().getTimezoneOffset()
  const sign = offsetMin >= 0 ? '+' : '-'
  const absMin = Math.abs(offsetMin)
  const offHours = Math.floor(absMin / 60)
  const offMins = absMin % 60
  const utcOffset = offMins === 0
    ? 'UTC' + sign + offHours
    : 'UTC' + sign + offHours + ':' + String(offMins).padStart(2, '0')

  // --- Lokasi server (region): env dulu, lalu petakan dari zona waktu. ---
  // JANGAN tebak dan JANGAN panggil API geolokasi jaringan.
  const region = regionFromTimezone(timezone)

  return { ram, storage, cpu, region, timezone, utcOffset }
}

/**
 * Petakan zona waktu ke nama lokasi. Env VPS_REGION menang kalau ada.
 * @param {String} timezone nama zona dari Intl (mis. 'Asia/Jakarta').
 * @returns {String} nama lokasi, atau 'tidak diketahui'.
 */
function regionFromTimezone(timezone) {
  if (process.env.VPS_REGION) return String(process.env.VPS_REGION)
  const map = {
    'Asia/Jakarta': 'Jakarta, Indonesia',
    'Asia/Makassar': 'Makassar, Indonesia',
    'Asia/Jayapura': 'Jayapura, Indonesia',
  }
  if (timezone && map[timezone]) return map[timezone]
  if (timezone && timezone !== 'tidak diketahui') return timezone
  return 'tidak diketahui'
}

/** Normalisasi satu entri (string atau objek) jadi {name, reason}. */
function asItems(value) {
  if (value === null || value === undefined) return []
  if (typeof value === 'string') return value ? [{ name: value, reason: '' }] : []
  if (Array.isArray(value)) {
    return value.map((v) => {
      if (typeof v === 'string') return { name: v, reason: '' }
      if (v && typeof v === 'object') {
        return {
          name: String(v.name || v.item || v.plugin || v.check || v.title || v.id || ''),
          reason: String(v.reason || v.detail || v.message || v.error || ''),
        }
      }
      return { name: String(v), reason: '' }
    }).filter((x) => x.name)
  }
  return []
}

/** Ambil ringkasan {work, needFix, needMaintenance} dari preflight. */
function deriveSummary(opts) {
  if (opts.summary && typeof opts.summary === 'object') return opts.summary
  const preflight = opts.preflight
  if (preflight && typeof preflight === 'object') {
    try {
      const preflightMod = require('./preflight')
      if (preflightMod && typeof preflightMod.summarizePreflight === 'function') {
        const s = preflightMod.summarizePreflight(preflight)
        if (s && typeof s === 'object') return s
      }
    } catch (e) {
      // lib/preflight.js belum tersedia (dibangun worker lain): pakai data mentah.
    }
    // Fallback: turunkan dari data mentah hasil runPreflight.
    const checks = Array.isArray(preflight.checks) ? preflight.checks : []
    const failed = checks.filter((c) => c && (c.status === 'fail' || c.status === 'error' || c.ok === false))
    const warn = checks.filter((c) => c && (c.status === 'warn' || c.status === 'warning'))
    return { work: [], needFix: asItems(failed), needMaintenance: asItems(warn) }
  }
  return { work: [], needFix: [], needMaintenance: [] }
}

/** Format angka ribuan gaya Indonesia (1.234). */
function fmtNum(n) {
  const v = typeof n === 'number' && Number.isFinite(n) ? n : 0
  return v.toLocaleString('id-ID')
}

/** Format satu daftar nama (dibatasi 20 + "...dan X lainnya"). */
function formatNameList(items, limit) {
  const max = limit || 20
  if (!items.length) return 'Tidak ada'
  const shown = items.slice(0, max).map((it) => '• ' + it.name + (it.reason ? ' — ' + it.reason : ''))
  if (items.length > max) shown.push('...dan ' + (items.length - max) + ' lainnya')
  return shown.join('\n')
}

/**
 * Bangun teks laporan startup (Bahasa Indonesia, gaya standar UI/UX).
 * @param {Object} opts
 * @param {Object} [opts.preflight] hasil runPreflight (mentah).
 * @param {Object} [opts.summary] hasil summarizePreflight (lebih diutamakan).
 * @param {Object} opts.system hasil collectSystemInfo().
 * @param {String} [opts.botJid] JID bot (diterima, TIDAK ditulis di pesan).
 * @param {String} [opts.ownerJid] JID owner (diterima, TIDAK ditulis di pesan).
 * @param {String[]} [opts.deadApis] nama layanan luar (API) yang mati.
 * @param {Object} [opts.updateNotice] hasil checkForUpdate ({current,
 *   latest, outdated, checkedAt}). Kalau outdated, pesan menampilkan
 *   seksi peringatan versi baru; kalau tidak ada / tidak outdated,
 *   pesan tidak berubah.
 * @param {String[]} [opts.workPlugins] nama plugin yang jalan (dipakai kalau
 *   ringkasan preflight tidak membawa daftar nama).
 * @returns {String} teks pesan siap kirim.
 */
function buildStartupMessage(opts) {
  const o = opts || {}
  const system = o.system || collectSystemInfo()
  const summary = deriveSummary(o)

  // --- Plugin (fitur bot): daftar yang jalan + jumlahnya. ---
  let workItems = []
  let workCount = 0
  if (typeof summary.work === 'number') {
    workCount = summary.work
  } else {
    workItems = asItems(summary.work)
  }
  if (!workItems.length && Array.isArray(o.workPlugins)) {
    workItems = o.workPlugins.filter(Boolean).map((n) => ({ name: String(n), reason: '' }))
  }
  if (!workItems.length && o.preflight && o.preflight.plugins && Array.isArray(o.preflight.plugins.names)) {
    workItems = o.preflight.plugins.names.filter(Boolean).map((n) => ({ name: String(n), reason: '' }))
  }
  if (workItems.length) workCount = workItems.length
  if (!workCount && o.preflight && o.preflight.plugins && typeof o.preflight.plugins.ok === 'number') {
    workCount = o.preflight.plugins.ok
  }

  const needFix = asItems(summary.needFix)
  const needMaintenance = asItems(summary.needMaintenance)

  // --- Layanan luar (API) yang mati: hanya dari parameter, jangan dikarang. ---
  const deadApis = Array.isArray(o.deadApis) ? o.deadApis.filter(Boolean).map(String) : []

  const ram = system.ram || { usedMB: 0, totalMB: 0, usedPercent: 0 }
  const storage = system.storage || { usedGB: 0, totalGB: 0, usedPercent: 0 }
  const cpu = system.cpu || { model: 'tidak diketahui', cores: 0, load1: 0 }

  const lines = []
  lines.push('🤖 *Bot WhatsApp sudah online!*')
  lines.push('')
  lines.push('Halo! Bot sudah nyala dan siap dipakai. Berikut ringkasan kondisinya:')
  lines.push(DIVIDER)

  // Plugin: RINGKASAN dulu di atas, DETAIL di bawah.
  lines.push('✅ *Plugin (fitur bot)*')
  lines.push('✅ ' + fmtNum(workCount) + ' jalan • 🔧 ' + fmtNum(needFix.length) + ' perlu perbaikan • ⚠️ ' + fmtNum(needMaintenance.length) + ' perlu maintenance')
  lines.push('')
  lines.push('*Yang jalan (' + fmtNum(workCount) + '):*')
  lines.push(workItems.length ? formatNameList(workItems, 20) : (workCount > 0 ? 'Semua ' + fmtNum(workCount) + ' fitur jalan.' : 'Tidak ada'))
  lines.push('')
  lines.push('*Yang perlu perbaikan (' + fmtNum(needFix.length) + '):*')
  lines.push(formatNameList(needFix, 20))
  lines.push('')
  lines.push('*Yang perlu maintenance (' + fmtNum(needMaintenance.length) + ') — masih jalan, tapi perlu dirapikan:*')
  lines.push(formatNameList(needMaintenance, 20))
  lines.push(DIVIDER)

  // --- Peringatan versi baru (Fitur A): hanya kalau outdated. ---
  // updateNotice datang dari lib/update-check.js (checkForUpdate).
  // Tanpa updateNotice / tidak outdated, pesan TIDAK berubah.
  const updateNotice = o.updateNotice
  if (updateNotice && updateNotice.outdated && updateNotice.current && updateNotice.latest) {
    lines.push('⬆️ *Versi baru tersedia* — ' + formatUpdateNotice(updateNotice.current, updateNotice.latest))
    lines.push(DIVIDER)
  }

  lines.push('🌐 *Layanan luar (API) yang mati*')
  lines.push('API adalah layanan luar yang dipakai bot. Yang sedang mati:')
  lines.push(deadApis.length ? deadApis.map((n) => '• ' + n).join('\n') : 'Tidak ada')
  lines.push(DIVIDER)

  lines.push('🧠 *Memori (RAM)*')
  lines.push('Terpakai: ' + fmtNum(ram.usedMB) + ' MB dari ' + fmtNum(ram.totalMB) + ' MB (' + (ram.usedPercent || 0) + '%)')
  lines.push(DIVIDER)

  lines.push('💾 *Penyimpanan*')
  lines.push('Terpakai: ' + fmtNum(storage.usedGB) + ' GB dari ' + fmtNum(storage.totalGB) + ' GB (' + (storage.usedPercent || 0) + '%)')
  lines.push(DIVIDER)

  lines.push('⚙️ *Otak komputer (CPU)*')
  lines.push('Model: ' + (cpu.model || 'tidak diketahui'))
  lines.push('Jumlah inti: ' + fmtNum(cpu.cores || 0))
  lines.push('Beban: ' + (cpu.load1 || 0))
  lines.push(DIVIDER)

  lines.push('🌍 *Lokasi server*')
  lines.push(system.region || 'tidak diketahui')
  lines.push(DIVIDER)

  lines.push('🕐 *Zona waktu*')
  lines.push((system.timezone || 'tidak diketahui') + ' (' + (system.utcOffset || '') + ')')
  lines.push(DIVIDER)

  lines.push('📱 *Yang bisa kamu ketik*')
  lines.push('1. Ketik *.menu* untuk melihat semua perintah')
  lines.push('2. Ketik *.menu all* untuk melihat daftar lengkap')

  return lines.join('\n')
}

/**
 * Kirim SATU pesan laporan ke owner via LegacyClient.
 * @param {Object} conn LegacyClient (punya sendMessage(jid, {text})).
 * @param {String} ownerJid JID owner, mis. '628xxxxxxxxxx@s.whatsapp.net'.
 * @param {String} message teks dari buildStartupMessage().
 * @returns {Promise<Boolean>} true kalau terkirim; false kalau gagal.
 *   TIDAK PERNAH throw — gagal kirim laporan tidak boleh mematikan bot.
 */
async function sendStartupReport(conn, ownerJid, message) {
  try {
    if (!conn || typeof conn.sendMessage !== 'function') return false
    if (!ownerJid || typeof ownerJid !== 'string' || !ownerJid.trim()) return false
    if (typeof message !== 'string' || !message.trim()) return false
    await conn.sendMessage(ownerJid, { text: message })
    return true
  } catch (e) {
    return false
  }
}

module.exports = { collectSystemInfo, buildStartupMessage, sendStartupReport }
