// plugins/owner/bugreport.js — laporan error bersih, opt-in (Fitur B).
//
// Perintah owner-only (.bugreport / .bugrep / .lapormasalah):
//  Langkah 1: owner ketik `.bugreport <nama plugin> [command]` — bot menyusun
//  laporan dari error terakhir plugin itu (lib/plugin-debug, lalu
//  logs/user-errors.jsonl sebagai sumber stack — dibaca saja, tidak diubah).
//  Kalau tidak ada error tercatat, laporan berisi PLACEHOLDER yang diberi
//  label jelas, BUKAN error karangan. Laporan sudah di-scrub (tanpa teks
//  pesan, nomor, JID/ID chat, token/key, path home) lalu ditampilkan ke
//  owner untuk diperiksa.
//  Langkah 2: HANYA kalau owner membalas YA (dari JID owner yang sama,
//  dalam 60 detik), laporan dikirim via POST JSON ke process.env
//  ERROR_REPORT_URL. Kalau URL kosong, pengiriman MATI dan tidak ada apa
//  pun yang dikirim. State konfirmasi hanya di memori proses (Map, TTL
//  60 detik) — tidak ditulis ke file.
//
// Jaminan privasi: tidak pernah mengirim teks pesan, nomor pengirim, ID
// chat, JID, atau key. Tidak ada kirim otomatis, tidak ada kill switch,
// tidak ada auto-update.
'use strict'

const fs = require('fs')
const path = require('path')
const { buildBugReport, sendBugReport, CONFIRM_TTL_MS } = require('../../lib/bugreport')

// Konfirmasi tertunda, kunci = JID owner. Hanya di memori proses.
const pendingConfirm = new Map()

function botVersion() {
  try {
    return require('../../package.json').version || 'unknown'
  } catch {
    return 'unknown'
  }
}

function pluginDebug() {
  try {
    return require('../../lib/plugin-debug')
  } catch {
    return null
  }
}

// Cari error terakhir plugin dari lib/plugin-debug (in-memory).
// Mengembalikan { message, stack } atau null.
function lastErrorFromDebug(name, command) {
  try {
    const dbg = pluginDebug()
    if (!dbg || typeof dbg.getPlugin !== 'function') return null
    const q = String(name || '').toLowerCase()
    const candidates = [name, name + '.js']
    let found = null
    for (const c of candidates) {
      try { found = dbg.getPlugin(c) } catch { found = null }
      if (found) break
    }
    if (!found && typeof dbg.getStats === 'function') {
      try {
        const stats = dbg.getStats()
        const list = (stats && Array.isArray(stats.plugins)) ? stats.plugins : []
        for (const p of list) {
          const file = String((p && p.file) || '').toLowerCase()
          const cmd = String((p && p.command) || '').toLowerCase()
          const base = file.split('/').pop()
          if ((command && cmd === String(command).toLowerCase()) ||
            base === q || base === q + '.js' || file.endsWith('/' + q) ||
            file.endsWith('/' + q + '.js')) { found = { summary: p, detail: p }; break }
        }
      } catch {}
    }
    if (!found) return null
    const sum = found.summary || found.detail || {}
    const msg = sum.lastError || (found.detail && found.detail.lastError) || ''
    if (!msg) return null
    return { message: String(msg), stack: '' }
  } catch {
    return null
  }
}

// Cari stack error terakhir plugin dari logs/user-errors.jsonl (HANYA BACA).
// Hanya field error/stack yang diambil — text/sender/chat TIDAK PERNAH dibaca
// ke laporan. Mengembalikan { message, stack } atau null.
function lastErrorFromLog(name, command) {
  try {
    const file = path.join(__dirname, '..', '..', 'logs', 'user-errors.jsonl')
    if (!fs.existsSync(file)) return null
    const size = fs.statSync(file).size
    const buf = Buffer.alloc(Math.min(size, 256 * 1024))
    const fd = fs.openSync(file, 'r')
    try {
      fs.readSync(fd, buf, 0, buf.length, Math.max(0, size - buf.length))
    } finally {
      fs.closeSync(fd)
    }
    const lines = buf.toString('utf8').split('\n').filter(Boolean)
    const q = String(name || '').toLowerCase()
    const cmdQ = String(command || '').toLowerCase()
    for (let i = lines.length - 1; i >= 0; i--) {
      let rec
      try { rec = JSON.parse(lines[i]) } catch { continue }
      if (!rec || typeof rec !== 'object') continue
      const plug = String(rec.plugin || '').toLowerCase()
      const cmd = String(rec.command || '').toLowerCase()
      const hit = (q && (plug.includes(q) || plug.endsWith('/' + q) || plug.endsWith('/' + q + '.js'))) ||
        (cmdQ && cmd === cmdQ)
      if (!hit) continue
      const message = String(rec.error || '')
      const stack = String(rec.stack || '')
      if (!message && !stack) continue
      return { message, stack }
    }
    return null
  } catch {
    return null
  }
}

function findLastError(name, command) {
  const fromDebug = lastErrorFromDebug(name, command)
  const fromLog = lastErrorFromLog(name, command)
  if (!fromDebug && !fromLog) return null
  return {
    message: (fromDebug && fromDebug.message) || (fromLog && fromLog.message) || '',
    stack: (fromLog && fromLog.stack) || (fromDebug && fromDebug.stack) || '',
  }
}

function formatReport(report, isPlaceholder) {
  const lines = []
  lines.push('🐛 *LAPORAN ERROR BERSIH* (bugreport/v1)' + (isPlaceholder ? ' — ⚠️ PLACEHOLDER' : ''))
  lines.push('')
  lines.push('» 🔌 Plugin : `' + (report.plugin || '-') + '`')
  lines.push('» ⌨️ Command : `' + (report.command || '-') + '`')
  lines.push('» 🤖 Bot : `' + report.botVersion + '` | Node `' + report.nodeVersion + '` | OS `' + report.os + '`')
  lines.push('» 🕐 Dibuat : `' + report.createdAt + '`')
  lines.push('')
  lines.push('» ❌ Error :')
  lines.push('```')
  lines.push(String(report.error.message || '(kosong)').slice(0, 500))
  lines.push('```')
  if (report.error.stack) {
    lines.push('» 📜 Stack (dipotong) :')
    lines.push('```')
    lines.push(String(report.error.stack).slice(0, 1000))
    lines.push('```')
  }
  if (isPlaceholder) {
    lines.push('⚠️ *Tidak ada error tercatat* untuk plugin ini — laporan di atas hanya contoh/placeholder, BUKAN error sungguhan. Jangan kirim kalau tidak perlu.')
  }
  lines.push('')
  lines.push('🔒 Laporan ini TIDAK berisi teks pesan, nomor, JID/ID chat, atau key/token.')
  lines.push('')
  lines.push('Balas *YA* untuk mengirim ke URL laporan, atau *BATAL* untuk membatalkan. Berlaku 60 detik.')
  return lines.join('\n')
}

let handler = async (m, { text, isROwner }) => {
  if (!isROwner) return
  const args = String(text || '').trim().split(/\s+/).filter(Boolean)
  if (!args[0]) {
    const urlSet = Boolean(String(process.env.ERROR_REPORT_URL || '').trim())
    return m.reply(
      '🐛 *BUGREPORT — laporan error bersih (opt-in)*\n\n' +
      '» Pakai : `.bugreport <nama plugin> [command]`\n' +
      '» Contoh : `.bugreport sticker` / `.bugreport menu menu`\n\n' +
      'Alur: bot susun laporan dari error terakhir plugin itu, tampilkan ke kamu, lalu kirim HANYA kalau kamu balas YA dalam 60 detik.\n\n' +
      '» 📡 URL laporan : ' + (urlSet ? 'sudah di-set (pengiriman aktif saat kamu konfirmasi)' : 'belum di-set — pengiriman MATI (ERROR_REPORT_URL kosong)') + '\n' +
      '» 🔒 Tidak pernah mengirim teks pesan, nomor, JID/ID chat, atau key.'
    )
  }
  const pluginName = args[0]
  const commandName = args[1] || ''
  let lastErr = null
  try { lastErr = findLastError(pluginName, commandName) } catch { lastErr = null }
  const isPlaceholder = !lastErr
  const report = buildBugReport({
    plugin: pluginName,
    command: commandName,
    error: lastErr || {
      message: 'Tidak ada error tercatat untuk plugin "' + pluginName + '". Laporan ini hanya contoh/placeholder — bukan error sungguhan.',
      stack: '',
    },
    botVersion: botVersion(),
    nodeVersion: process.version,
    os: process.platform,
  })
  const key = m.sender
  if (pendingConfirm.has(key)) {
    const old = pendingConfirm.get(key)
    if (old && old.timer) { try { clearTimeout(old.timer) } catch {} }
  }
  const timer = setTimeout(() => pendingConfirm.delete(key), CONFIRM_TTL_MS)
  if (typeof timer.unref === 'function') { try { timer.unref() } catch {} }
  pendingConfirm.set(key, { report, plugin: pluginName, command: commandName, createdAt: Date.now(), timer, isPlaceholder })
  return m.reply(formatReport(report, isPlaceholder))
}

// Penangkap jawaban YA/BATAL (handler.before: return true = pesan dikonsumsi).
handler.before = async function (m, { match, isROwner }) {
  try {
    if (!m.text) return false
    // Pesan command (ada prefix yang cocok) bukan jawaban konfirmasi.
    if (match && match[0] && match[0][0]) return false
    if (!pendingConfirm.has(m.sender)) return false
    // Hanya owner yang boleh menjawab; kalau peran dipastikan bukan owner, abaikan.
    if (isROwner === false) return false

    const text = String(m.text || '').trim().toLowerCase()
    const pending = pendingConfirm.get(m.sender)
    if (!pending) return false

    if (Date.now() - pending.createdAt > CONFIRM_TTL_MS) {
      pendingConfirm.delete(m.sender)
      if (pending.timer) { try { clearTimeout(pending.timer) } catch {} }
      await m.reply('⏱️ *Konfirmasi kedaluwarsa*\n\n> Laporan tidak dikirim. Ketik `.bugreport ' + pending.plugin + '` lagi kalau masih perlu.')
      return true
    }

    if (text === 'ya' || text === 'y' || text === 'yes') {
      pendingConfirm.delete(m.sender)
      if (pending.timer) { try { clearTimeout(pending.timer) } catch {} }
      const url = String(process.env.ERROR_REPORT_URL || '').trim()
      if (!url) {
        await m.reply('📡 *Pengiriman mati (ERROR_REPORT_URL belum di-set)*\n\n> Laporan TIDAK dikirim ke mana pun. Set env ERROR_REPORT_URL dulu kalau mau mengaktifkan pengiriman, lalu ulangi `.bugreport ' + pending.plugin + '`.')
        return true
      }
      const res = await sendBugReport({ url, payload: pending.report })
      if (res.ok) {
        await m.reply('✅ *Laporan terkirim*\n\n> Plugin `' + pending.plugin + '` — HTTP ' + res.status + '\n> Hanya field skema bugreport/v1 yang dikirim (tanpa teks pesan/nomor/JID/key).')
      } else {
        await m.reply('❌ *Laporan gagal terkirim*\n\n> Alasan: `' + (res.reason || 'tidak diketahui') + '`' + (res.status ? ' (HTTP ' + res.status + ')' : '') + '\n> Tidak ada data lain yang dikirim.')
      }
      return true
    }

    if (text === 'batal' || text === 'tidak' || text === 'no' || text === 'n' || text === 'cancel') {
      pendingConfirm.delete(m.sender)
      if (pending.timer) { try { clearTimeout(pending.timer) } catch {} }
      await m.reply('❌ *DIBATALKAN*\n\n> Laporan tidak dikirim.')
      return true
    }

    await m.reply(
      '⏳ *Masih nunggu konfirmasi!*\n\n' +
      '> Balas `YA` untuk mengirim laporan, atau `BATAL` untuk membatalkan\n' +
      '> ⏱️ Berlaku 60 detik~'
    )
    return true
  } catch {
    return false
  }
}

handler.help = ['bugreport <nama plugin> — susun laporan error bersih (opt-in)']
handler.tags = ['owner']
handler.command = /^(bugreport|bugrep|lapormasalah)$/i
handler.rowner = true
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false

handler.admin = false
handler.botAdmin = false

handler.fail = null
handler.exp = 0

// Untuk tes saja (state konfirmasi tidak pernah ditulis ke file).
handler._pendingForTests = pendingConfirm
handler._clearPendingForTests = () => { pendingConfirm.clear() }

module.exports = handler
