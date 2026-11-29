// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/stalker/ytvidstalk.js
// — Stage 7 Batch A (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.args/m.prefix, sock, m.react)
//   -> kontrak target wabot-aq: (m, { conn, text, args, usedPrefix, command }),
//   m.reply; react via raw socket (conn.sock), pola Stage 4.
// - Logika scraping halaman watch YouTube (ytInitialPlayerResponse /
//   ytInitialData) dipertahankan utuh; header Cookie CONSENT=YES+1 adalah
//   cookie persetujuan umum YouTube, bukan kredensial akun.
// - Rebrand "xorizn-bot"/"Hoshino AI" -> netral.
// - Tanpa API key. Endpoint: https://www.youtube.com/watch?v=<id> +
//   https://i.ytimg.com/vi/<id>/maxresdefault.jpg — terverifikasi live dari
//   VPS 2026-11-29 (watch HTTP 200, ytInitialPlayerResponse ada, thumbnail
//   maxres 200, 65 KB). YouTube bisa memblokir scraping sewaktu-waktu;
//   kegagalan ditangani sebagai pesan error biasa.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

function extractVideoId (input) {
  const u = String(input || '').trim()
  const patterns = [
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|live\/|embed\/))([\w-]{11})/,
    /^([\w-]{11})$/
  ]
  for (const re of patterns) {
    const m = u.match(re)
    if (m) return m[1]
  }
  return null
}

function extractJsonVar (html, varName) {
  const patterns = [
    new RegExp(`var ${varName}\\s*=\\s*(\\{.+?\\});</script>`, 's'),
    new RegExp(`window\\["${varName}"\\]\\s*=\\s*(\\{.+?\\});`, 's'),
    new RegExp(`${varName}\\s*=\\s*(\\{.+?\\});`, 's')
  ]
  for (const re of patterns) {
    const match = html.match(re)
    if (match) {
      try { return JSON.parse(match[1]) } catch (e) { /* coba pola berikutnya */ }
    }
  }
  return null
}

function deepFind (obj, targetKey, results = [], depth = 0) {
  if (depth > 25 || !obj || typeof obj !== 'object') return results
  for (const key in obj) {
    if (key === targetKey) results.push(obj[key])
    if (typeof obj[key] === 'object') deepFind(obj[key], targetKey, results, depth + 1)
  }
  return results
}

function formatNumber (n) {
  if (n === undefined || n === null) return '-'
  const num = typeof n === 'string' ? parseInt(n.replace(/[^\d]/g, ''), 10) : n
  if (isNaN(num)) return '-'
  return num.toLocaleString('id-ID')
}

async function getThumbnailBuffer (videoId, vd) {
  const thumbs = vd?.thumbnail?.thumbnails || []
  const candidates = [
    `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    thumbs.length ? thumbs[thumbs.length - 1].url.split('?')[0] : null,
    `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  ].filter(Boolean)
  for (const url of candidates) {
    try {
      const r = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 15000,
        headers: { 'User-Agent': UA }
      })
      if (r.data && r.data.length > 2000) return Buffer.from(r.data)
    } catch (e) { /* coba kandidat berikutnya */ }
  }
  return null
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const prefix = usedPrefix || '.'
  const input = Array.isArray(args) ? args[0] : String(text || '').trim().split(/\s+/)[0]

  if (!input) {
    return m.reply(
      `🎬 *YOUTUBE VIDEO STALK* 🎬\n\n` +
      `✨ *Cara pakai:*\n` +
      `\`${prefix}ytvidstalk <url/id video>\`\n\n` +
      `💫 *Contoh:*\n` +
      `\`${prefix}ytvidstalk https://youtu.be/dQw4w9WgXcQ\``
    )
  }

  const videoId = extractVideoId(input)
  if (!videoId) {
    return m.reply(`💔\n> URL/ID video gak valid nih~ 💕`)
  }

  await react('⭐')
  try {
    const res = await axios.get(`https://www.youtube.com/watch?v=${videoId}`, {
      timeout: 30000,
      headers: {
        'User-Agent': UA,
        'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
        Cookie: 'CONSENT=YES+1; SOCS=CAI'
      }
    })

    const html = res.data
    const playerData = extractJsonVar(html, 'ytInitialPlayerResponse')
    const initialData = extractJsonVar(html, 'ytInitialData')

    if (!playerData?.videoDetails) {
      await react('❌')
      return m.reply(
        `💔 *Tidak Ditemukan~*\n\n` +
        `> Video tidak ditemukan / private / kena region-lock~\n` +
        `> Coba video lain ya~ 💕`
      )
    }

    const vd = playerData.videoDetails
    const micro = playerData.microformat?.playerMicroformatRenderer || {}

    const title = vd.title || '-'
    const channelName = vd.author || micro.ownerChannelName || '-'
    const channelId = vd.channelId || micro.externalChannelId || '-'
    const duration = vd.lengthSeconds
      ? `${Math.floor(vd.lengthSeconds / 60)}m ${vd.lengthSeconds % 60}s`
      : '-'
    const viewCount = formatNumber(vd.viewCount || micro.viewCount)
    const publishDate = micro.publishDate || '-'
    const uploadDate = micro.uploadDate || '-'
    const category = micro.category || '-'
    const isLive = vd.isLiveContent ? '🔴 Ya' : '❌ Tidak'
    const isFamilySafe = micro.isFamilySafe !== undefined ? (micro.isFamilySafe ? '✅ Ya' : '❌ Tidak') : '-'
    const keywords = Array.isArray(vd.keywords) ? vd.keywords.slice(0, 8).join(', ') : '-'
    const descRaw = vd.shortDescription || ''
    const desc = descRaw ? descRaw.substring(0, 300).trim() + (descRaw.length > 300 ? '...' : '') : '-'

    let likeCount = '-'
    const likeButtons = deepFind(initialData, 'buttonViewModel')
      .find(b => b?.iconName === 'LIKE' && b?.title)
    if (likeButtons) {
      likeCount = likeButtons.title
    } else {
      const oldLike = deepFind(initialData, 'defaultText')
        .map(t => t?.accessibility?.accessibilityData?.label || t?.simpleText)
        .filter(Boolean)
        .find(t => /like|suka/i.test(t))
      if (oldLike) {
        const numMatch = oldLike.match(/[\d.,]+[KMB]?/)
        if (numMatch) likeCount = numMatch[0]
      }
    }

    let commentCount = '-'
    const panels = initialData?.engagementPanels || []
    const commentPanel = panels.find(p =>
      p?.engagementPanelSectionListRenderer?.panelIdentifier === 'engagement-panel-comments-section'
    )
    const header = commentPanel?.engagementPanelSectionListRenderer?.header
      ?.engagementPanelTitleHeaderRenderer
    if (header?.contextualInfo) {
      const ci = header.contextualInfo
      commentCount = ci.simpleText || (Array.isArray(ci.runs) ? ci.runs.map(r => r.text).join('') : '-')
    } else {
      const commentMatches = deepFind(initialData, 'commentCount')
      if (commentMatches.length) {
        const c = commentMatches[0]
        commentCount = c?.simpleText || (Array.isArray(c?.runs) ? c.runs.map(r => r.text).join('') : '-')
      }
    }

    const caption =
      `🌟 *YOUTUBE — VIDEO STALK* 🌟\n\n` +
      `🎬 *INFO VIDEO*\n` +
      `┌─────────────────\n` +
      `│ 📌 *Judul:*\n│ ${title}\n` +
      `│ 👤 *Channel:*     ${channelName}\n` +
      `│ 🆔 *Channel ID:*  ${channelId}\n` +
      `│ ⏱️ *Durasi:*      ${duration}\n` +
      `│ 👁️ *Views:*       ${viewCount}\n` +
      `│ 👍 *Likes:*       ${likeCount}\n` +
      `│ 💬 *Comments:*    ${commentCount}\n` +
      `│ 📅 *Upload:*      ${uploadDate}\n` +
      `│ 📅 *Publish:*     ${publishDate}\n` +
      `│ 🏷️ *Kategori:*    ${category}\n` +
      `│ 🔴 *Live:*        ${isLive}\n` +
      `│ 👨‍👩‍👧 *Family Safe:* ${isFamilySafe}\n` +
      `└─────────────────\n\n` +
      `🔖 *TAGS*\n` +
      `┌─────────────────\n` +
      `│ ${keywords}\n` +
      `└─────────────────\n\n` +
      `📝 *DESCRIPTION*\n` +
      `┌─────────────────\n` +
      `│ ${desc.replace(/\n/g, '\n│ ')}\n` +
      `└─────────────────`

    const thumb = await getThumbnailBuffer(videoId, vd)
    await react('✅')
    if (thumb) {
      await conn.sendMessage(m.chat, { image: thumb, caption }, { quoted: m })
    } else {
      await m.reply(caption)
    }
  } catch (error) {
    console.error('[ytvidstalk]', error.message || error)
    await react('❌')
    m.reply(
      `💥 *ERROR*\n\n` +
      `> ${error.message || 'Unknown error'}\n\n` +
      `> Maaf ya~ gagal kali ini...\n` +
      `> Coba lagi nanti ya~ 🌸`
    )
  }
}

handler.help = ['ytvidstalk <url/id video>', 'videostalk <url/id video>']
handler.tags = ['search']
handler.command = /^(ytvidstalk|videostalk|stalkvideo|ytvstalk|ytvi|vid|stl|ytvs)$/i
handler.limit = true
handler.cooldown = 10000

module.exports = handler
