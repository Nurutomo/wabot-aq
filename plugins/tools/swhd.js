// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/swhd.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. detectKind() + kirim ulang media dipertahankan verbatim.
// CATATAN: ini versi CJS xorizn; beda dari swhd paste-an ESM di antrean Wave 2 (belum dipasang).
// Target belum punya command swhd (cek grep 2026-11-29: bebas).
// Media: reply document, atau media sendiri. Download via m.quoted.download() / m.download().
// Command dipertahankan: swhd.
function detectKind(rawType, mimeType = '') {
  const base = (rawType || '').replace(/Message$/, '')
  if (base && base !== 'document') return base
  if (mimeType.startsWith('video/')) return 'video'
  if (mimeType === 'image/webp') return 'sticker'
  if (mimeType.startsWith('image/')) return 'image'
  if (mimeType.startsWith('audio/')) return 'audio'
  return null
}

let handler = async (m, { conn, text, usedPrefix }) => {
  const target = m.quoted || m
  const rawMsg = (target.msg || (target.message && target.message[target.mtype || target.type]) || {})
  const mimeType = rawMsg.mimetype || rawMsg.mimeType || target.mimetype || ''
  const rawType = target.mtype || target.type || (rawMsg ? (Object.keys(target.message || {})[0] || '') : '')
  if (!mimeType) {
    return m.reply(
      `📦 *sᴡʜᴅ ᴘʟᴜɢɪɴ* 🎤\n\n` +
      `> Ai gak nemu document-nya nih~ ✨\n\n` +
      `> ${usedPrefix}swhd (reply document)\n\n` +
      `*ᴄᴏɴᴛᴏʜ:*\n` +
      `> ${usedPrefix}swhd`
    )
  }
  try {
    const buffer = await target.download()
    if (!buffer || buffer.length < 10) throw new Error('Gagal download media, buffer kosong')
    const kind = detectKind(rawType, mimeType)
    const caption = (text || '').trim()
    if (kind === 'video') await conn.sendMessage(m.chat, { video: buffer, caption }, { quoted: m })
    else if (kind === 'image') await conn.sendMessage(m.chat, { image: buffer, caption }, { quoted: m })
    else if (kind === 'sticker') await conn.sendMessage(m.chat, { sticker: buffer }, { quoted: m })
    else if (kind === 'audio') {
      const isVoiceNote = /ogg|opus/i.test(mimeType)
      await conn.sendMessage(m.chat, { audio: buffer, mimetype: mimeType, ptt: isVoiceNote }, { quoted: m })
    } else throw new Error(`Tipe tidak didukung: ${mimeType}`)
    return m.reply(`✅ *ʙᴇʀʜᴀsɪʟ~* 🎤✨\n\n> Nih, Ai udah balikin document-nya jadi media asli`)
  } catch (error) {
    console.error('[swhd] Error:', error)
    return m.reply(`❌ *ᴀᴅᴜʜ, ɢᴀɢᴀʟ*\n\n> ${error.message}\n\n> Coba lagi ya~`)
  }
}
handler.help = ['swhd (reply document)']
handler.tags = ['tools']
handler.command = /^(swhd)$/i

module.exports = handler
