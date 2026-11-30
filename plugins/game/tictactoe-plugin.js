// Adaptasi Stage 2 Batch B (2026-11-28) — sumber: HITOSHIMD-V4 plugins/game/tictactoe-plugin.js (MIT, © Kureza MD).
// Perubahan dari sumber:
// - Kontrak dispatcher sumber (shorekeeper/Reply/isCreator/checkLimit/addLimit/isRegistered/global.mess)
//   dipetakan ke wabot-aq: handler (m, { conn, command, args, text, isROwner, groupMetadata });
//   shorekeeper = conn.sock; isCreator = isROwner.
// - Alias 'tictactoe' dan 'ttt' DILEPAS: sudah dipakai plugins/game/tictactoe.js target
//   (/^(tictactoe|t{3})$/). Mulai game lewat .tttplay (bebas). Alias lain dipertahankan.
// - Engine disalin ke lib/tictactoe-hitoshi.js (bukan lib/tictactoe.js — file itu engine tictactoe lama target).
// - before() sumber kosong; di sini diisi: balas pesan game dengan angka 1-9 untuk jalan, memakai
//   handleReplyMove() dari engine (di sumber fungsi itu ada tapi tidak pernah dipanggil).
//   Hook hanya bereaksi bila ada quote ke pesan game + isi 1-9; diam untuk pesan lain.
// - TIDAK perlu entri GAME_HOOK_ALLOWLIST di lib/plugin-compat.js: file ini plugin biasa di
//   plugins/game/, hook-nya jalan lewat handler.js.
'use strict'

const tictactoe = require('../../lib/tictactoe-hitoshi.js')

module.exports = async (m, { conn, command, args, text, isROwner, groupMetadata }) => {
  const _ALIASMAP = { 'tttp': 'tttplay', 'tttm': 'tttmove', 'tttr': 'tttresign', 'ttts': 'tttsurrender', 'tttb': 'tttboard', 'tus': 'tttstatus', 'tttc': 'tttclean', 'tup': 'tttcleanup' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = conn.sock
  const Reply = (txt, mentions) => (Array.isArray(mentions) && mentions.length ? m.reply(String(txt), m.chat, { mentions }) : m.reply(String(txt)))
  switch (command) {
    case 'tttplay': {
      const result = await tictactoe.handleNewGame(m, args, Reply, sock, groupMetadata)
      if (result) Reply(result)
      break
    }

    case 'tttmove': {
      const result = await tictactoe.handleMove(m, text, Reply, sock)
      if (result) Reply(result)
      break
    }

    case 'tttresign':
    case 'tttsurrender': {
      const result = await tictactoe.handleResign(m, Reply)
      if (result) Reply(result)
      break
    }

    case 'tttboard':
    case 'tttstatus': {
      const result = await tictactoe.handleBoard(m, Reply)
      if (result) Reply(result)
      break
    }

    case 'tttclean':
    case 'tttcleanup': {
      if (!isROwner) return Reply('Command owner only')
      const result = await tictactoe.handleCleanup(Reply)
      if (result) Reply(result)
      break
    }
  }
}

module.exports.command = [
  'tttplay', 'tttmove', 'tttresign', 'tttsurrender',
  'tttboard', 'tttstatus', 'tttclean', 'tttcleanup', 'tttp', 'tttm', 'tttr', 'ttts', 'tttb', 'tus', 'tttc', 'tup'
]
module.exports.help = ['tttplay @user']
module.exports.tags = ['game']

// Balas pesan game dengan angka 1-9 untuk jalan (tanpa prefix).
module.exports.before = async (m, { conn }) => {
  if (!m.quoted) return
  const body = (m.text || '').trim()
  if (!/^[1-9]$/.test(body)) return
  await tictactoe.handleReplyMove(m, body, null, conn.sock)
}
