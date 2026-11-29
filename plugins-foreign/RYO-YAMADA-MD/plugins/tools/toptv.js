// [Stage 13 Batch C 2026-11-29] m.react -> m.react?.(); download via quoted.download() dulu (fallback downloadContentFromMessage); kirim video ptv via conn.sock || conn.
import { downloadContentFromMessage } from 'baileys'

let handler = async (m, { conn, usedPrefix, command }) => {
  const quoted = m.quoted ? m.quoted : m
  const mime = (quoted.msg || quoted).mimetype || ''

  if (!mime.startsWith('video/')) {
    return m.reply(`❌ Balas video dengan perintah *${usedPrefix + command}*`)
  }

  try {
    await m.react?.('🕒')

    let buffer = null
    if (typeof quoted.download === 'function') buffer = await quoted.download().catch(() => null)
    if (!buffer) {
      const stream = await downloadContentFromMessage(
        quoted.msg || quoted,
        'video'
      )
      buffer = Buffer.from([])
      for await (const chunk of stream) {
        buffer = Buffer.concat([buffer, chunk])
      }
    }

    const sock = conn.sock || conn
    await sock.sendMessage(m.chat, {
      video: buffer,
      ptv: true
    }, { quoted: m })

    await m.react?.('✅')
  } catch (e) {
    console.error(e)
    await m.react?.('❌')
    m.reply(`❌ Terjadi kesalahan: ${e.message}`)
  }
}

handler.help = ['tovideonote', 'topvn']
handler.tags = ['tools']
handler.command = /^(tovideonote|topvn|tovi)$/i
handler.limit = true

export default handler