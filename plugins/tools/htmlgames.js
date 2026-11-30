// Migrated from plugins-foreign/rara-rewrite/rara-otherA-htmlgames.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-htmlgames.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-htmlgames.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (4 file plugins/html/*.js): kirim game HTML self-contained
// sebagai dokumen .html (chat WA tidak me-render HTML) — user tap lalu main di
// browser. File HTML referensi tidak ikut dalam audit (hanya pluginnya), jadi
// keempat game (Dino, Pong, Snake, Tetris) ditulis dari NOL sebagai file HTML
// mandiri di subfolder rara-otherA-htmlgames/ dan dikirim plugin ini.
const fs = require('node:fs')
const path = require('node:path')
const COMMANDS = ['htmldino', 'dinonya', 'htmlpong', 'pongnya', 'htmlsnake', 'snakenya', 'htmltetris', 'tetrisnya']

const config = {
  name: 'htmldino',
  alias: [...COMMANDS.filter((c) => c !== 'htmldino'), 'htm', 'din', 'html', 'pon', 'hte', 'snak', 'hts', 'tetr'],
  category: 'html',
  description: 'Game HTML — Dino, Pong, Snake, Tetris (dikirim sebagai dokumen, main di browser)',
  usage: 'htmldino | htmlpong | htmlsnake | htmltetris'
}

const GAMES = {
  htmldino: { file: 'dino.html', name: 'rara-otherA-dino.html', title: 'Dino Run', lines: ['🦖 GAME DINO RUN SIAP MAIN', '', '1. Buka lampiran rara-otherA-dino.html', '2. Pilih buka di browser (Chrome/Safari)', '3. Main! Ketuk layar untuk lompat', '', 'Makin lama makin cepat · rekor tersimpan di browser · jalan offline'] },
  dinonya: { file: 'dino.html', name: 'rara-otherA-dino.html', title: 'Dino Run', lines: ['🦖 GAME DINO RUN SIAP MAIN', '', '1. Buka lampiran rara-otherA-dino.html', '2. Pilih buka di browser (Chrome/Safari)', '3. Main! Ketuk layar untuk lompat', '', 'Makin lama makin cepat · rekor tersimpan di browser · jalan offline'] },
  htmlpong: { file: 'pong.html', name: 'rara-otherA-pong.html', title: 'Pong', lines: ['🏓 GAME PONG SIAP MAIN', '', '1. Buka lampiran rara-otherA-pong.html', '2. Pilih buka di browser (Chrome/Safari)', '3. Main! Geser jari untuk gerakkan paddle', '', 'Lawan AI sampai 7 poin · jalan offline tanpa internet'] },
  pongnya: { file: 'pong.html', name: 'rara-otherA-pong.html', title: 'Pong', lines: ['🏓 GAME PONG SIAP MAIN', '', '1. Buka lampiran rara-otherA-pong.html', '2. Pilih buka di browser (Chrome/Safari)', '3. Main! Geser jari untuk gerakkan paddle', '', 'Lawan AI sampai 7 poin · jalan offline tanpa internet'] },
  htmlsnake: { file: 'snake.html', name: 'rara-otherA-snake.html', title: 'Snake', lines: ['🐍 GAME SNAKE SIAP MAIN', '', '1. Buka lampiran rara-otherA-snake.html', '2. Pilih buka di browser (Chrome/Safari)', '3. Main! Geser layar atau tombol panah', '', 'Rekor tersimpan di browser · file ini aman, jalan offline tanpa internet'] },
  snakenya: { file: 'snake.html', name: 'rara-otherA-snake.html', title: 'Snake', lines: ['🐍 GAME SNAKE SIAP MAIN', '', '1. Buka lampiran rara-otherA-snake.html', '2. Pilih buka di browser (Chrome/Safari)', '3. Main! Geser layar atau tombol panah', '', 'Rekor tersimpan di browser · file ini aman, jalan offline tanpa internet'] },
  htmltetris: { file: 'tetris.html', name: 'rara-otherA-tetris.html', title: 'Tetris', lines: ['🧱 GAME TETRIS SIAP MAIN', '', '1. Buka lampiran rara-otherA-tetris.html', '2. Pilih buka di browser (Chrome/Safari)', '3. Main! Tombol ◀ ▶ ⟳ ⤓ di layar', '', 'Bersihkan baris buat skor · rekor tersimpan di browser · jalan offline'] },
  tetrisnya: { file: 'tetris.html', name: 'rara-otherA-tetris.html', title: 'Tetris', lines: ['🧱 GAME TETRIS SIAP MAIN', '', '1. Buka lampiran rara-otherA-tetris.html', '2. Pilih buka di browser (Chrome/Safari)', '3. Main! Tombol ◀ ▶ ⟳ ⤓ di layar', '', 'Bersihkan baris buat skor · rekor tersimpan di browser · jalan offline'] }
}

const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'din': 'dinonya', 'hte': 'htmlsnake', 'htm': 'htmldino', 'html': 'htmlpong', 'hts': 'htmltetris', 'pon': 'pongnya', 'snak': 'snakenya', 'tetr': 'tetrisnya' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const cmd = String(ctx.command || '').toLowerCase()
  const game = GAMES[cmd]
  if (!game) {
    await m.reply('❌ Game tidak dikenal. Coba: .htmldino, .htmlpong, .htmlsnake, .htmltetris')
    return
  }
  try {
    await react(m, '🕒')
    const file = path.join(__dirname, 'rara-otherA-htmlgames', game.file)
    const html = fs.readFileSync(file)
    if (html.length < 500) throw new Error('file game rusak / terlalu kecil')
    await sock.sendMessage(m.chat, {
      document: html,
      mimetype: 'text/html',
      fileName: game.name,
      caption: game.lines.join('\n')
    }, { quoted: m })
    await react(m, '🐣')
  } catch (e) {
    await react(m, '❌')
    await m.reply(`❌ Gagal menyiapkan game ${game.title}: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "din", "hte", "htm", "html", "hts", "pon", "snak", "tetr"]
handler.help = ['htmldino', 'htmlpong', 'htmlsnake', 'htmltetris']
handler.tags = ['html']

module.exports = handler