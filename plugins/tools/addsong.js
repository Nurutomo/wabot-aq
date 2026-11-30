// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/addsong.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. DIPANGKAS: queueFFmpeg (lib sumber, tidak ada di target) —
// diganti spawn('ffmpeg', [array argumen]) mengikuti pola lib/sticker.js target (tanpa shell string,
// tanpa input user di perintah; path file temp dibuat dari os.tmpdir + nama acak). ffmpeg sistem sudah
// terpasang di VPS. File temp dibersihkan di finally. Input: kirim gambar + caption, reply audio.
// Command dipertahankan: addsong, imgtosong, songtovideo, photosong.
const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')
const { spawn } = require('child_process')

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const cp = spawn('ffmpeg', args)
    let err = ''
    cp.stderr.on('data', (d) => { err += d.toString() })
    cp.on('error', (e) => reject(e.code === 'ENOENT' ? new Error('ffmpeg tidak ditemukan di server') : e))
    cp.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(err.trim().slice(-300) || `ffmpeg keluar dengan kode ${code}`))
    })
  })
}

let handler = async (m, { conn, usedPrefix, command }) => {
  const q = m.quoted
  const selfMime = (m.msg && m.msg.mimetype) || ''
  const selfIsImage = /image/.test(selfMime) || !!((m.message && m.message.imageMessage) || (m.msg && m.msg.imageMessage))
  const quotedMime = (q && ((q.msg && q.msg.mimetype) || q.mimetype)) || ''
  const quotedIsAudio = /audio/.test(quotedMime) || (q && (q.mtype === 'audioMessage' || q.type === 'audioMessage'))
  if (!selfIsImage) {
    return m.reply(
      `⭐ *AddSong!*\n\nGambarnya mana nih? 🌸\n\n*Cara pakainya:*\n` +
      `> 1. Reply audio/lagu yang kamu mau~ 🎵\n` +
      `> 2. Kirim gambar + caption \`${usedPrefix}${command}\``
    )
  }
  if (!quotedIsAudio) {
    return m.reply(
      `⭐ *AddSong!*\n\nLagunya belum di-reply nih! 🎶\n\n*Cara pakainya:*\n` +
      `> 1. Reply audio/lagu yang kamu mau~ 🎵\n` +
      `> 2. Kirim gambar + caption \`${usedPrefix}${command}\``
    )
  }
  await m.reply(`⭐ *AddSong!*\n\nSebentar ya~ aku lagi gabungin gambar sama lagunya~ 🌸`)
  const ts = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`
  const tmp = os.tmpdir()
  const imgPath = path.join(tmp, `addsong_img_${ts}.jpg`)
  const audioPath = path.join(tmp, `addsong_audio_${ts}.mp3`)
  const outPath = path.join(tmp, `addsong_out_${ts}.mp4`)
  try {
    const [imgBuffer, audioBuffer] = await Promise.all([m.download(), q.download()])
    if (!imgBuffer || imgBuffer.length === 0) return m.reply('⭐ *AddSong!*\n\nGagal download gambarnya, coba kirim ulang ya~ 🌸')
    if (!audioBuffer || audioBuffer.length === 0) return m.reply('⭐ *AddSong!*\n\nGagal download lagunya, coba reply ulang audionya ya~ 🌸')
    fs.writeFileSync(imgPath, imgBuffer)
    fs.writeFileSync(audioPath, audioBuffer)
    await runFfmpeg(['-y', '-loop', '1', '-i', imgPath, '-i', audioPath, '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'stillimage', '-c:a', 'aac', '-b:a', '192k', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-shortest', outPath])
    if (!fs.existsSync(outPath)) return m.reply('⭐ *AddSong!*\n\nVideonya gagal dibuat, coba lagi ya~ 🌸')
    const videoBuffer = fs.readFileSync(outPath)
    await conn.sendMessage(m.chat, { video: videoBuffer, mimetype: 'video/mp4', caption: `⭐ *AddSong!*\n\nJa~n! Videonya udah jadi~ 🎵✨\nGambar + lagunya berhasil digabung!` }, { quoted: m })
  } catch (error) {
    console.error('[AddSong] Error:', error)
    await m.reply(`⭐ *AddSong!*\n\nKyaa~ ada yang salah nih, maaf ya~ 🙏\n> _${String(error.message || error).slice(0, 200)}_\n\n> Coba lagi nanti ya~ 💕`)
  } finally {
    for (const f of [imgPath, audioPath, outPath]) { try { if (fs.existsSync(f)) fs.unlinkSync(f) } catch (_) {} }
  }
}
handler.help = ['addsong (reply audio, kirim gambar)']
handler.tags = ['tools']
handler.command = /^(addsong|imgtosong|songtovideo|photosong|dds|im|son|phot)$/i

module.exports = handler
