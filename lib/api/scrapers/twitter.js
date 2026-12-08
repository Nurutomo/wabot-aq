/**
 * Scraper Twitter/X keyless (tanpa login) lewat api.fxtwitter.com (FixTweet).
 * Terbukti 2026-11-30 dari VPS: HTTP 200, mengembalikan teks, author, dan
 * media (mp4 langsung per varian bitrate + foto). Tanpa API key.
 */
const { getJSON } = require('../http')

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const FX_TIMEOUT_MS = 10000

const TW_URL = /^https?:\/\/(?:www\.|mobile\.)?(?:twitter\.com|x\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)/i

/**
 * Validasi URL tweet.
 * @param {String} value
 * @returns {{user: String, id: String, url: String}}
 */
function parseTwitterUrl(value) {
  const match = TW_URL.exec(String(value == null ? '' : value).trim())
  if (!match) throw new Error('URL Twitter/X tidak valid (contoh: https://x.com/NASA/status/123)')
  return { user: match[1], id: match[2], url: `https://x.com/${match[1]}/status/${match[2]}` }
}

/** Pilih mp4 bitrate tertinggi dari daftar format fxtwitter. */
function bestMp4(formats) {
  const mp4 = (Array.isArray(formats) ? formats : [])
    .filter((f) => f && f.container === 'mp4' && f.url)
  if (!mp4.length) return ''
  mp4.sort((a, b) => (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0))
  return mp4[0].url
}

/** Ubah respons fxtwitter menjadi hasil seragam. */
function normalizeTweet(json) {
  const tweet = json && json.tweet
  if (!tweet) return null
  const media = []
  for (const item of (tweet.media && Array.isArray(tweet.media.all) ? tweet.media.all : [])) {
    if (!item) continue
    if (item.type === 'photo' && item.url) {
      media.push({ type: 'photo', url: item.url, thumbnail: item.thumbnail_url || item.url, width: item.width || 0, height: item.height || 0 })
    } else if ((item.type === 'video' || item.type === 'gif') && item.url) {
      const best = bestMp4(item.formats)
      media.push({ type: item.type, url: best || item.url, thumbnail: item.thumbnail_url || '', width: item.width || 0, height: item.height || 0, duration: item.duration || 0 })
    }
  }
  const author = tweet.author || {}
  return {
    id: String(tweet.id || ''),
    text: tweet.text || '',
    author: author.name || author.screen_name || '',
    authorUrl: author.url || '',
    createdAt: tweet.created_at || '',
    media,
  }
}

/**
 * Ambil media sebuah tweet publik.
 * @param {String} url
 * @returns {Promise<Object>}
 */
async function twitter(url) {
  const target = parseTwitterUrl(url)
  const json = await getJSON(
    `https://api.fxtwitter.com/${target.user}/status/${target.id}`,
    { timeout: FX_TIMEOUT_MS, headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } }
  )
  if (!json || json.code !== 200) {
    throw new Error('Tweet tidak ditemukan (URL salah atau postingan privat/dihapus)')
  }
  const result = normalizeTweet(json)
  if (!result) throw new Error('Tweet tidak ditemukan (respons fxtwitter kosong)')
  if (!result.media.length) throw new Error('Tweet ini tidak berisi foto/video')
  return result
}

module.exports = { twitter, parseTwitterUrl, normalizeTweet, bestMp4, FX_TIMEOUT_MS }
