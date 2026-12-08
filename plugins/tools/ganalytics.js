// Migrated from plugins-foreign/rara-rewrite/rara-otherA-ganalytics.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-ganalytics.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-ganalytics.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/groupanalytics.js): analisis statistik grup
// — total pesan/command/media, member aktif, engagement, jam paling rame, top
// member mingguan. Referensi membaca activity tracker Rara; bot ini tidak punya
// tracker per-grup itu, jadi ditulis ulang dari nol memakai data yang ada:
// metadata grup (jumlah member), statistik pemakaian command global
// (lib/cmdstats.js + data/cmdstats.json), dan metrik proses. Owner-only + grup.
const fs = require('node:fs')
const path = require('node:path')
const COMMANDS = ['groupanalytics', 'ganalytics']

const config = {
  name: 'groupanalytics',
  alias: ['ganalytics', 'grpn', 'gana'],
  category: 'smart',
  description: 'Analisis statistik grup — member, pemakaian command, metrik bot',
  usage: 'groupanalytics',
  isOwner: true,
  isGroup: true
}

const CMDSTATS_FILE = path.join(__dirname, '..', '..', 'data', 'cmdstats.json')

function readCmdstats() {
  try {
    const raw = fs.readFileSync(CMDSTATS_FILE, 'utf8')
    return JSON.parse(raw)
  } catch { return null }
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const isGroup = !!m.isGroup || String(m.chat || '').endsWith('@g.us')
  if (!isGroup) {
    await m.reply('👥 Group analytics hanya bisa dipakai di grup.')
    return
  }
  try {
    let memberCount = 0
    let groupName = ''
    try {
      const meta = await sock.groupMetadata(m.chat)
      memberCount = Array.isArray(meta?.participants) ? meta.participants.length : 0
      groupName = meta?.subject || ''
    } catch {}
    const stats = readCmdstats()
    const lines = [
      `📊 *GROUP ANALYTICS${groupName ? ' — ' + groupName : ''}*`, '',
      `▪ Member grup: *${memberCount || 'tidak diketahui'}*`,
      `▪ Uptime bot: ${(process.uptime() / 3600).toFixed(1)} jam`,
      `▪ Heap bot: ${(process.memoryUsage().heapUsed / 1048576).toFixed(0)} MB`
    ]
    if (stats) {
      const total = stats.total || 0
      const cmds = stats.cmds || {}
      const top = Object.entries(cmds).sort((a, b) => b[1] - a[1]).slice(0, 5)
      lines.push(`▪ Total command (semua chat): *${total.toLocaleString('id-ID')}*`)
      lines.push(`▪ User unik tercatat: *${Object.keys(stats.users || {}).length}*`)
      if (top.length) {
        lines.push('', '*Top command (global):*')
        top.forEach(([c, n], i) => lines.push(`${i + 1}. .${c} — ${n}x`))
      }
    } else {
      lines.push('▪ Statistik command global belum tersedia (data/cmdstats.json tidak ditemukan).')
    }
    lines.push('', '_Statistik per-grup (pesan/member/jam rame) belum tersedia — bot ini tidak punya activity tracker per grup. Data di atas memakai metadata grup + statistik global._')
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`❌ Gagal membaca statistik: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "gana", "grpn"]
handler.help = ['groupanalytics']
handler.tags = ['smart']

module.exports = handler