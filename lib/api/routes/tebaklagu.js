const express = require('express')
const { search, resolveTrack, trackStreams, parsePlaylist } = require('../scrapers/soundcloud')
const { request } = require('../http')
const { pick } = require('../data/tebaklagu')
const { asyncHandler, requireParam, callUpstream } = require('../errors')

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const CLIP_SEGMENTS = 4 // ~30-40 detik awal lagu, cukup untuk menebak
const SEGMENT_TIMEOUT_MS = 8000

/**
 * Bersihkan judul SoundCloud supaya bisa ditebak:
 * - buang awalan nama uploader ("Coldplay - Yellow" -> "Yellow")
 * - buang awalan nama artis dari kata kunci pencarian
 *   ("DEWA 19 - Kangen" + query "Dewa 19 Kangen" -> "Kangen")
 * - buang embel-embel dalam kurung/siku (Official Video, Lyrics, Full Album, dsb.)
 * - buang ekor "- Official ..." / "- Lyrics ..." dan akhiran file (.mp3, .m4a)
 *   — judul mentah SoundCloud sering berupa nama file, mis.
 *   "Wali - Cari Jodoh (Full Album).mp3" -> "Cari Jodoh".
 * @param {String} title judul mentah SoundCloud
 * @param {String} username nama uploader (biasanya artis)
 * @param {String} query kata kunci pencarian yang dipakai
 * @returns {String} judul bersih
 */
function cleanTitle(title, username, query = '') {
  let out = String(title || '').trim()
  if (username) {
    const prefix = new RegExp(`^${username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*-\\s*`, 'i')
    out = out.replace(prefix, '')
  }
  // Awalan artis dari query: 1-3 kata pertama query yang cocok dengan awal
  // judul, diikuti ' - '. Contoh: query 'Dewa 19 Kangen' + 'DEWA 19 - Kangen'.
  const qWords = String(query || '').toLowerCase().split(/\s+/).filter(Boolean)
  if (qWords.length >= 2) {
    const lower = out.toLowerCase()
    for (let k = Math.min(3, qWords.length - 1); k >= 1; k--) {
      const head = qWords.slice(0, k).join(' ')
      if (lower.startsWith(head + ' - ') || lower.startsWith(head + ' – ')) {
        out = out.slice(head.length + 3).trim()
        break
      }
    }
  }
  out = out
    .replace(/\s*[\(\[][^\)\]]*(official|lyric|lirik|music video|audio|hq|slowed|reverb|remix|remaster|full album|album)[^\)\]]*[\)\]]/gi, '')
    .replace(/\s*-\s*(official|lyric|lirik|music video|audio)\b.*$/i, '')
    .replace(/\s*\.(mp3|m4a|flac|wav)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  return out || String(title || '').trim()
}

/**
 * Tebak lagu dari SoundCloud (scraper lokal yang sudah jalan).
 * Plugin game/tebaklagu.js memanggil /game/tebaklagu/?id=<spotify-id> dan
 * memakai result.judul + result.preview (URL audio yang dikirim via sendFile).
 * Parameter id diabaikan — bank lagu lokal (lib/api/data/tebaklagu.js)
 * dipakai sebagai ganti playlist Spotify xteam yang sudah mati.
 * preview: URL mp3 progressive bila ada; bila tidak, URL klip lokal
 * /game/tebaklagu/clip (4 segmen awal HLS digabung jadi m4a).
 * path: /game/tebaklagu
 */
module.exports = {
  name: 'tebaklagu',
  path: '/game/tebaklagu',
  cleanTitle,
  createRouter() {
    const router = express.Router()

    router.get('/', asyncHandler(async (req, res) => {
      const query = pick()
      const found = await callUpstream(
        'Gagal mencari lagu untuk tebak lagu',
        () => search(query, { limit: 3, withStreams: false })
      )
      const track = (found.tracks || []).find((t) => t && t.permalink)
      if (!track) throw new Error('Lagu tidak ditemukan di SoundCloud untuk: ' + query)
      const username = track.user || ''
      const judul = cleanTitle(track.title, username, query)

      let preview = ''
      try {
        // Track hasil search sudah dinormalisasi (tanpa media mentah),
        // jadi resolve ulang untuk mendapat daftar transcoding.
        const raw = await resolveTrack(track.permalink)
        const streams = await trackStreams(raw)
        const progressive = streams.find(
          (s) => s && s.protocol === 'progressive' && /audio\/(mpeg|mp3)/i.test(s.mime_type || '') && s.url
        )
        if (progressive) preview = progressive.url
      } catch {
        // Gagal ambil stream — jatuh ke klip lokal di bawah
      }
      if (!preview) {
        const base = `${req.protocol}://${req.get('host')}`
        preview = `${base}/game/tebaklagu/clip?url=${encodeURIComponent(track.permalink)}`
      }

      res.json({
        status: true,
        result: {
          judul,
          preview,
          artist: username,
          title: track.title || '',
          query,
        },
      })
    }))

    // Klip awal lagu (4 segmen HLS pertama digabung) sebagai audio m4a.
    router.get('/clip', asyncHandler(async (req, res) => {
      const url = requireParam(req.query.url, 'url')
      const audio = await callUpstream('Gagal membuat klip lagu', async () => {
        const track = await resolveTrack(url)
        const streams = await trackStreams(track)
        const stream = streams.find((s) => s && /mp4/i.test(s.mime_type || '')) || streams[0]
        if (!stream) throw new Error('Stream audio tidak tersedia untuk lagu ini')
        const playlist = await (await request(stream.url, { timeout: SEGMENT_TIMEOUT_MS, headers: { 'User-Agent': USER_AGENT } })).text()
        const { init, segments } = parsePlaylist(playlist, stream.url)
        const take = segments.slice(0, CLIP_SEGMENTS)
        if (!take.length) throw new Error('Playlist audio kosong')
        const fetchBuf = async (u) => Buffer.from(await (await request(u, { timeout: SEGMENT_TIMEOUT_MS, headers: { 'User-Agent': USER_AGENT } })).arrayBuffer())
        const parts = await Promise.all([
          ...(init ? [fetchBuf(init)] : []),
          ...take.map(fetchBuf),
        ])
        return { buffer: Buffer.concat(parts), mime: stream.mime_type || 'audio/mp4' }
      })
      res.setHeader('Content-Type', audio.mime)
      res.setHeader('Content-Disposition', 'attachment; filename="tebaklagu-clip.m4a"')
      res.send(audio.buffer)
    }))

    return router
  },
}
