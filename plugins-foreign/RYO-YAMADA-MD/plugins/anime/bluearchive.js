// [Stage 14 Batch D 2026-11-29] bluearchive — RYO-YAMADA-MD plugins/anime/bluearchive.js; nativeFlow/footer RYO dihapus (bukan field Baileys 7); api.siputzx.my.id/api/r/blue-archive HTTP 200 dari VPS.
import fetch from 'node-fetch'

let handler = async (m, { conn, command }) => {
  try {
    const res = await fetch('https://api.siputzx.my.id/api/r/blue-archive')
    const buffer = await res.buffer()

    await conn.sendMessage(m.chat, {
      image: buffer,
      caption: `Waifu Random Blue Archive`
    }, { quoted: m })
    
  } catch (err) {
    console.error(err)
    m.reply('Gagal memuat waifu')
  }
}

handler.help = ['bluearchive']
handler.tags = ['anime', 'random']
handler.command = /^bluearchive$|^blu$/i
handler.limit = true

export default handler