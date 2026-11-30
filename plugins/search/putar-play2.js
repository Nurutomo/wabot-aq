// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/search/putar-play2.js -> plugins/search/putar-play2.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] putar-play2 — xorizn-bot src/engine/zenith/plugins/search/putar-play2.js (ISC).
// Adaptasi dari sumber:
// - '__dirname' tidak ada di ESM -> 'fileURLToPath(import.meta.url)'.
// - 'getkey()' sumber memanggil cnv.cx tanpa query -> 400; diperbaiki dengan
//   query 'link' (terverifikasi 200 dari VPS).
// - 'config' sumber (xorizn) hanya dipakai untuk vcard quoted palsu -> dibuang
//   beserta quoted palsu itu; kirim sebagai dokumen via 'conn.sendFile'.
// - 'exec' shell (interpolasi path) -> 'execFile' dengan array argumen.
// - 'm.react' tidak ada di target -> helper reaksi via raw sock.
const axios = require('axios');
const { execFile } = require('child_process');
;
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const sharp = require('sharp');
const execAsync = promisify(execFile)

const qualityvideo = ['144', '240', '360', '720', '1080']
const qualityaudio = ['128', '320']

const headers = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36',
  'Accept': '*/*',
  'Accept-Language': 'id-ID,id;q=0.9,en-AU;q=0.8,en;q=0.7,en-US;q=0.6',
  'Content-Type': 'application/x-www-form-urlencoded',
  'sec-ch-ua': '"Chromium";v="139", "Not;A=Brand";v="99"',
  'sec-ch-ua-mobile': '?1',
  'sec-ch-ua-platform': '"Android"',
  'Origin': 'https://iframe.y2meta-uk.com',
  'Referer': 'https://iframe.y2meta-uk.com/'
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

function ekstrakid(url) {
  const p = [
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /watch\?v=([a-zA-Z0-9_-]{11})/,
    /shorts\/([a-zA-Z0-9_-]{11})/,
    /live\/([a-zA-Z0-9_-]{11})/,
    /embed\/([a-zA-Z0-9_-]{11})/
  ]
  for (const r of p) {
    const m = url.match(r)
    if (m) return m[1]
  }
  throw new Error('invalid yt url')
}

async function search(query) {
  const r = await axios.get(`https://wwd.mp3juice.blog/search.php?q=${encodeURIComponent(query)}`,
    { headers })

  if (!r.data?.items?.length) throw new Error('no search result')
  return r.data.items[0].id
}

async function metadata(videoId) {
  const r = await axios.get(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`)

  return {
    title: r.data.title,
    author: r.data.author_name,
    thumbnail: `https://i.ytimg.com/vi/${videoId}/0.jpg`
  }
}

async function getkey(id) {
  // Endpoint cnv.cx saat ini menuntut query 'link' (tanpa itu 400
  // "Query parameter 'link' is required") — sumber memanggil tanpa query.
  const r = await axios.get('https://cnv.cx/v2/sanity/key?link=' + encodeURIComponent(`https://youtu.be/${id}`), { headers })
  return r.data.key
}

async function createjob(id, format, quality) {
  const key = await getkey(id)
  const isVideo = format === 'mp4'
  const q = String(quality || (isVideo ? '720' : '320'))

  const audio = isVideo
    ? 128
    : qualityaudio.includes(q) ? q : '320'

  const video = isVideo
    ? qualityvideo.includes(q) ? q : '720'
    : 720

  const r = await axios.post('https://cnv.cx/v2/converter',
    new URLSearchParams({
      link: `https://youtu.be/${id}`,
      format,
      audioBitrate: String(audio),
      videoQuality: String(video),
      filenameStyle: 'pretty',
      vCodec: 'h264'
    }).toString(),
    { headers: { ...headers, key } }
  )

  return r.data
}

async function getJob(jobId) {
  const r = await axios.get(`https://cnv.cx/v2/status/${jobId}`, { headers })
  return r.data
}

async function poll(jobId, id, format, quality, meta) {
  for (let i = 0; i < 30; i++) {
    await sleep(2000)
    const s = await getJob(jobId)

    if (s.status === 'completed' && s.url) {
      return {
        id,
        title: meta.title,
        author: meta.author,
        thumbnail: meta.thumbnail,
        format,
        quality: String(quality || (format === 'mp4' ? '720' : '320')),
        download: s.url,
        filename: s.filename
      }
    }

    if (s.status === 'error') throw new Error(s.message)
  }
}

async function y2mate(input, format = 'mp3', quality = null) {
  const isUrl = /youtu\.be|youtube\.com/.test(input)
  const id = isUrl ? ekstrakid(input) : await search(input)

  const meta = await metadata(id)
  const job = await createjob(id, format, quality)

  if (job.status === 'tunnel' && job.url) {
    return {
      id,
      title: meta.title,
      author: meta.author,
      thumbnail: meta.thumbnail,
      format,
      quality: String(quality || (format === 'mp4' ? '720' : '320')),
      download: job.url,
      filename: job.filename
    }
  }

  if (job.status === 'processing') {
    return poll(job.jobId, id, format, quality, meta)
  }
}

const pluginConfig = {
    name: "putar-play2",
    alias: ["putar-play2", "ptrp"],
    category: "search",
    description: "Putar musik dari YouTube (Siputzx API)",
    usage: ".putar-play2 <query>",
    example: ".putar-play2 komang",
    cooldown: 15,
    energi: 1,
    isEnabled: true
}

async function handler(m, { sock, conn }) {
  const react = async (emoji) => {
    try {
      const raw = (sock && sock.sock) || sock
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }

    const query = m.text?.trim()
    if (!query) return m.reply(`🎵 *putar-play2*\n\n> Contoh:\n\`${m.prefix}putar-play2 https://youtube.com/watch?v=Lmelm-s_PII\``)

    await react("🎧")

    try {
        const result = await y2mate(query, 'mp3', 128)
        // Host unduhan (yt-dl.click) menolak tanpa header (403) — terverifikasi
        // probe: dengan UA + Referer y2meta mengembalikan 200.
        const response = await axios.get(result.download, {
            responseType: 'arraybuffer',
            headers
        })
        const tempDir = path.join(process.cwd(), 'temp')
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true })
        const inputFile = path.join(tempDir, `${Date.now()}_input.webm`)
        const outputFile = path.join(tempDir, `${Date.now()}_output.mp3`)
        fs.writeFileSync(inputFile, response.data)
        
        await execAsync('ffmpeg', ['-y', '-i', inputFile, '-vn', '-ar', '44100', '-ac', '2', '-b:a', '192k', '-f', 'mp3', outputFile])
        await conn.sendFile(m.chat, fs.readFileSync(outputFile), result.filename || 'audio.mp3', result.title, m, { mimetype: 'audio/mpeg' })
        await react("✅")
        fs.unlinkSync(outputFile)
        fs.unlinkSync(inputFile)

    } catch (err) {
        console.error('[putar-play2]', err)
        await react("❌")
        m.reply(`❌ *Error*: ${err.message || err}`)
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
