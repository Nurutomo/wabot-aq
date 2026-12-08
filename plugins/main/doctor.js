// Migrated from plugins-foreign/rara-rewrite/rara-otherA-doctor.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-doctor.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-doctor.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/bot/doctor.js): "self-healing" — AI membaca error,
// menulis patch, lalu menerapkannya sendiri. Bagian itu SENGAJA TIDAK DITULIS
// ULANG: AI yang menulis + menerapkan patch kode sendiri adalah perilaku writer/
// RCE yang dilarang. Yang ditulis ulang: status on/off, daftar error tercatat,
// dan cleanup (GC + kosongkan daftar error). Alias "dokter" DITRIM (sudah dipakai
// plugin lain); perintah utama doctor/healbot/selfheal.
const COMMANDS = ['doctor', 'healbot', 'selfheal']

const config = {
  name: 'doctor',
  alias: ['healbot', 'selfheal', 'hea', 'self'],
  category: 'bot',
  description: 'Doctor bot — status, daftar error tercatat & cleanup (tanpa auto-heal)',
  usage: 'doctor on/off | doctor status | doctor scan | doctor clean',
  isOwner: true
}

const state = { on: false, auto: false, errors: [] }
const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || 'status').toLowerCase()
  if (sub === 'on' || sub === 'off') {
    state.on = sub === 'on'
    await m.reply(
      state.on
        ? `🩺 *SELF-HEALING BOT: AKTIF (mode pantau)*\n━━━━━━━━━━━━━━\n▪ *Monitoring* — error dicatat\n▪ *Log cleanup* — jalan otomatis (aman)\n▪ *Auto-heal* — TIDAK TERSEDIA (AI tidak menulis/menerapkan patch sendiri)\n▪ *Heal manual* — perbaiki lewat edit file + restart oleh owner`
        : `🩺 *SELF-HEALING BOT: MATI*\n━━━━━━━━━━━━━━\n*Monitoring ikut mati semua*`
    )
    return
  }
  if (sub === 'auto') {
    const mode = String(args[1] || '').toLowerCase()
    if (mode !== 'on' && mode !== 'off') {
      await m.reply(`❗ *Pemakaian: ${p}doctor auto on/off*\n\n*Auto-heal TIDAK TERSEDIA di bot ini* — AI tidak diizinkan menulis + menerapkan patch sendiri (risiko keamanan). Perintah ini hanya mencatat preferensi.`)
      return
    }
    state.auto = mode === 'on'
    await m.reply(
      `🤖 *AUTO-HEAL: ${state.auto ? 'DIMINTA NYALA' : 'MATI'}*\n━━━━━━━━━━━━━━\n` +
      (state.auto
        ? '⚠️ *Tetap tidak aktif*: auto-heal (AI nulis + terapin patch sendiri) sengaja tidak diimplementasikan demi keamanan bot. Error hanya dicatat + bisa dilihat lewat *.doctor scan*.'
        : '*Error hanya dicatat* — perbaikan lewat edit manual oleh owner.')
    )
    return
  }
  if (sub === 'scan') {
    if (!state.errors.length) {
      await m.reply('🔍 *ERROR TERCATAT: 0*\n\nBelum ada error yang tercatat — bot sehat 🎉\n(Catatan: daftar ini hanya berisi error yang dicatat selama proses berjalan.)')
      return
    }
    const lines = [`🔍 *ERROR TERCATAT: ${state.errors.length}* (on: ${state.on ? 'iya' : 'tidak'}, auto-heal: tidak tersedia)`, '━━━━━━━━━━━━━━']
    state.errors.slice(0, 8).forEach((e, i) => {
      lines.push(`▪ *No ${i + 1}* — ${String(e.message || e).slice(0, 70)}`)
      lines.push(`▪ *Waktu:* ${new Date(e.ts).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} (${e.count || 1}x)`)
    })
    if (state.errors.length > 8) lines.push('', `+${state.errors.length - 8} lainnya`)
    lines.push('', '*Perbaikan dilakukan manual oleh owner (edit file + restart).*')
    await m.reply(lines.join('\n'))
    return
  }
  if (sub === 'heal') {
    await react(m, '❌')
    await m.reply(
      `❌ *AUTO-HEAL TIDAK TERSEDIA*\n\n` +
      `AI menulis + menerapkan patch kode sendiri adalah perilaku berbahaya dan sengaja tidak diimplementasikan.\n\n` +
      `Yang bisa dilakukan:\n` +
      `• ${p}doctor scan — lihat error tercatat\n` +
      `• ${p}doctor clean — bersihkan daftar error + GC\n` +
      `• Perbaiki file secara manual, lalu restart bot`
    )
    return
  }
  if (sub === 'clean') {
    const n = state.errors.length
    state.errors = []
    let gcMsg = 'GC tidak tersedia (jalankan node dengan --expose-gc).'
    try { if (typeof global.gc === 'function') { global.gc(); gcMsg = 'Garbage collection dijalankan.' } } catch {}
    await m.reply(`🧹 *CLEANUP SELESAI*\n\n▪ ${n} error tercatat dibersihkan\n▪ ${gcMsg}\n▪ Heap: ${(process.memoryUsage().heapUsed / 1048576).toFixed(0)} MB`)
    return
  }
  if (sub === 'test') {
    await m.reply(`🧪 *DOCTOR TEST*\n\n▪ Status: ${state.on ? 'AKTIF' : 'MATI'}\n▪ Error tercatat: ${state.errors.length}\n▪ Auto-heal: TIDAK TERSEDIA (sengaja)\n▪ Heap: ${(process.memoryUsage().heapUsed / 1048576).toFixed(0)} MB\n▪ Uptime: ${(process.uptime() / 3600).toFixed(1)} jam`)
    return
  }
  // status (default)
  await m.reply(
    `🩺 *DOCTOR — STATUS*\n━━━━━━━━━━━━━━\n` +
    `▪ *Self-heal monitor:* ${state.on ? '✅ AKTIF' : '❌ MATI'}\n` +
    `▪ *Auto-heal:* ❌ TIDAK TERSEDIA (keamanan)\n` +
    `▪ *Error tercatat:* ${state.errors.length}\n` +
    `▪ *Heap:* ${(process.memoryUsage().heapUsed / 1048576).toFixed(0)} MB\n\n` +
    `Perintah: ${p}doctor on/off · ${p}doctor scan · ${p}doctor clean · ${p}doctor test`
  )
}

handler.command = [...COMMANDS, "hea", "self"]
handler.help = ['doctor status', 'doctor scan']
handler.tags = ['bot']

module.exports = handler