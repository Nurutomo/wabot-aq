// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 15 Batch D 2026-11-29] spotifycard — RYO-YAMADA-MD plugins/maker/spotifycard.js (GPL-3.0-or-later).
// Adaptasi dari sumber:
// - 'm.react' tidak ada di target -> helper reaksi via raw sock (pola Stage 13 mlduo.js).
// - 'q.mimetype': target 'm.quoted' punya '.mimetype', 'm' sendiri tidak -> fallback
//   'q.msg?.mimetype'.
// - '@zenaveline/scraper' terverifikasi mengekspor 'spotifycard' di VPS.
// - File ini pemilik 'spotifycard'; alias 'spotifycard' pada xorizn musiccard.js
//   (batch yang sama) DIPANGKAS supaya tidak bentrok.
const scraper = require('@zenaveline/scraper')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const react = async (emoji) => {
    try {
      const raw = (conn && conn.sock) || conn
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const q = m.quoted || m
  const mime = q.mimetype || q.msg?.mimetype || ''

  if (!/image/i.test(mime)) {
    return m.reply(`Reply sebuah foto dengan caption:

${usedPrefix + command} Judul Lagu|Nama Artist`)
  }

  if (!text) {
    return m.reply(`Contoh:

${usedPrefix + command} Swim|Chase Atlantic`)
  }

  const [title, artist] = text.split('|').map(v => v.trim())

  if (!title || !artist) {
    return m.reply(`Format salah.

Contoh:
${usedPrefix + command} Swim|Chase Atlantic`)
  }

  await react('🕒')

  try {
    const cover = await q.download()

    const buffer = await scraper.spotifycard({
      cover,
      title,
      artist
    })

    await conn.sendFile(
      m.chat,
      buffer,
      'spotifycard.png',
      '',
      m
    )

    await react('✅')
  } catch (e) {
    console.error(e)
    await react('❌')
    throw String(e?.message || e)
  }
}

handler.help = ['spotifycard']
handler.tags = ['maker']
handler.command = /^spotifycard$|^spd$/i
handler.limit = true

module.exports = handler