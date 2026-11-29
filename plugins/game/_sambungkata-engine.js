/**
 * Engine Sambung Kata — adaptasi dari HITOSHIMD-V4 lib/sambungkata.js
 * (Kureza MD, GPL-3.0). Dipakai plugins/game/sambungkata-plugin.js
 * (command sambungkata2/sk) dan nantinya bisa dipakai ulang oleh
 * sambungkata.js batch B agar keduanya berbagi satu sesi per chat.
 *
 * Diadaptasi ke kontrak plugin wabot-aq (CommonJS):
 * - require fs/path/chalk sumber dibuang (tidak dipakai logika),
 * - semua blok contextInfo.externalAdReply dibuang: target tidak punya
 *   global.botname/versi/namaOwner/image/linkMenu,
 * - kirim pesan via conn.sendMessage(jid, teks, MessageType.text, {mentions})
 *   (shim legacy lib/wa/legacy.js), bukan diezy.sendMessage ala Hitoshi,
 * - 'end' memakai opts.isAdmin dari handler (target tidak punya m.isAdmin),
 * - tanpa validasi kamus/KBBI (sama seperti sumber: hanya aturan sambung
 *   + duplikasi kata yang diperiksa; data/game/sambungkata.json sumber
 *   memang tidak dibaca lib ini).
 * State: satu sesi per chat di Map module-level (sambungKataSessions).
 */
'use strict'

const { MessageType } = require('../../lib/wa/message-type')

const sambungKataSessions = new Map()
const TIME_LIMIT = 30000
const MAX_ERRORS = 3

async function send (conn, chatId, text, mentions) {
  const opts = {}
  if (mentions && mentions.length) opts.mentions = mentions
  return conn.sendMessage(chatId, text, MessageType.text, opts)
}

function getLastLetters (word) {
  word = word.toLowerCase()
  const letters = []
  if (word.length > 0) {
    letters.push(word.slice(-1))
  }
  if (word.length >= 2) {
    letters.push(word.slice(-2))
  }
  return letters
}

function getNextPlayer (currentPlayerJid, session) {
  const players = session.players
  const currentIndex = players.indexOf(currentPlayerJid)
  const nextIndex = (currentIndex + 1) % players.length
  return players[nextIndex]
}

function endSession (chatId) {
  const session = sambungKataSessions.get(chatId)
  if (session && session.timeout) {
    clearTimeout(session.timeout)
  }
  sambungKataSessions.delete(chatId)
}

async function handleTimeout (conn, chatId) {
  const session = sambungKataSessions.get(chatId)
  if (!session || session.status !== 'playing') return
  const currentPlayerJid = session.currentPlayer
  session.errors++
  let message = `⏳ *Waktu @${currentPlayerJid.split('@')[0]} habis!* Kata sebelumnya: *${session.currentWord.toUpperCase()}*.`

  if (session.errors >= MAX_ERRORS) {
    message += `\n\n❌ Batas kesalahan game telah mencapai ${MAX_ERRORS}. *@${currentPlayerJid.split('@')[0]}* kalah!`
    message += `\n\n*Permainan Sambung Kata selesai!*`
    await send(conn, chatId, message, session.players)
    endSession(chatId)
    return
  } else {
    message += `\nTotal kesalahan game: ${session.errors}/${MAX_ERRORS}.\n`
    const prevPlayer = session.currentPlayer
    session.currentPlayer = getNextPlayer(prevPlayer, session)
    const nextPlayerJid = session.currentPlayer
    const requiredLetters = getLastLetters(session.currentWord)

    message += `\nGiliran selanjutnya: *@${nextPlayerJid.split('@')[0]}*.\n`
    message += `Anda harus menjawab dengan kata yang berawalan *${requiredLetters.join('*, atau *')}*.\n`
    message += `*Waktu 30 detik dimulai!*`
    session.timeout = setTimeout(() => handleTimeout(conn, chatId), TIME_LIMIT)

    await send(conn, chatId, message, session.players)
  }
}

async function handleIncorrectSubmission (conn, m, session, errorMessage) {
  session.errors++
  clearTimeout(session.timeout)

  const currentPlayerJid = session.currentPlayer
  let message = `${errorMessage}\n`
  message += `Kesalahan: ${session.errors}/${MAX_ERRORS}.`

  if (session.errors >= MAX_ERRORS) {
    message += `\n\n❌ Batas kesalahan game telah mencapai ${MAX_ERRORS}. *@${currentPlayerJid.split('@')[0]}* kalah!`
    message += `\n\n*Permainan Sambung Kata selesai!*`
    await send(conn, m.chat, message, session.players)
    endSession(m.chat)
    return
  } else {
    const requiredLetters = getLastLetters(session.currentWord)
    message += `\nAnda masih punya kesempatan!\n`
    message += `Anda harus menjawab dengan kata yang berawalan *${requiredLetters.join('*, atau *')}*.\n`
    message += `*Waktu 30 detik dimulai!*`

    session.timeout = setTimeout(() => handleTimeout(conn, m.chat), TIME_LIMIT)

    await send(conn, m.chat, message)
  }
}

async function handleCreate (conn, m) {
  const chatId = m.chat
  const sender = m.sender

  if (sambungKataSessions.has(chatId)) {
    await send(conn, chatId, '❌ Game Sambung Kata sudah ada di grup ini. Ketik *.sambungkata2 join* untuk bergabung.')
    return
  }

  const newSession = {
    chatId,
    status: 'pending',
    creator: sender,
    players: [sender],
    currentWord: null,
    usedWords: new Set(),
    currentPlayer: null,
    errors: 0,
    timeout: null
  }

  sambungKataSessions.set(chatId, newSession)

  const message = `🎲 *Game Sambung Kata Dibuat!* 🎲\n\n👤 Pembuat: *@${sender.split('@')[0]}*\n\nKetik *.sambungkata2 join* untuk bergabung.\nMinimal ${MAX_ERRORS - 1} pemain untuk memulai.\n\nSetelah cukup, ketik *.sambungkata2 start <kata_pertama>* untuk memulai permainan.`
  await send(conn, chatId, message, [sender])
}

async function handleJoin (conn, m) {
  const chatId = m.chat
  const sender = m.sender

  const session = sambungKataSessions.get(chatId)

  if (!session) {
    await send(conn, chatId, '❌ Tidak ada Game Sambung Kata yang aktif. Ketik *.sambungkata2 create* untuk membuat game baru.')
    return
  }
  if (session.status !== 'pending') {
    await send(conn, chatId, '❌ Game sudah dimulai. Anda tidak bisa bergabung sekarang.')
    return
  }
  if (session.players.includes(sender)) {
    await send(conn, chatId, 'Anda sudah bergabung dalam permainan ini.')
    return
  }

  session.players.push(sender)

  const message = `✅ *${session.players.length}. *@${sender.split('@')[0]}* berhasil bergabung!\n\nTotal pemain: ${session.players.length} orang.\nKetik *.sambungkata2 start <kata_pertama>* untuk memulai.`
  await send(conn, chatId, message, session.players)
}

async function handleStart (conn, m, args) {
  const chatId = m.chat
  const sender = m.sender

  const session = sambungKataSessions.get(chatId)

  if (!session) {
    await send(conn, chatId, '❌ Tidak ada Game Sambung Kata yang aktif. Ketik *.sambungkata2 create* untuk membuat game baru.')
    return
  }
  if (session.status === 'playing') {
    await send(conn, chatId, '❌ Game sudah berjalan.')
    return
  }
  if (session.creator !== sender) {
    await send(conn, chatId, '❌ Hanya pembuat game (@' + session.creator.split('@')[0] + ') yang dapat memulai permainan.', [session.creator])
    return
  }
  if (session.players.length < 2) {
    await send(conn, chatId, '❌ Minimal harus ada 2 pemain untuk memulai permainan. Saat ini baru ada ' + session.players.length + ' pemain.')
    return
  }

  let firstWord = args[0] || 'bot'
  firstWord = firstWord.toLowerCase().trim()
  if (firstWord.length < 3) {
    await send(conn, chatId, '❌ Kata pertama minimal harus 3 huruf. Contoh: *.sambungkata2 start batu*')
    return
  }
  session.status = 'playing'
  session.currentWord = firstWord
  session.usedWords.add(firstWord)
  session.currentPlayer = session.players[Math.floor(Math.random() * session.players.length)]

  const nextPlayerJid = session.currentPlayer
  const requiredLetters = getLastLetters(firstWord)

  let message = `🌟 *Game Sambung Kata Dimulai!* 🌟\n`
  message += `Pemain: ${session.players.length} orang.\n`
  message += `Kata pertama: *${firstWord.toUpperCase()}*\n`
  message += `\nGiliran pertama: *@${nextPlayerJid.split('@')[0]}*.\n`
  message += `Anda harus menjawab dengan kata yang berawalan *${requiredLetters.join('*, atau *')}*.\n`
  message += `\n*PERHATIAN: Tanpa API KBBI, bot hanya memeriksa aturan sambung kata dan duplikasi kata.*\n\n*Waktu 30 detik dimulai!*`
  session.timeout = setTimeout(() => handleTimeout(conn, chatId), TIME_LIMIT)

  await send(conn, chatId, message, session.players)
}

async function handleWordSubmission (conn, m, text) {
  const chatId = m.chat
  const sender = m.sender

  const session = sambungKataSessions.get(chatId)

  if (!session || session.status !== 'playing') {
    return
  }

  const newWord = text.toLowerCase().trim()
  if (newWord.length < 2) return

  if (session.currentPlayer !== sender) {
    return
  }

  const currentWord = session.currentWord
  const requiredLetters = getLastLetters(currentWord)
  if (session.usedWords.has(newWord)) {
    return handleIncorrectSubmission(conn, m, session, `❌ Kata *${newWord.toUpperCase()}* sudah digunakan! Coba kata lain.`)
  }
  if (newWord.length < 3) {
    return handleIncorrectSubmission(conn, m, session, '❌ Kata minimal harus 3 huruf.')
  }
  const isSambung = requiredLetters.some(letters => newWord.startsWith(letters))
  if (!isSambung) {
    return handleIncorrectSubmission(conn, m, session, `❌ Kata *${newWord.toUpperCase()}* tidak nyambung! Harus berawalan *${requiredLetters.join('*, atau *')}* dari kata sebelumnya (*${currentWord.toUpperCase()}*).`)
  }
  clearTimeout(session.timeout)

  session.currentWord = newWord
  session.usedWords.add(newWord)
  const prevPlayer = session.currentPlayer
  session.currentPlayer = getNextPlayer(prevPlayer, session)
  const nextPlayerJid = session.currentPlayer

  const nextRequiredLetters = getLastLetters(newWord)

  let message = `✅ Jawaban benar dari *@${prevPlayer.split('@')[0]}*:\nKata: *${newWord.toUpperCase()}*\n`
  message += `\nGiliran selanjutnya: *@${nextPlayerJid.split('@')[0]}*.\n`
  message += `Anda harus menjawab dengan kata yang berawalan *${nextRequiredLetters.join('*, atau *')}*.\n`
  message += `*Waktu 30 detik dimulai!*`
  session.timeout = setTimeout(() => handleTimeout(conn, chatId), TIME_LIMIT)

  await send(conn, chatId, message, session.players)
}

function isWordSubmission (m, text) {
  const session = sambungKataSessions.get(m.chat)
  return !!(session && session.status === 'playing' && text && text.length > 0)
}

async function handleSambungKata (conn, m, command, args, opts) {
  opts = opts || {}
  if (!m.isGroup) {
    await send(conn, m.chat, '❌ Fitur ini hanya bisa digunakan di *dalam grup*.')
    return
  }

  const action = args[0] ? args[0].toLowerCase() : ''

  switch (action) {
    case 'create':
      await handleCreate(conn, m)
      break
    case 'join':
      await handleJoin(conn, m)
      break
    case 'start':
      await handleStart(conn, m, args.slice(1))
      break
    case 'end': {
      const session = sambungKataSessions.get(m.chat)
      if (!session) {
        await send(conn, m.chat, '❌ Tidak ada game aktif.')
        return
      }
      if (session.creator !== m.sender && !opts.isAdmin) {
        await send(conn, m.chat, '❌ Hanya pembuat game (@' + session.creator.split('@')[0] + ') atau admin grup yang dapat mengakhiri permainan.', [session.creator])
        return
      }
      endSession(m.chat)
      await send(conn, m.chat, '✅ Game Sambung Kata telah diakhiri.')
      break
    }
    default: {
      const helpMessage = `
*🧩 SAMBUNG KATA (WORD CHAIN) 🧩*

Perintah:
1. *.sambungkata2 create* - Buat sesi permainan baru.
2. *.sambungkata2 join* - Bergabung ke sesi yang sudah ada.
3. *.sambungkata2 start <kata_pertama>* - Mulai permainan (minimal 2 pemain).
4. *.sambungkata2 end* - Akhiri permainan.

Saat bermain, langsung kirim kata jawabanmu tanpa prefix command (misal: *tukang*)

*Peraturan Singkat:*
- Ambil *1 atau 2 huruf terakhir* dari kata sebelumnya (contoh: batu -> *tu* atau *u*).
- Maksimal *3 kesalahan* per game.
- Batas waktu *30 detik* per giliran.
`.trim()
      await send(conn, m.chat, helpMessage)
      break
    }
  }
}

module.exports = {
  handleSambungKata,
  handleWordSubmission,
  isWordSubmission,
  sambungKataSessions,
  endSession
}
