// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/stalker/levelgd.js
// — Stage 7 Batch A (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.args/m.prefix, sock, m.react)
//   -> kontrak target wabot-aq: (m, { conn, text, args, usedPrefix, command }),
//   m.reply; react via raw socket (conn.sock), pola Stage 4.
// - Logika fetch GDBrowser + fallback boomlings (parse KV, difficulty,
//   password XOR, lagu) dipindah ke lib bersama ../../lib/gdapi.js
//   (dipakai juga searchgd.js, gddaily.js).
// - GDBrowser terverifikasi 403 Cloudflare dari VPS 2026-11-29; boomlings
//   terverifikasi live (download daily + search Bloodbath -> 200).
//   Gambar difficulty-face dari GDBrowser akan gagal diambil (403) -> fallback
//   teks otomatis (sudah ditangani fetchImageBuffer -> null).
// - Rebrand "xorizn-bot"/"Hoshino AI" -> netral. Tanpa API key.
const { gdbLevel, fetchLevelBoomlings, fetchImageBuffer, GDBROWSER_URL, fmtNum, fmtOpt } = require('../../lib/gdapi')

async function fetchLevel (query) {
  try {
    return await gdbLevel(query)
  } catch (e) {
    console.error('[levelgd] GDBrowser gagal, fallback ke boomlings:', e.message)
  }
  return await fetchLevelBoomlings(query)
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
      `📄 *DETAIL LEVEL GEOMETRY DASH* 📄\n\n` +
      `✨ *Cara pakai:*\n` +
      `\`${prefix}levelgd <ID atau nama level>\`\n\n` +
      `💫 *Contoh:*\n` +
      `\`${prefix}levelgd Bloodbath\`\n` +
      `\`${prefix}levelgd 10565740\`\n` +
      `\`${prefix}levelgd daily\``
    )
  }

  await react('⭐')
  try {
    const lvl = await fetchLevel(query)
    if (!lvl || lvl === '-1') {
      await react('❌')
      return m.reply(
        `💔 *Tidak Ditemukan~*\n\n` +
        `> Level \`${query}\` gak ketemu nih~\n` +
        `> Cek lagi ID atau nama levelnya ya~ 💕`
      )
    }

    const songInfo = lvl.customSong && lvl.customSong !== 0
      ? `${lvl.songName || '-'} — ${lvl.songAuthor || '-'} (${lvl.songSize ? lvl.songSize + ' MB' : 'Custom'})`
      : `${lvl.songName || '-'} (Official Song)`

    const caption =
      `🌟 *DETAIL LEVEL GEOMETRY DASH* 🌟\n\n` +
      `🎮 *INFO UTAMA*\n` +
      `┌─────────────────\n` +
      `│ 📛 *Nama:*       ${lvl.name || '-'}\n` +
      `│ 🆔 *ID:*         ${lvl.id ?? '-'}\n` +
      `│ 👤 *Author:*     ${lvl.author || '-'}\n` +
      `│ 🔑 *Author ID:*  ${lvl.authorID ?? '-'}\n` +
      `│ 🎯 *Difficulty:* ${lvl.difficulty || '-'}\n` +
      `│ 📏 *Length:*     ${lvl.length || '-'}\n` +
      `│ 🏷️ *Versi GD:*   ${lvl.gameVersion || '-'}\n` +
      `│ 🔄 *Update ke-:* ${lvl.version ?? '-'}\n` +
      `└─────────────────\n\n` +
      `📊 *STATISTIK*\n` +
      `┌─────────────────\n` +
      `│ ⭐ *Stars:*      ${fmtNum(lvl.stars)}\n` +
      `│ 🔮 *Orbs:*       ${fmtOpt(lvl.orbs)}\n` +
      `│ 💎 *Diamonds:*   ${fmtOpt(lvl.diamonds)}\n` +
      `│ 🪙 *User Coins:* ${fmtNum(lvl.coins)} ${lvl.verifiedCoins ? '✅ Verified' : ''}\n` +
      `│ 📥 *Downloads:*  ${fmtNum(lvl.downloads)}\n` +
      `│ 👍 *Likes:*      ${fmtNum(lvl.disliked ? '-' + fmtNum(Math.abs(lvl.likes)) : lvl.likes)}\n` +
      `│ 🧩 *Objects:*    ${fmtNum(lvl.objects)}${lvl.large ? ' (Large Level)' : ''}\n` +
      `│ 🎨 *Creator Pts:* ${fmtOpt(lvl.cp)}\n` +
      `└─────────────────\n\n` +
      `🏅 *STATUS*\n` +
      `┌─────────────────\n` +
      `│ 🌟 *Featured:*    ${lvl.featured ? '✅ Ya' : '❌ Tidak'}\n` +
      `│ 💫 *Epic:*        ${lvl.epic ? '✅ Ya' : '❌ Tidak'}\n` +
      `│ ⭐ *Rated:*       ${lvl.stars > 0 ? '✅ Ya' : '❌ Belum'}\n` +
      `│ 👥 *Two Player:*  ${lvl.twoPlayer ? '✅ Ya' : '❌ Tidak'}\n` +
      `│ 🔓 *Password:*    ${lvl.password === 0 ? '🔒 Private' : lvl.password === 1 ? '🌐 Free Copy' : `🔑 ${lvl.password}`}\n` +
      (lvl.demonList ? `│ 💀 *Demon List:*  #${lvl.demonList} (Pointercrate)\n` : '') +
      (lvl.copiedID && lvl.copiedID !== 0 ? `│ 📋 *Copy dari ID:* ${lvl.copiedID}\n` : '') +
      `└─────────────────\n\n` +
      `🎵 *LAGU*\n` +
      `┌─────────────────\n` +
      `│ ${songInfo}\n` +
      `└─────────────────\n\n` +
      `📝 *DESKRIPSI*\n` +
      `> ${lvl.description ? lvl.description.slice(0, 200) : 'Tidak ada deskripsi~'}\n\n` +
      `🕐 *Diupload:* ${lvl.uploaded || '-'} lalu\n` +
      `🕑 *Diupdate:* ${lvl.updated || '-'} lalu`

    // Gambar wajah difficulty dari GDBrowser; kalau gagal/diblok, kirim teksnya aja.
    if (lvl.difficultyFace) {
      const faceBuffer = await fetchImageBuffer(`${GDBROWSER_URL}/difficulty/${lvl.difficultyFace}.png`)
      if (faceBuffer) {
        try {
          await conn.sendMessage(m.chat, { image: faceBuffer, caption }, { quoted: m })
          await react('✅')
          return
        } catch (e) {
          console.error('[levelgd] Gagal kirim gambar difficulty:', e.message)
        }
      }
    }

    await m.reply(caption)
    await react('✅')
  } catch (error) {
    console.error('[levelgd] Error:', error.code || '', error.message)
    await react('❌')
    m.reply(
      `💥 *ERROR*\n\n` +
      `> Server Geometry Dash lagi gak bisa diakses~\n\n` +
      `> Maaf ya~ gagal kali ini...\n` +
      `> Coba lagi nanti ya~ 🌸`
    )
  }
}

handler.help = ['levelgd <ID atau nama level>', 'detailgd <ID atau nama level>']
handler.tags = ['search']
handler.command = /^(levelgd|detailgd|gdlevel|infolevel|leve|det|gdle|nfl)$/i
handler.limit = true
handler.cooldown = 10000

module.exports = handler
