// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/stalker/gddaily.js
// — Stage 7 Batch A (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.command, sock.sendMessage,
//   m.react) -> kontrak target wabot-aq: (m, { conn, text, args, usedPrefix,
//   command }), m.reply; react via raw socket (conn.sock), pola Stage 4.
// - Sumber data: GDBrowser (https://gdbrowser.com/api/level/daily|weekly|event)
//   TERVERIFIKASI 403 Cloudflare dari VPS 2026-11-29 -> tetap dicoba dulu,
//   fallback ke server resmi GD via lib bersama ../../lib/gdapi.js
//   (downloadGJLevel22 levelID -1 daily / -2 weekly; terverifikasi live).
//   Event TIDAK punya padanan boomlings -> bila GDBrowser gagal, balas pesan
//   jelas bahwa event tidak tersedia saat ini.
// - Rebrand "xorizn-bot"/"Hoshino AI" -> netral. Tanpa API key.
const { gdbDaily, fetchLevelBoomlings, fetchImageBuffer, GDBROWSER_URL } = require('../../lib/gdapi')

const DIFFICULTY_EMOJI = {
  Auto: '🔵', Easy: '🟢', Normal: '🟡', Hard: '🟠', Harder: '🔴', Insane: '🟣',
  'Easy Demon': '😈', 'Medium Demon': '😈', 'Hard Demon': '👿', 'Insane Demon': '💀',
  'Extreme Demon': '☠️', Demon: '😈', NA: '⬜'
}

const LENGTH_LABEL = { Tiny: 'Tiny', Short: 'Short', Medium: 'Medium', Long: 'Long', XL: 'XL', Platformer: 'Platformer' }

function buildLevelCaption (data, type) {
  const typeEmoji = type === 'daily' ? '📅' : type === 'weekly' ? '📆' : '🎉'
  const typeLabel = type === 'daily' ? 'DAILY' : type === 'weekly' ? 'WEEKLY' : 'EVENT'
  const diffEmoji = DIFFICULTY_EMOJI[data.difficulty] || '⬜'
  const lengthLabel = LENGTH_LABEL[data.length] || data.length || '-'
  return (
    `🌟 *GEOMETRY DASH — LEVEL ${typeLabel}* 🌟\n\n` +
    `${typeEmoji} *Level ${typeLabel} Hari Ini*\n` +
    `┌─────────────────\n` +
    `│ 🎮 *Nama:*       ${data.name || '-'}\n` +
    `│ 👤 *Creator:*    ${data.author || '-'}\n` +
    `│ 🆔 *Level ID:*   ${data.id || '-'}\n` +
    `│ ${diffEmoji} *Difficulty:* ${data.difficulty || '-'}\n` +
    `│ ⭐ *Stars:*      ${data.stars || '0'}\n` +
    `│ 🪙 *Coins:*      ${data.coins || '0'} ${data.verifiedCoins ? '✅' : ''}\n` +
    `│ 📏 *Length:*     ${lengthLabel}\n` +
    `│ ⬇️ *Downloads:*  ${Number(data.downloads || 0).toLocaleString('id-ID')}\n` +
    `│ ❤️ *Likes:*      ${Number(data.likes || 0).toLocaleString('id-ID')}\n` +
    `│ 🎵 *Song:*       ${data.songName || '-'}\n` +
    `│ 🎤 *Artist:*     ${data.songAuthor || '-'}\n` +
    `│ 🏛️ *Objects:*    ${Number(data.objects || 0).toLocaleString('id-ID')}\n` +
    (data.demonList ? `│ 👹 *Demon List:* #${data.demonList}\n` : '') +
    `└─────────────────`
  )
}

async function fetchLevel (type) {
  try {
    return await gdbDaily(type)
  } catch (e) {
    console.error('[gddaily] GDBrowser gagal, fallback ke boomlings:', e.message)
  }
  // Event tidak tersedia di server resmi GD.
  if (type === 'event') throw new Error('Level event hanya tersedia lewat GDBrowser yang saat ini diblokir (Cloudflare). Coba .gddaily atau .gdweekly.')
  const lvl = await fetchLevelBoomlings(type)
  if (!lvl) throw new Error('Level tidak ditemukan')
  return lvl
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const _ALIASMAP = { 'gdd': 'gddaily', 'gdw': 'gdweekly', 'gde': 'gdevent', 'dai': 'dailygd', 'we': 'weeklygd' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const cmd = String(command || 'gddaily').toLowerCase()
  let type = 'daily'
  if (cmd === 'gdweekly' || cmd === 'weeklygd') type = 'weekly'
  else if (cmd === 'gdevent') type = 'event'

  await react('⭐')
  try {
    const data = await fetchLevel(type)
    const caption = buildLevelCaption(data, type)
    const thumbUrl = data.id ? `${GDBROWSER_URL}/assets/levels/${data.id}.png` : null
    if (thumbUrl) {
      const buf = await fetchImageBuffer(thumbUrl)
      if (buf) {
        try {
          await conn.sendMessage(m.chat, { image: buf, caption }, { quoted: m })
          await react('✅')
          return
        } catch {}
      }
    }
    await m.reply(caption)
    await react('✅')
  } catch (err) {
    console.error('[gddaily]', err.message || err)
    await react('❌')
    m.reply(
      `💥 *ERROR*\n\n` +
      `> ${err?.message || 'Unknown error'}\n\n` +
      `> Maaf ya~ gagal kali ini...\n` +
      `> Coba lagi nanti ya~ 🌸`
    )
  }
}

handler.help = ['gddaily', 'gdweekly', 'gdevent']
handler.tags = ['search']
handler.command = /^(gddaily|gdweekly|gdevent|dailygd|weeklygd|gdd|gdw|gde|dai|we)$/i
handler.limit = true
handler.cooldown = 10000

module.exports = handler
