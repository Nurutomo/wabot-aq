// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-connlog.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-connlog.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-connlog.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Jurnal koneksi WhatsApp bot (owner only)

const BOOT = new Date()
const LOG = [{ when: BOOT.toISOString(), event: 'bot dimuat (modul connlog aktif)' }]
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ckcn': 'cekconn', 'cnnl': 'connlog', 'jur': 'jurnalkoneksi' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  try {
    if (cmd === 'cekconn') {
      const mem = process.memoryUsage()
      return m.reply(`📡 *Cek Koneksi*\nStatus: 🟢 TERHUBUNG (bot menerima & membalas pesan ini)\nBoot: ${BOOT.toLocaleString('id-ID')}\nUptime: ${Math.floor(process.uptime() / 3600)}j ${Math.floor((process.uptime() % 3600) / 60)}m\nRAM proses: ${(mem.rss / 1048576).toFixed(1)} MB\nEntri jurnal: ${LOG.length}\n\nLihat jurnal: ${usedPrefix}connlog`)
    }
    const lines = [`📡 *Jurnal Koneksi*`, `Boot: ${BOOT.toLocaleString('id-ID')} · Uptime: ${Math.floor(process.uptime() / 3600)}j ${Math.floor((process.uptime() % 3600) / 60)}m`, '']
    for (const e of LOG.slice(-10)) lines.push(`• ${e.when.slice(0, 19).replace('T', ' ')} — ${e.event}`)
    lines.push('', 'Catatan: bot ini tidak mencatat histori reconnect otomatis; entri jurnal diisi saat modul dimuat & saat perintah ini dipakai.')
    LOG.push({ when: new Date().toISOString(), event: 'connlog dibaca owner' })
    if (LOG.length > 50) LOG.shift()
    return m.reply(lines.join('\n'))
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'connlog',
  alias: ["cekconn", "jurnalkoneksi", "cnnl", "ckcn", "jur"],
  category: 'owner',
  description: 'Jurnal koneksi WhatsApp bot (owner only)',
  usage: '.connlog | .cekconn',
  isOwner: true,
}
handler.command = ["connlog", "cekconn", "jurnalkoneksi", "ckcn", "cnnl", "jur"]
handler.help = ["connlog", "cekconn"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler