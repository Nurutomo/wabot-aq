// Sumber: xorizn-bot (ISC) — src/engine/aurora/plugins/download/ttmp3.js
//   (diakses lewat shim src/plugins/downloader/ttmp3-2.js)
// Lisensi: ISC — lihat LICENSE di repo sumber.
// Diadaptasi ke wabot-aq (CommonJS, kontrak handler target) pada 2026-11-28.
// Perubahan dari sumber:
//   - queueFFmpeg (string shell) diganti execFile ffmpeg dengan array argumen
//     (pola yang dipakai target, mis. plugins/sticker/audiosticker.js);
//     file sementara memakai os.tmpdir() seperti target.
//   - m.react/m.reply sumber diganti helper react via raw socket (conn.sock)
//     seperti plugins/downloader/tiktok.js; m.reply target sudah tersedia.
//   - cooldown 10 detik sumber dipetakan ke handler.cooldown (ms, didukung handler.js).
//   - Endpoint api-faa.my.id tercatat live-gated (403 di root) saat audit;
//     endpoint spesifik /faa/tiktok belum terverifikasi hidup — bila gagal,
//     plugin melempar pesan error apa adanya.
// Perilaku: unduh video TikTok lalu ekstrak audionya ke MP3 dan kirim sebagai audio.
const axios = require('axios')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const fs = require('fs')
const os = require('os')
const path = require('path')

const execFileAsync = promisify(execFile)

async function fetchTikTok(url) {
  const { data } = await axios.get(
    `https://api-faa.my.id/faa/tiktok?url=${encodeURIComponent(url)}`,
    { timeout: 30000 }
  )
  if (!data?.status) throw new Error('API tidak mengembalikan data yang valid.')
  return data.result
}

async function downloadBuffer(url) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 60000,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36',
      Referer: 'https://www.tiktok.com/'
    }
  })
  return Buffer.from(res.data)
}

function isValidMp4Buffer(buf) {
  if (!buf || buf.length < 10000) return false
  return buf.slice(4, 8).toString('ascii') === 'ftyp'
}

// Coba tiap kandidat video, ambil yang pertama valid (cek magic bytes ftyp)
async function downloadValidVideoBuffer(result) {
  const alt = result?.alternatives
  const candidates = [
    typeof result?.data === 'string' ? result.data : null,
    Array.isArray(result?.data) ? result.data[0] : null,
    typeof alt === 'string' ? alt : null,
    alt?.hd,
    alt?.selected,
    alt?.sd,
    Array.isArray(alt) ? alt[0] : null,
    alt?.wm
  ].filter(u => typeof u === 'string' && u.startsWith('http'))

  if (!candidates.length) throw new Error('URL video tidak ditemukan di response API.')

  let lastErr = null
  for (const url of candidates) {
    try {
      const buf = await downloadBuffer(url)
      if (isValidMp4Buffer(buf)) return buf
      console.log(`[TTMP3] kandidat video corrupt, coba berikutnya...`)
    } catch (e) {
      lastErr = e
      console.log(`[TTMP3] kandidat gagal didownload: ${e.message}`)
    }
  }
  throw new Error(lastErr?.message || 'Semua kandidat video corrupt/gagal didownload.')
}

// Extract audio dari buffer video — pola sama seperti toaudio sumber
async function extractAudioFromVideo(videoBuffer) {
  const inputPath = path.join(os.tmpdir(), `ttmp3_in_${Date.now()}.mp4`)
  const outputPath = path.join(os.tmpdir(), `ttmp3_out_${Date.now()}.mp3`)

  try {
    fs.writeFileSync(inputPath, videoBuffer)
    await execFileAsync('ffmpeg', ['-y', '-i', inputPath, '-vn', '-ar', '44100', '-ac', '2', '-b:a', '192k', outputPath])
    if (!fs.existsSync(outputPath)) {
      throw new Error('Gagal mengekstrak audio dari video.')
    }
    return fs.readFileSync(outputPath)
  } finally {
    if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath)
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath)
  }
}

let handler = async (m, { conn, args, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock?.sendMessage) {
        await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
      }
    } catch {}
  }
  const url = (text || (args || []).join(' ')).trim()
  const pfx = usedPrefix || '.'

  if (!url) {
    return m.reply(`╭┈┈⬡「 🎵 *ᴛɪᴋᴛᴏᴋ ᴅᴏᴡɴʟᴏᴀᴅ* 」\n┃ ㊗ ᴜsᴀɢᴇ: \`${pfx}${command} <url>\`\n╰┈┈⬡\n\n> Contoh: ${pfx}${command} https://vt.tiktok.com/xxx`)
  }

  if (!url.match(/tiktok\.com|vt\.tiktok/i)) {
    return m.reply('❌ *Ehh~* URL tidak valid. Gunakan link TikTok~ 🥺')
  }

  await react('🕕')

  try {
    const result = await fetchTikTok(url)

    if (result.type === 'image') {
      await react('❌')
      return m.reply('❌ *Ehh~* TikTok ini berupa slide gambar, tidak ada video untuk dikonversi~ 🥺')
    }

    // 1. Download video (tervalidasi ftyp box, coba beberapa kandidat)
    const videoBuffer = await downloadValidVideoBuffer(result)

    // 2. Convert video -> audio
    const audioBuffer = await extractAudioFromVideo(videoBuffer)

    // 3. Kirim sebagai audio
    const title = result.music_info?.title || result.title || 'TikTok Audio'

    await sock.sendMessage(m.chat, {
      audio: audioBuffer,
      mimetype: 'audio/mpeg',
      fileName: `${title}.mp3`
    }, { quoted: m })

    await react('✅')
  } catch (err) {
    console.error('[TTMP3] Error:', err)
    await react('❌')
    m.reply(`❌ *ɢᴀɢᴀʟ ᴍᴇɴɢᴜɴᴅᴜʜ*\n\n> ${err.message}`)
  }
}

handler.help = ['tiktokmusic <url>', 'ttmusic <url>']
handler.tags = ['downloader']
handler.command = /^(tiktokmusic|ttmusic|tkt|ttm)$/i
handler.limit = true
handler.cooldown = 10000

module.exports = handler
