// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/faketag.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. m.body -> text handler; m.mentionedJid dipertahankan
// (fallback contextInfo). Media reply via m.quoted.download() (pola tomp3.js target).
// Mode teks / image / #sticker / #audio / #voice dipertahankan. Grup saja (handler.group).
// Command dipertahankan: faketag, ftag, fake.
let handler = async (m, { conn, text, usedPrefix }) => {
  const body = (text ? `${m.text || ''}` : '') || ''
  const full = (m.text || '').trim()
  const mentioned = m.mentionedJid || (m.msg && m.msg.contextInfo && m.msg.contextInfo.mentionedJid) || []
  if (!mentioned.length) {
    return m.reply(`╭━━━🌸〔 𝐇𝐎𝐒𝐇𝐈𝐍𝐎 𝐀𝐈 〕━━━⬣\n┃ ❌ Wajib tag @user!\n┃ 📌 Contoh: ${usedPrefix}faketag @user|pesan tag|pesan\n╰━━━━━━━━━━━━━━━━━⬣`)
  }
  if (!full.includes('|')) {
    return m.reply(
      `╭━━━🌸〔 𝐇𝐎𝐒𝐇𝐈𝐍𝐎 𝐀𝐈 〕━━━⬣\n` +
      `┃ ❌ Format salah!\n┃ ✨ ${usedPrefix}faketag @user|pesan tag|pesan\n┃ ✨ ${usedPrefix}faketag @user|pesan tag|image|caption\n` +
      `┃ ✨ ${usedPrefix}faketag @user|pesan tag|#sticker\n┃ ✨ ${usedPrefix}faketag @user|pesan tag|#audio\n┃ ✨ ${usedPrefix}faketag @user|pesan tag|#voice\n╰━━━━━━━━━━━━━━━━━⬣`
    )
  }
  const parts = full.split('|')
  if (parts.length < 3) {
    return m.reply(`╭━━━🌸〔 𝐇𝐎𝐒𝐇𝐈𝐍𝐎 𝐀𝐈 〕━━━⬣\n┃ ❌ Kurang parameter!\n┃ 📌 Format: @user|pesan tag|pesan/mode\n╰━━━━━━━━━━━━━━━━━⬣`)
  }
  const target = mentioned[0]
  const pesanTag = parts[1].trim()
  const modeOrPesan = parts[2].trim()
  const extraPesan = parts[3] ? parts[3].trim() : ''
  const HASH_KEYWORDS = ['#sticker', '#audio', '#voice']
  const isImage = modeOrPesan.toLowerCase() === 'image'
  const isHashMedia = HASH_KEYWORDS.includes(modeOrPesan.toLowerCase())
  const isKeyword = isImage || isHashMedia
  const mode = isHashMedia ? modeOrPesan.slice(1).toLowerCase() : modeOrPesan.toLowerCase()
  const fakeQuoted = {
    key: { fromMe: false, participant: target, remoteJid: m.chat },
    message: { conversation: pesanTag }
  }
  try {
    if (!isKeyword) {
      return await conn.sendMessage(m.chat, {
        text: modeOrPesan,
        contextInfo: { mentionedJid: [target], quotedMessage: fakeQuoted.message, participant: target }
      }, { quoted: fakeQuoted })
    }
    if (!m.quoted) {
      return m.reply(`╭━━━🌸〔 𝐇𝐎𝐒𝐇𝐈𝐍𝐎 𝐀𝐈 〕━━━⬣\n┃ ❌ Reply dulu ke media/stiker/audio ya~\n╰━━━━━━━━━━━━━━━━━⬣`)
    }
    const mediaBuffer = await m.quoted.download()
    if (!mediaBuffer) {
      return m.reply(`╭━━━🌸〔 𝐇𝐎𝐒𝐇𝐈𝐍𝐎 𝐀𝐈 〕━━━⬣\n┃ ❌ Gagal download media!\n╰━━━━━━━━━━━━━━━━━⬣`)
    }
    if (mode === 'sticker') {
      const stickerMsg = (m.quoted.message && m.quoted.message.stickerMessage) || (m.quoted.msg && m.quoted.msg.stickerMessage)
      const isAnimated = !!(stickerMsg && stickerMsg.isAnimated)
      await conn.sendMessage(m.chat, { sticker: mediaBuffer, ...(isAnimated ? { isAnimated: true } : {}) }, { quoted: fakeQuoted })
      return
    }
    if (mode === 'image') {
      return await conn.sendMessage(m.chat, {
        image: mediaBuffer, caption: extraPesan || '',
        contextInfo: { mentionedJid: [target], quotedMessage: fakeQuoted.message, participant: target }
      }, { quoted: fakeQuoted })
    }
    if (mode === 'audio') {
      const mimetype = (m.quoted.msg && m.quoted.msg.mimetype) || m.quoted.mimetype || 'audio/mpeg'
      return await conn.sendMessage(m.chat, {
        audio: mediaBuffer, mimetype, ptt: false,
        contextInfo: { mentionedJid: [target], quotedMessage: fakeQuoted.message, participant: target }
      }, { quoted: fakeQuoted })
    }
    if (mode === 'voice') {
      const mimetype = (m.quoted.msg && m.quoted.msg.mimetype) || m.quoted.mimetype || 'audio/ogg; codecs=opus'
      return await conn.sendMessage(m.chat, {
        audio: mediaBuffer, mimetype, ptt: true,
        contextInfo: { mentionedJid: [target], quotedMessage: fakeQuoted.message, participant: target }
      }, { quoted: fakeQuoted })
    }
    return m.reply('Mode tidak dikenal.')
  } catch (err) {
    console.error('[FAKETAG ERROR]', err)
    m.reply(`╭━━━🌸〔 𝐇𝐎𝐒𝐇𝐈𝐍𝐎 𝐀𝐈 〕━━━⬣\n┃ ❌ Error!\n┃ ⚠️ ${err.message}\n╰━━━━━━━━━━━━━━━━━⬣`)
  }
}
handler.help = ['faketag @user|pesan tag|pesan']
handler.tags = ['tools']
handler.command = /^(faketag|ftag|fake|fkt)$/i
handler.group = true

module.exports = handler
