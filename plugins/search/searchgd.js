// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/search/searchgd.js
// — Stage 7 Batch A (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.args/m.prefix, sock, m.react)
//   -> kontrak target wabot-aq: (m, { conn, text, args, usedPrefix, command }),
//   m.reply; react via raw socket (conn.sock), pola Stage 4.
// - Logika search GDBrowser + fallback boomlings dipindah ke lib bersama
//   ../../lib/gdapi.js (dipakai juga levelgd.js, gddaily.js).
// - GDBrowser terverifikasi 403 Cloudflare dari VPS 2026-11-29; boomlings
//   terverifikasi live (POST getGJLevels21 "Bloodbath" -> 200, level 10565740).
// - Rebrand "xorizn-bot"/"Hoshino AI" -> netral. Tanpa API key.
const { gdbSearch, searchBoomlings, fmtNum } = require('../../lib/gdapi')

const RESULT_LIMIT = 5

async function searchLevels (query) {
  try {
    return await gdbSearch(query, RESULT_LIMIT)
  } catch (e) {
    console.error('[searchgd] GDBrowser gagal, fallback ke boomlings:', e.message)
  }
  return await searchBoomlings(query, RESULT_LIMIT)
}

function levelLine (idx, lvl) {
  return (
    `┌─ *${idx}. ${lvl.name || 'Tanpa Nama'}*\n` +
    `│ 🆔 ID: ${lvl.id ?? '-'}\n` +
    `│ 👤 Author: ${lvl.author || '-'}\n` +
    `│ 🎯 Difficulty: ${lvl.difficulty || '-'}\n` +
    `│ ⭐ Stars: ${fmtNum(lvl.stars)}${lvl.featured ? ' 🌟 Featured' : ''}${lvl.epic ? ' 💫 Epic' : ''}\n` +
    `│ 📥 Downloads: ${fmtNum(lvl.downloads)}  👍 Likes: ${fmtNum(lvl.likes)}\n` +
    `│ 📏 Length: ${lvl.length || '-'}\n` +
    `│ 🎵 Song: ${lvl.songName || '-'}\n` +
    `└─────────────────\n`
  )
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const prefix = usedPrefix || '.'
  const query = (Array.isArray(args) ? args.join(' ') : String(text || '')).trim()

  if (!query) {
    return m.reply(
      `🔍 *CARI LEVEL GEOMETRY DASH* 🔍\n\n` +
      `✨ *Cara pakai:*\n` +
      `\`${prefix}searchgd <nama level>\`\n\n` +
      `💫 *Contoh:*\n` +
      `\`${prefix}searchgd Bloodbath\``
    )
  }

  await react('⭐')
  try {
    const results = await searchLevels(query)
    if (!results || results.length === 0) {
      await react('❌')
      return m.reply(
        `💔 *Tidak Ditemukan~*\n\n` +
        `> Level dengan kata kunci \`${query}\` gak ketemu nih~\n` +
        `> Coba kata kunci lain ya~ 💕`
      )
    }

    const levelList = results.map((lvl, i) => levelLine(i + 1, lvl)).join('\n')
    const caption =
      `🌟 *HASIL PENCARIAN GEOMETRY DASH* 🌟\n\n` +
      `🔍 *Kata kunci:* ${query}\n` +
      `📋 *Menampilkan:* ${results.length} level\n\n` +
      levelList + '\n' +
      `💡 *Tips:* Pakai \`${prefix}levelgd <ID>\` buat lihat detail lengkap salah satu level di atas~`

    await react('✅')
    await m.reply(caption)
  } catch (error) {
    console.error('[searchgd] Error:', error.code || '', error.message)
    await react('❌')
    m.reply(
      `💥 *ERROR*\n\n` +
      `> Server Geometry Dash lagi gak bisa diakses~\n\n` +
      `> Maaf ya~ gagal kali ini...\n` +
      `> Coba lagi nanti ya~ 🌸`
    )
  }
}

handler.help = ['searchgd <nama level>', 'carigd <nama level>']
handler.tags = ['search']
handler.command = /^(searchgd|carigd|gdsearch|searchlevel|src|gdse|srch)$/i
handler.limit = true
handler.cooldown = 10000

module.exports = handler
