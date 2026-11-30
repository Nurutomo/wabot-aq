// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).

const yts = require('yt-search')

let handler = async (m, { text, conn, usedPrefix, command }) => {
  if (!text) throw `Masukkan judul!

Contoh:
${usedPrefix + command} dj 30 detik`

  let search = await yts(text)
  let videos = search.videos.slice(0, 10)

  if (!videos.length) throw 'Video tidak ditemukan.'

  let caption = `*\`YouTube Search\`*\n`
  caption += `Query: ${text}\n\n`

  for (let i = 0; i < videos.length; i++) {
    let v = videos[i]
    caption += `${i + 1}. *${v.title}*\n`
    caption += `✿ Duration : ${v.timestamp}\n`
    caption += `✿ Views : ${v.views.toLocaleString()}\n`
    caption += `✿ Link : ${v.url}\n\n`
  }

  // [Stage 12 Batch E] LegacyClient tidak punya upload helper bawaan Baileys dan
  // tidak mendukung linkPreview kompleks — kirim sebagai teks biasa.
  await conn.reply(m.chat, caption, m)
}

handler.help = ['youtubesearch']
handler.tags = ['search']
handler.command = /^youtubesearch$|^yout$/i
handler.limit = true

module.exports = handler