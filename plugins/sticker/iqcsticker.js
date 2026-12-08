// Adaptasi dari xorizn-bot (ISC)
// src/engine/aurora/plugins/maker/iqcsticker.js untuk wabot-aq v2.7.0
// (Baileys 7) — Stage 8 Batch C (2026-11-29).
// Bikin fake chat iPhone style (gambar, bukan stiker — sesuai sumber).
// Perubahan:
// - Kontrak engine xorizn (`m.args`, `m.quoted.type`, `m.react`, `sock`)
//   ditulis ulang ke kontrak target: `text` dari konteks handler,
//   `m.quoted.mimetype` + `m.quoted.download()` (lib/wa/normalize.js),
//   reaksi lewat raw socket (pola plugins/group/upswgc.js), kirim gambar
//   lewat raw socket.
// - `axios` + `form-data` sudah ada di package.json target, tanpa install.
// - Alur sama dengan sumber: reply gambar → upload ke uguu.se → tembak
//   api.azbry.com/api/maker/iqc-sticker?text&img.
// Tanpa API key. Liveness 2026-11-29: uguu.se/upload.php POST file → HTTP
// 200 { success: true, files: [{ url }] }; api.azbry.com iqc-sticker dengan
// gambar asli → HTTP 200 image/png 1,7 MB.
// Cek konflik 2026-11-29: `iqcsticker`, `iqcs`, `chatiphonesticker` BEBAS
// di plugins/ + plugins-foreign/.
const axios = require('axios')
const FormData = require('form-data')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }

  const q = m.quoted
  const isImage = q && (/image/.test(q.mtype || '') || /image/.test(q.mimetype || ''))

  if (!text) {
    return m.reply(`🌸 *Mau bikin chat palsu ya?* 🌸\n\nKasih teks caption ya!\n\n\`Contoh: ${usedPrefix}${command} Halo Sayang!\``)
  }

  if (!isImage) {
    return m.reply(`🌸 *Eh, kurang gambarnya!* 🌸\n\nReply sebuah gambar dulu ya~\n\n\`Contoh: reply gambar + ${usedPrefix}${command} Halo Sayang!\``)
  }

  await react('⏳')

  try {
    let buffer = await q.download()

    const form = new FormData()
    form.append('files[]', buffer, 'image.jpg')
    const { data } = await axios.post('https://uguu.se/upload.php', form, {
      headers: form.getHeaders()
    })
    const imageUrl = data.files[0].url

    const messageText = text?.trim() || ' '

    const res = await axios.get(
      `https://api.azbry.com/api/maker/iqc-sticker?text=${encodeURIComponent(messageText)}&img=${encodeURIComponent(imageUrl)}`,
      { responseType: 'arraybuffer', timeout: 15000 }
    )

    const imgBuffer = Buffer.from(res.data)

    await sock.sendMessage(m.chat, {
      image: imgBuffer,
      caption: `🌸 *Tadaaa~! Chat iPhone-nya sudah jadi!* 🌸\n\nGimana? Kelihatan asli kan? Hehe...`
    }, { quoted: m })

    await react('✨')
  } catch (e) {
    console.error('[IQCSticker] Error:', e.message, e.response?.data?.toString())
    await react('❌')
    m.reply(`❌ *Aduh... gagal membuat chat iPhone!* 💔\n> ${e.message}`)
  }
}

handler.help = ['iqcsticker <teks> (reply gambar)']
handler.tags = ['sticker']
handler.command = /^(iqcsticker|iqcs|chatiphonesticker|qc|chat)$/i
handler.owner = false
handler.premium = false
handler.group = false
handler.private = false
handler.limit = false

module.exports = handler
