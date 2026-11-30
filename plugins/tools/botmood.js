// Migrated from plugins-foreign/rara-rewrite/rara-otherA-botmood.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-botmood.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-botmood.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/botmood.js): kartu mood bot dari telemetry
// nyata (uptime, antrean kirim, error terakhir) — bukan random. Implementasi ini
// ditulis dari nol memakai process.uptime + process.memoryUsage; antrean kirim
// tidak diekspos runtime bot ini, jadi dipakai pemakaian heap sebagai gantinya.
const os = require('node:os')

const COMMANDS = ['botmood', 'moodbot', 'botmungkin']

const config = {
  name: 'botmood',
  alias: ['moodbot', 'botmungkin', 'botm', 'moo', 'btm'],
  category: 'smart',
  description: 'Mood bot dari telemetry nyata (uptime, RAM, beban CPU)',
  usage: 'botmood'
}

function fmtDuration(ms) {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const mnt = Math.floor((s % 3600) / 60)
  if (h >= 24) return `${Math.floor(h / 24)} hari ${h % 24} jam`
  if (h > 0) return `${h} jam ${mnt} menit`
  if (mnt > 0) return `${mnt} menit`
  return `${s} detik`
}

function hitungMood(uptimeMs, heapPct, load1) {
  if (heapPct > 90) return { emoji: '🥵', label: 'KEPANASAN', alas: 'Heap hampir penuh — butuh istirahat (restart) biar lega lagi.' }
  if (load1 > 2) return { emoji: '😅', label: 'LUMAYAN SIBUK', alas: 'Beban CPU lagi tinggi, tapi semua masih jalan.' }
  if (uptimeMs < 5 * 60 * 1000) return { emoji: '🥱', label: 'BARU BANGUN', alas: 'Bot baru nyala beberapa menit — pemanasan dulu.' }
  if (uptimeMs > 3 * 24 * 60 * 60 * 1000) return { emoji: '😤', label: 'LELAH TAPI BERTAHAN', alas: 'Uptime sudah lewat 3 hari tanpa tidur. Salut.' }
  if (heapPct > 70) return { emoji: '😐', label: 'AGAK PENAT', alas: 'Memori mulai penuh, masih aman tapi pantau terus.' }
  return { emoji: '😄', label: 'SANTAI & SEHAT', alas: 'Semua metrik normal, siap kerja.' }
}

async function handler(m, ctx = {}) {
  const uptimeMs = process.uptime() * 1000
  const mem = process.memoryUsage()
  const heapPct = mem.heapTotal ? Math.round((mem.heapUsed / mem.heapTotal) * 100) : 0
  const load1 = os.loadavg()[0] || 0
  const mood = hitungMood(uptimeMs, heapPct, load1)
  await m.reply(
    `🎭 *MOOD BOT*\n\n` +
    `${mood.emoji} *MOOD SAAT INI: ${mood.label}*\n\n` +
    `${mood.alas}\n\n` +
    `▪ Uptime: ${fmtDuration(uptimeMs)}\n` +
    `▪ Heap: ${(mem.heapUsed / 1048576).toFixed(0)} MB / ${(mem.heapTotal / 1048576).toFixed(0)} MB (${heapPct}%)\n` +
    `▪ RSS: ${(mem.rss / 1048576).toFixed(0)} MB\n` +
    `▪ Beban CPU (1 mnt): ${load1.toFixed(2)}\n\n` +
    `_Telemetry dibaca langsung dari proses bot, bukan random._`
  )
}

handler.command = [...COMMANDS, "botm", "btm", "moo"]
handler.help = ['botmood']
handler.tags = ['smart']

module.exports = handler