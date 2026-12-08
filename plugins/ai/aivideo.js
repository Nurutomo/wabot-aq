// Adaptasi dari xorizn-bot (ISC) src/plugins/ai/aivideo.js — Stage 6 (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.reply/m.react, sock dari context)
//   -> kontrak target wabot-aq: (m, { conn, text, usedPrefix, command }), m.reply.
// - m.react tidak ada di target -> helper react via raw socket (conn.sock), pola Stage 4.
// - Edit pesan status (`edit: msg.key`) diganti pesan baru: edit via LegacyClient
//   tidak dijamin jalan di target, dan pesan status baru lebih aman.
// - Video hasil dikirim via raw socket (sock.sendMessage), pola ssdl.js Stage 4.
// - Log console yang berisik dipangkas (hanya error + info penting).
// - Tanpa API key. Endpoint: https://www.freeaivideos.org/api/video_generation
//   (live, 2026-11-29: POST generate -> {"request_id":771}, HTTP 200).
// - CATATAN: satu generate bisa makan waktu 5-10 menit (poll maks. 10 menit) dan
//   hasil unduhan maks. 100MB. Limit handler diset 5 (biaya limit lebih besar).
const axios = require('axios')
const FormData = require('form-data')

// =======================
// API CONFIG
// =======================
const freevideo = {
  api: {
    base: 'https://www.freeaivideos.org',
    endpoint: {
      generate: '/api/video_generation',
      request: (id) => '?request_id=' + id + '&prompt='
    }
  },

  headers: {
    'user-agent': 'NB Android/1.0.0',
    origin: 'https://www.freeaivideos.org',
    referer: 'https://www.freeaivideos.org/',
    accept: '*/*'
  },

  async loadImage(input) {
    if (!input) {
      return { ok: true, buffer: null, mime: null }
    }

    if (Buffer.isBuffer(input)) {
      return { ok: true, buffer: input, mime: 'image/jpeg' }
    }

    if (typeof input === 'string' && /^https?:\/\//i.test(input)) {
      try {
        const res = await axios.get(input, { responseType: 'arraybuffer' })
        return { ok: true, buffer: Buffer.from(res.data), mime: res.headers['content-type'] || 'image/jpeg' }
      } catch {
        return { ok: false, error: 'URL gambar tidak valid' }
      }
    }

    return { ok: false, error: 'Input gambar tidak valid' }
  },

  async generate({ prompt, image = null }) {
    if (!prompt && !image) {
      return { success: false, error: 'Prompt atau gambar diperlukan' }
    }

    const img = await this.loadImage(image)
    if (!img.ok) {
      return { success: false, error: img.error }
    }

    const form = new FormData()
    form.append('prompt', prompt || '')
    if (img.buffer) {
      form.append('initialFrame', img.buffer, { filename: 'image.jpg', contentType: img.mime })
    }

    try {
      const res = await axios.post(
        this.api.base + this.api.endpoint.generate,
        form,
        { headers: { ...this.headers, ...form.getHeaders() }, timeout: 60000 }
      )

      const requestId = res.data && res.data.request_id
      if (!requestId) {
        return { success: false, error: 'Gagal mendapatkan request ID' }
      }

      return { success: true, request_id: requestId }
    } catch (err) {
      return {
        success: false,
        error: (err.response && err.response.data && err.response.data.error) || err.message || 'Terjadi kesalahan'
      }
    }
  },

  async poll(requestId, timeoutMs = 10 * 60 * 1000) {
    const query = this.api.endpoint.request(requestId)
    const url = this.api.base + this.api.endpoint.generate + query
    const startTime = Date.now()
    const interval = 3000

    return new Promise((resolve) => {
      const loop = async () => {
        if (Date.now() - startTime >= timeoutMs) {
          return resolve({ success: false, error: 'Timeout: Video generation terlalu lama' })
        }

        try {
          const res = await axios.get(url, { headers: this.headers })
          const data = res.data || {}

          if (data.video_url) {
            // Jeda propagasi: API sudah menandai job selesai, tapi file-nya
            // sering belum ke-propagate ke storage/CDN.
            await new Promise((r) => setTimeout(r, 8000))
            return resolve({ success: true, data })
          }
        } catch {}

        setTimeout(loop, interval)
      }

      loop()
    })
  },

  async downloadVideo(url, maxRetry = 15) {
    for (let attempt = 1; attempt <= maxRetry; attempt++) {
      try {
        const res = await axios.get(url, {
          responseType: 'arraybuffer',
          timeout: 120000,
          maxContentLength: 100 * 1024 * 1024,
          maxBodyLength: 100 * 1024 * 1024,
          headers: { ...this.headers, accept: 'video/webm,video/mp4,video/*,*/*' },
          validateStatus: () => true
        })

        const buffer = Buffer.from(res.data)
        const contentType = String(res.headers['content-type'] || '').toLowerCase()

        // FILE BELUM TERSEDIA
        if (res.status === 404 || contentType.includes('application/json')) {
          let message = ''
          try {
            const json = JSON.parse(buffer.toString('utf8'))
            message = json.detail || json.error || json.message || ''
          } catch {}

          if (attempt < maxRetry) {
            await new Promise((resolve) => setTimeout(resolve, 8000))
            continue
          }

          return { success: false, error: message || 'File video tidak ditemukan di server' }
        }

        // HTTP ERROR
        if (res.status < 200 || res.status >= 300) {
          throw new Error('HTTP ' + res.status)
        }

        if (!buffer.length) {
          throw new Error('File video kosong')
        }

        // DETEKSI FORMAT
        const isWebm = buffer.length >= 4 && buffer[0] === 0x1A && buffer[1] === 0x45 && buffer[2] === 0xDF && buffer[3] === 0xA3
        const isMp4 = buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp'

        if (!contentType.includes('video') && !contentType.includes('octet-stream') && !isWebm && !isMp4) {
          throw new Error('File bukan video. Content-Type: ' + (contentType || 'unknown'))
        }

        return { success: true, buffer, mimetype: isWebm ? 'video/webm' : 'video/mp4' }
      } catch (err) {
        console.error('[AIVIDEO DOWNLOAD ERROR] Percobaan ' + attempt + ':', err.message)
        if (attempt < maxRetry) {
          await new Promise((resolve) => setTimeout(resolve, 8000))
          continue
        }

        return { success: false, error: err.message || 'Gagal download video' }
      }
    }

    return { success: false, error: 'Gagal mengambil video' }
  }
}

// =======================
// HANDLER
// =======================
let handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const prefix = usedPrefix || '.'
  const cmd = command || 'aivideo'
  const input = String(text || '').trim()

  // Gambar bisa dari pesan sendiri (image + caption) atau dari reply
  let imageBuffer = null
  let mime = ''
  if (m.isMedia && m.msg && m.msg.mimetype && String(m.msg.mimetype).startsWith('image/')) {
    mime = m.msg.mimetype
  } else if (m.quoted && m.quoted.mimetype && String(m.quoted.mimetype).startsWith('image/')) {
    mime = m.quoted.mimetype
  }

  // =======================
  // VALIDASI INPUT
  // =======================
  if (!input && !mime.startsWith('image/')) {
    return m.reply(
      '🎬 *AI VIDEO GENERATOR*\n\n' +
      'AI bakal bikinin video dari prompt atau gambarmu! Kasih tahu maunya apa ya~ 🌸\n\n' +
      '📌 *Contoh Penggunaan:*\n' +
      '• ' + prefix + cmd + ' anime girl dancing\n' +
      '• ' + prefix + cmd + ' cinematic city at night\n' +
      '• ' + prefix + cmd + ' cyberpunk japan\n' +
      '• Reply gambar + ' + prefix + cmd + ' make it animated\n\n' +
      '🖼️ *Mode Tersedia:*\n' +
      '• Text → Generate video dari prompt\n' +
      '• Image → Animate gambar\n' +
      '• Image + Text → Animate dengan style custom\n\n' +
      '⏱️ Proses bisa 5-10 menit, sabar ya~'
    )
  }

  // =======================
  // DOWNLOAD IMAGE
  // =======================
  if (mime.startsWith('image/')) {
    try {
      if (m.isMedia && m.msg && m.msg.mimetype && String(m.msg.mimetype).startsWith('image/')) {
        imageBuffer = await m.download()
      } else {
        imageBuffer = await m.quoted.download()
      }
    } catch {
      return m.reply('❌ *Ara ara~*\n\n> AI gagal download gambarnya nih... coba lagi ya~ 🥺')
    }
  }

  const prompt = input || 'animate this image'

  await react('🎬')

  // =======================
  // LOADING
  // =======================
  await m.reply(
    '🎬 *AI VIDEO GENERATOR*\n\n' +
    '📝 *Prompt:*\n' +
    '> ' + prompt + '\n\n' +
    (imageBuffer ? '🖼️ *Mode:* Image Animation\n' : '') +
    '⏳ AI lagi kirim request video-nya~ tunggu ya! ✨'
  )

  // =======================
  // GENERATE
  // =======================
  const generateResult = await freevideo.generate({ prompt, image: imageBuffer })

  if (!generateResult.success) {
    await react('❌')
    return m.reply('❌ *Gomen ne~* ✦\n\n> ' + generateResult.error + '\n\n_Coba lagi nanti ya~ 🌸_')
  }

  // =======================
  // UPDATE STATUS
  // =======================
  await m.reply(
    '🎬 *AI VIDEO GENERATOR*\n\n' +
    '📝 *Prompt:*\n' +
    '> ' + prompt + '\n\n' +
    (imageBuffer ? '🖼️ *Initial Frame: Yes*\n' : '') +
    '🆔 *Request ID:*\n' +
    '> ' + generateResult.request_id + '\n\n' +
    '⏳ AI lagi bikin videonya~\n' +
    '⏱️ Estimasi: 5 - 10 menit\n\n' +
    '_Sabar ya, hasilnya pasti bersinar! 🌸_'
  )

  // =======================
  // POLLING
  // =======================
  const result = await freevideo.poll(generateResult.request_id)

  if (!result.success) {
    await react('❌')
    return m.reply('❌ *Gomen ne~* ✦\n\n> ' + result.error + '\n\n_Coba lagi nanti ya~ 🌸_')
  }

  // =======================
  // SUCCESS
  // =======================
  await react('⬇️')

  const videoFile = await freevideo.downloadVideo(result.data.video_url)

  if (!videoFile.success) {
    await react('❌')
    return m.reply(
      '❌ *Ara ara~*\n\n' +
      '> AI gagal ngambil file videonya nih...\n' +
      '> ' + videoFile.error + '\n\n' +
      '_Coba lagi nanti ya~ 🥺_'
    )
  }

  console.log('[AIVIDEO] Video size:', videoFile.buffer.length, 'bytes')

  await react('✅')

  const caption =
    '🎬 *ᴠɪᴅᴇᴏ ᴀɪ sᴇʟᴇsᴀɪ* 🌸\n\n' +
    '✨ Video AI-nya udah jadi! ⭐\n\n' +
    '📝 *Prompt:*\n' +
    '> ' + prompt + '\n\n' +
    (imageBuffer ? '🖼️ *Initial Frame:* Yes\n' : '') +
    '💖 Powered By FreeAIVideos'

  await sock.sendMessage(
    m.chat,
    {
      video: videoFile.buffer,
      mimetype: videoFile.mimetype,
      fileName: 'aivideo-' + generateResult.request_id + '.' + (videoFile.mimetype === 'video/webm' ? 'webm' : 'mp4'),
      caption
    },
    { quoted: m }
  )
}

handler.help = ['aivideo <prompt>']
handler.tags = ['ai']
handler.command = /^(aivideo|freevideo|genvideo|aiv|fr|ge)$/i
handler.cooldown = 15000
handler.limit = 5

module.exports = handler
module.exports.freevideo = freevideo
