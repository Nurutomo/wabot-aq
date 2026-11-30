// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch B 2026-11-29] ttqc — RYO-YAMADA-MD plugins/maker/ttqc.js; xrina di-hardcode (base publik, bukan key); m.react -> helper reaksi via raw sock (m.react tak ada di target); conn.profilePictureUrl -> conn.getProfilePicture (LegacyClient).
const uguu = require('../../lib/api/scrapers/uguu')
const { downloadContentFromMessage } = require('baileys')
const axios = require('axios')

function getMediaContent(obj) {
  if (!obj) return { mtype: '', content: {} }

  let mtype = obj.mtype || (obj.message ? Object.keys(obj.message)[0] : '')
  let content = obj.message?.[mtype] || obj.msg || obj

  if (
    ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension'].includes(mtype) &&
    content?.message
  ) {
    const innerType = Object.keys(content.message)[0]
    mtype = innerType
    content = content.message[innerType] || {}
  }

  return { mtype, content }
}

async function extractBuffer(item) {
  if (!item) return null
  let buffer = await item.download?.().catch(() => null)
  if (!buffer) {
    const { mtype, content } = getMediaContent(item)
    const type = mtype ? mtype.replace('Message', '') : 'image'
    try {
      const stream = await downloadContentFromMessage(content, type)
      buffer = Buffer.from([])
      for await (const chunk of stream) {
        buffer = Buffer.concat([buffer, chunk])
      }
    } catch {
      buffer = null
    }
  }
  return buffer
}

const XRINA = 'https://apiii-xrina.my.id';

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const react = async (emoji) => {
    try {
      const raw = (conn && conn.sock) || conn;
      await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } });
    } catch {}
  };

  if (!text) {
    return m.reply(
      `Contoh penggunaan:\n\n` +
      `Kirim/reply foto dengan teks:\n` +
      `*${usedPrefix + command} nama | teks*\n\n` +
      `*Contoh:* ${usedPrefix + command} mark | yahahaha\n\n` +
      `_Catatan: Jika tanpa foto, otomatis memakai foto profil WhatsApp._`
    )
  }

  let [name, ...pesanArr] = text.split('|').map(v => v.trim())
  let messageText = pesanArr.join('|').trim()

  if (!name || !messageText) {
    return m.reply(
      `Format salah!\n\n` +
      `*Contoh:* ${usedPrefix + command} mark | yahahaha`
    )
  }

  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || ''
  let isMedia = /image\/(jpe?g|png)/.test(mime)

  await react('🕒')

  try {
    let avatarUrl = ''

    if (isMedia) {
      let buffer = await extractBuffer(q)
      if (buffer && buffer.length) {
        let upload = await uguu(buffer, 'avatar.jpg', 'image/jpeg')
        avatarUrl = upload.url
      }
    }

    if (!avatarUrl) {
      let pp = await conn.getProfilePicture(m.quoted ? m.quoted.sender : m.sender, 'image').catch(() => null)
      if (pp) {
        let res = await axios.get(pp, { responseType: 'arraybuffer' })
        let upload = await uguu(Buffer.from(res.data), 'avatar.jpg', 'image/jpeg')
        avatarUrl = upload.url
      }
    }

    if (!avatarUrl) {
      avatarUrl = 'https://d.uguu.se/ZccaHNXe.jpeg'
    }

    let apiUrl = `${XRINA}/canvas/ttqc?name=${encodeURIComponent(name)}&text=${encodeURIComponent(messageText)}&avatar=${encodeURIComponent(avatarUrl)}`

    let response = await axios.get(apiUrl, {
      responseType: 'arraybuffer',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      },
      timeout: 60000
    })

    if (!response.data) throw 'Gagal memproses gambar TikTok QC.'

    await conn.sendMessage(m.chat, {
      image: Buffer.from(response.data)
    }, { quoted: m })

    await react('✅')
  } catch (e) {
    console.error('Error TikTok QC Canvas:', e)
    await react('❌')
    throw e?.message || String(e)
  }
}

handler.help = ['ttqc <nama> | <teks>']
handler.tags = ['maker']
handler.command = /^(ttqc|fakettqc|tiktokqc)$|^fqc$|^tqc$/i
handler.limit = true

module.exports = handler