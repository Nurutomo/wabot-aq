// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/search/gdleaderboard.js
// — Stage 7 Batch A (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.text, sock.sendTableaurora,
//   m.react) -> kontrak target wabot-aq: (m, { conn, text, args, usedPrefix,
//   command }), m.reply; tabel aurora TIDAK ada di target -> output teks biasa.
// - Alias gdcoins/gdcreators/dll dipertahankan; argumen kategori diambil dari
//   args target (bukan m.text mentah) agar prefix tidak ikut terbaca.
// - Rebrand "xorizn-bot" -> netral (bot ini bukan xorizn-bot).
// - Tanpa API key. Endpoint: https://www.geometrydash.com/data/top-*.json
//   (live, 2026-11-29: HTTP 200, top-stars.json 256 KB, rank 1 MrSpaghetti).
const axios = require('axios')

const ENDPOINTS = {
  stars: 'top-stars.json',
  moons: 'top-moons.json',
  diamonds: 'top-diamonds.json',
  demons: 'top-demons.json',
  usercoins: 'top-user-coins.json',
  gdcoins: 'top-user-coins.json',
  creators: 'top-creators.json'
}

const TITLE_MAP = {
  stars: '⭐ Ranking Stars',
  moons: '🌙 Ranking Moons',
  diamonds: '💎 Ranking Diamonds',
  demons: '😈 Ranking Demons',
  usercoins: '🪙 Ranking User Coins',
  gdcoins: '🪙 Ranking User Coins',
  creators: '🎨 Ranking Creator Points'
}

const CATEGORY_OF_COMMAND = {
  gdleaderboard: 'stars', gdlb: 'stars', gdtop: 'stars',
  gdstars: 'stars', gdmoons: 'moons', gddiamonds: 'diamonds',
  gddemons: 'demons', gdcoins: 'usercoins', gdcreators: 'creators'
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const _ALIASMAP = { 'gdl': 'gdleaderboard', 'gds': 'gdstars', 'gdm': 'gdmoons', 'gddi': 'gddiamonds', 'gdde': 'gddemons', 'gdc': 'gdcoins', 'gdcr': 'gdcreators' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const prefix = usedPrefix || '.'
  const cmd = String(command || 'gdleaderboard').toLowerCase()
  const rawArgs = Array.isArray(args) ? args : String(text || '').trim().split(/\s+/).filter(Boolean)
  // Bila dipanggil via alias kategori (mis. .gdstars), kategori = aliasnya.
  let category = (rawArgs[0] || '').toLowerCase()
  let limitArg = rawArgs[1]
  if (!category && CATEGORY_OF_COMMAND[cmd]) category = CATEGORY_OF_COMMAND[cmd]
  if (!category) category = 'stars'
  // .gdstars 10 -> arg pertama adalah angka, kategori tetap dari alias.
  if (/^\d+$/.test(category) && CATEGORY_OF_COMMAND[cmd]) {
    limitArg = category
    category = CATEGORY_OF_COMMAND[cmd]
  }

  if (['help', 'format', 'info'].includes(category)) {
    return m.reply(
      `💖✨ GEOMETRY DASH • LEADERBOARD ✨💖\n\n` +
      `📖 FORMAT:\n${prefix}gdleaderboard [kategori] [jumlah]\n\n` +
      `📂 KATEGORI:\n⭐ stars | 🌙 moons | 💎 diamonds\n😈 demons | 🪙 usercoins | 🎨 creators\n\n` +
      `💡 CONTOH:\n• ${prefix}gdleaderboard stars\n• ${prefix}gdleaderboard stars 10\n• ${prefix}gdleaderboard demons 5\n• ${prefix}gdstars 10\n\n` +
      `⚙️ LIMIT: Minimal 3 • Maksimal 20 player`
    )
  }

  let limit = Number(limitArg)
  if (isNaN(limit)) limit = 5
  if (limit < 3) limit = 3
  if (limit > 20) limit = 20

  const file = ENDPOINTS[category]
  if (!file) {
    return m.reply(
      `💔 *KATEGORI TIDAK DIKENAL*\n\n` +
      `Yang tersedia:\n⭐ stars | 🌙 moons | 💎 diamonds\n😈 demons | 🪙 usercoins | 🎨 creators\n\n` +
      `💫 Coba lagi ya~`
    )
  }

  try {
    const { data } = await axios.get(`https://www.geometrydash.com/data/${file}`, { timeout: 30000 })
    if (!Array.isArray(data)) throw new Error('Data dari server tidak valid')

    const title = TITLE_MAP[category] || 'Leaderboard'
    const format = v => Number(v ?? 0).toLocaleString()
    const shown = data.slice(0, Math.min(limit, data.length))
    const top = data[0]

    let txt =
      `💖✨ GEOMETRY DASH • LEADERBOARD ✨💖\n\n` +
      `📊 Kategori : ${title}\n` +
      `🌍 Status   : Ranking Global Resmi\n` +
      `📦 Total    : ${data.length.toLocaleString()} pemain\n` +
      `📋 Tampil   : Top ${shown.length}\n\n` +
      `━━━━━━━━━━━━━━\n`
    shown.forEach((p, i) => {
      txt += `#${p.globalRank || i + 1} 💖 ${p.userName || 'Tidak Diketahui'}\n` +
        `   ⭐ ${format(p.stars)} | 🌙 ${format(p.moons)} | 💎 ${format(p.diamonds)} | 😈 ${format(p.demons)} | 🪙 ${format(p.userCoins)} | 🎨 ${format(p.creatorScore)}\n`
    })
    txt +=
      `━━━━━━━━━━━━━━\n` +
      `👑 PEMAIN TERATAS: ${top?.userName || 'Tidak diketahui'} (⭐ ${format(top?.stars ?? 0)})\n\n` +
      `✨ Data langsung dari server Geometry Dash ✨`

    return m.reply(txt)
  } catch (error) {
    console.error('[gdleaderboard]', error.message || error)
    return m.reply(
      `💔✨ TERJADI KESALAHAN ✨💔\n\n` +
      `📛 Error: ${error.message}\n\n` +
      `🌸 Kemungkinan:\n• Server lagi sibuk\n• Internet lambat\n• API Geometry Dash error\n\n` +
      `💫 Coba lagi nanti ya~`
    )
  }
}

handler.help = ['gdleaderboard [kategori] [jumlah]', 'gdstars [jumlah]', 'gdmoons [jumlah]', 'gddiamonds [jumlah]', 'gddemons [jumlah]', 'gdcoins [jumlah]', 'gdcreators [jumlah]']
handler.tags = ['search']
handler.command = /^(gdleaderboard|gdlb|gdtop|gdstars|gdmoons|gddiamonds|gddemons|gdcoins|gdcreators|gdl|gds|gdm|gddi|gdde|gdc|gdcr)$/i
handler.limit = true
handler.cooldown = 5000

module.exports = handler
