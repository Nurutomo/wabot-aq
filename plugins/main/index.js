// Migrated from plugins-foreign/rara-rewrite/rara-otherA-index.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-index.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-index.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/bot/index.js): panel kontrol bot saat run —
// optimizer RAM, ping log, jam, RAM, ramalert, optimize, status, restart, dbsave,
// reconnect, watchdog. Ditulis ulang dari nol memakai metrik Node/os. Yang
// SENGAJA tidak diimplementasikan dari chat: restart & reconnect (berisiko dan
// dilarang tanpa persetujuan eksplisit) — perintahnya menjawab dengan penolakan
// yang jelas. Ping log / jam / ramalert hanya menyimpan preferensi (tanpa
// scheduler di plugin asing).
const os = require('node:os')

const COMMANDS = ['index', 'panelindex', 'botcontrol']

const config = {
  name: 'index',
  alias: ['panelindex', 'botcontrol', 'pnln', 'botc'],
  category: 'bot',
  description: 'Panel kontrol bot: status, RAM, optimizer, dbsave (tanpa restart)',
  usage: 'index | index ram | index optimize | index status | index dbsave',
  isOwner: true
}

const state = {
  optimizer: { on: false, thresholdMB: 500 },
  pinglog: false, jamlog: false,
  ramalert: { on: false, pct: 80 }
}
const fmtMB = (b) => (b / 1048576).toFixed(0) + ' MB'
const fmtClock = () => new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) + ' WIB'

const SUB_LIST = [
  'optimizer on [mb] — nyalakan optimizer RAM (threshold default 500 MB)',
  'optimizer off — matikan optimizer',
  'optimizer status — lihat status optimizer',
  'ping on|off — preferensi log ping (tidak ada scheduler di plugin ini)',
  'jam on|off — preferensi log jam',
  'ram — cek pemakaian RAM sekarang',
  'ramalert on [persen] — preferensi alert RAM (default 80%)',
  'ramalert off — matikan alert RAM',
  'ramalert status — lihat kondisi alert RAM',
  'optimize — optimasi RAM SEKARANG (GC manual)',
  'status — ringkasan semua kontrol',
  'dbsave — simpan database sekarang',
  'restart — TIDAK TERSEDIA dari chat',
  'reconnect — TIDAK TERSEDIA dari chat'
]

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  const arg1 = String(args[1] || '').toLowerCase()
  if (!sub) {
    await m.reply(
      `🛠️ *PANEL KONTROL BOT*\n\n` +
      SUB_LIST.map((s) => `• ${p}index ${s}`).join('\n') +
      `\n\n_Optimizer default OFF · restart/reconnect tidak tersedia dari chat._`
    )
    return
  }
  if (sub === 'ram') {
    const mem = process.memoryUsage()
    const total = os.totalmem()
    const free = os.freemem()
    await m.reply(
      `💾 *RAM SEKARANG*\n\n` +
      `▪ Proses RSS: ${fmtMB(mem.rss)}\n` +
      `▪ Heap: ${fmtMB(mem.heapUsed)} / ${fmtMB(mem.heapTotal)}\n` +
      `▪ Sistem: ${fmtMB(total - free)} / ${fmtMB(total)} (${(((total - free) / total) * 100).toFixed(0)}%)\n` +
      `▪ Uptime: ${(process.uptime() / 3600).toFixed(1)} jam\n` +
      `▪ Jam: ${fmtClock()}`
    )
    return
  }
  if (sub === 'optimize') {
    const before = process.memoryUsage().heapUsed
    try { if (typeof global.gc === 'function') global.gc() } catch {}
    const after = process.memoryUsage().heapUsed
    await m.reply(`🧹 *OPTIMASI RAM SELESAI*\n\n▪ Heap sebelum: ${fmtMB(before)}\n▪ Heap sesudah: ${fmtMB(after)}\n${typeof global.gc === 'function' ? '' : '\n_GC tidak tersedia — jalankan node dengan --expose-gc untuk GC manual._'}`)
    return
  }
  if (sub === 'optimizer') {
    if (arg1 === 'on') {
      const mb = Number(args[2]) >= 100 ? Number(args[2]) : undefined
      state.optimizer.on = true
      if (mb) state.optimizer.thresholdMB = mb
      await m.reply(`✅ Optimizer AKTIF\n\n▪ Threshold: ${state.optimizer.thresholdMB} MB\n⚠️ Penurunan otomatis berkala belum berjalan di plugin ini — jalankan ${p}index optimize secara manual bila heap melewati ambang.`)
      return
    }
    if (arg1 === 'off') {
      state.optimizer.on = false
      await m.reply('❌ Optimizer MATI')
      return
    }
    await m.reply(`⚙️ *OPTIMIZER*\n\n▪ Status: ${state.optimizer.on ? '✅ AKTIF' : '❌ MATI'}\n▪ Threshold: ${state.optimizer.thresholdMB} MB\n▪ Heap sekarang: ${fmtMB(process.memoryUsage().heapUsed)}`)
    return
  }
  if (sub === 'ping' || sub === 'pinglog') {
    if (arg1 === 'on' || arg1 === 'off') {
      state.pinglog = arg1 === 'on'
      await m.reply(`${state.pinglog ? '✅' : '❌'} Log ping ${state.pinglog ? 'DINYALAKAN (preferensi tersimpan)' : 'DIMATIKAN'}\n\n⚠️ Log berkala tiap 20 detik belum berjalan di plugin ini (butuh scheduler).`)
      return
    }
    await m.reply(`📶 *PING LOG*\n\n▪ Status: ${state.pinglog ? '✅ AKTIF (preferensi)' : '❌ MATI'}\n▪ Latensi proses: ukur dengan ${p}cping`)
    return
  }
  if (sub === 'jam') {
    if (arg1 === 'on' || arg1 === 'off') {
      state.jamlog = arg1 === 'on'
      await m.reply(`${state.jamlog ? '✅' : '❌'} Log jam ${state.jamlog ? 'DINYALAKAN (preferensi tersimpan)' : 'DIMATIKAN'}\n\n⚠️ Log berkala tiap 10 detik belum berjalan di plugin ini.`)
      return
    }
    await m.reply(`🕐 *JAM*\n\n▪ Sekarang: ${fmtClock()}\n▪ Log jam: ${state.jamlog ? '✅ AKTIF (preferensi)' : '❌ MATI'}`)
    return
  }
  if (sub === 'ramalert') {
    if (arg1 === 'on') {
      const pct = Number(args[2]) >= 10 && Number(args[2]) <= 99 ? Number(args[2]) : 80
      state.ramalert = { on: true, pct }
      await m.reply(`✅ Ramalert AKTIF (preferensi tersimpan)\n\n▪ Ambang: ${pct}% RAM sistem\n⚠️ Alert DM otomatis belum berjalan di plugin ini (butuh scheduler). Cek manual: ${p}index ram`)
      return
    }
    if (arg1 === 'off') {
      state.ramalert.on = false
      await m.reply('❌ Ramalert MATI')
      return
    }
    const total = os.totalmem()
    const used = total - os.freemem()
    await m.reply(`🚨 *RAMALERT*\n\n▪ Status: ${state.ramalert.on ? '✅ AKTIF (preferensi)' : '❌ MATI'}\n▪ Ambang: ${state.ramalert.pct}%\n▪ RAM sistem sekarang: ${(((used / total) * 100)).toFixed(0)}%`)
    return
  }
  if (sub === 'status') {
    const mem = process.memoryUsage()
    await m.reply(
      `🛠️ *STATUS PANEL KONTROL*\n\n` +
      `▪ Optimizer: ${state.optimizer.on ? '✅' : '❌'} (threshold ${state.optimizer.thresholdMB} MB)\n` +
      `▪ Ping log: ${state.pinglog ? '✅' : '❌'} · Jam log: ${state.jamlog ? '✅' : '❌'}\n` +
      `▪ Ramalert: ${state.ramalert.on ? '✅' : '❌'} (${state.ramalert.pct}%)\n` +
      `▪ Heap: ${fmtMB(mem.heapUsed)} / ${fmtMB(mem.heapTotal)}\n` +
      `▪ Uptime: ${(process.uptime() / 3600).toFixed(1)} jam\n` +
      `▪ Jam: ${fmtClock()}`
    )
    return
  }
  if (sub === 'dbsave') {
    try {
      if (global.db?.write) await global.db.write()
      await m.reply('💾 Database disimpan.')
    } catch (e) {
      await m.reply(`❌ Gagal simpan database: ${e?.message || e}`)
    }
    return
  }
  if (sub === 'restart') {
    await m.reply('❌ *RESTART TIDAK TERSEDIA DARI CHAT*\n\nRestart bot hanya lewat shell/systemd oleh owner (butuh persetujuan eksplisit).')
    return
  }
  if (sub === 'reconnect') {
    await m.reply('❌ *RECONNECT TIDAK TERSEDIA DARI CHAT*\n\nPutus & sambung ulang WA hanya lewat shell oleh owner.')
    return
  }
  if (sub === 'watchdog') {
    await m.reply('🐶 *WATCHDOG*\n\nDetektor koneksi beku tidak tersedia di plugin ini. Status koneksi bisa dicek lewat /health di server.')
    return
  }
  await m.reply(`❌ Sub-perintah tidak dikenal: ${sub}\nKetik ${p}index untuk daftar kontrol.`)
}

handler.command = [...COMMANDS, "botc", "pnln"]
handler.help = ['index', 'index ram', 'index status']
handler.tags = ['bot']

module.exports = handler