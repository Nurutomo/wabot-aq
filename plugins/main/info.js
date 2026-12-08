// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-info.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-info.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-info.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: fun (daftar command kategori fun) dan infov2 (kartu info bot).
// Daftar fun diambil dari command yang memang ada di bot ini (target-commands),
// bukan dari registry Rara. Info bot memakai identitas bot ini (wabot-aq).
// Lokal, tanpa API.
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()

// Command fun yang tersedia di bot ini (dicek terhadap target-commands.txt).
const FUN_CMDS = [
  'apakah', 'asahotak', 'bisakah', 'caklontong', 'dare', 'dimana', 'dimanakah',
  'family100', 'jodoh', 'kapan', 'kapankah', 'rate', 'ratemyday', 'siapa',
  'siapaaku', 'siapakahaku', 'siapayang', 'slot', 'slotmachine', 'suit', 'suit2',
  'suitpvp', 'susunkata', 'tebak', 'tebakan', 'tebakangka', 'tebakanime',
  'tebakbendera', 'tebakdrakor', 'tebakemoji', 'tebakff', 'tebakgambar',
  'tebakgame', 'tebakgd', 'tebakgenshin', 'tebakhero', 'tebakhewan', 'tebakhilo'
]

const config = {
  name: 'fun',
  alias: ['infov2'],
  category: 'main',
  description: 'Daftar command fun dan info bot',
  usage: '.fun'
}

async function handler (m, { usedPrefix, command }) {
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  if (cmd === 'infov2') {
    const uptimeH = Math.floor(process.uptime() / 3600)
    const uptimeM = Math.floor((process.uptime() % 3600) / 60)
    return m.reply(
      '◆ INFO ◆\n' +
      '• Bot : *wabot-aq*\n' +
      '• Versi : *2.7.0*\n' +
      '• Mode : *PUBLIC*\n' +
      '• Prefix : *' + prefix + '*\n' +
      '• Engine : *Node ' + process.version + ' + Baileys 7*\n' +
      '• Uptime : *' + uptimeH + ' jam ' + uptimeM + ' mnt*'
    )
  }
  const lines = FUN_CMDS.map((c) => prefix + c).join('\n')
  return m.reply(`🎮 *Fun*\n${lines}\n\nTotal: ${FUN_CMDS.length} Fitur`)
}

handler.command = ['fun', 'infov2']
handler.help = ['fun', 'infov2']
handler.tags = ['main']

module.exports = handler