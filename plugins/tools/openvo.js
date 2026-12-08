// plugins/tools/openvo.js — Port xorizn-bot openvo.js (ISC).
// Perintah: rvo. Membuka pesan 1x lihat (view once) yang di-reply.
//
// Perbaikan 2026-11-29:
// - v1 (22:41 WIB): error download dulu ditelan (.catch(() => null));
//   sekarang error ditangkap, dicatat ke logs/user-errors.jsonl, dan
//   dibalas jujur. Download juga membawa key asli (stanzaId) agar jalur
//   reupload Baileys bisa jalan.
// - v2 (23:0x WIB): kutipan view-once ternyata TIDAK membawa media sama
//   sekali (terbukti 23:03 WIB: url/directPath/mediaKey/thumbnail semua
//   kosong) — jadi .rvo sekarang mengunduh dari SALINAN ASLI yang direkam
//   bot saat pesan tiba (lib/viewonce-cache.js, dipanggil handler.js).
//   Unduh dari kutipan hanya jadi fallback. Bila salinan asli tidak ada
//   (pesan tiba sebelum restart / bot tidak ada di chat itu), dibalas jujur.
'use strict'

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

// Catat kegagalan .rvo ke log error (tidak pernah throw).
function logRvoError(m, err, extra) {
  try {
    const { logUserError } = require('../../lib/error-log')
    logUserError({
      stage: 'command',
      command: 'rvo',
      text: (m.text || '.rvo').slice(0, 200),
      sender: m.sender || '',
      chat: m.chat || '',
      plugin: 'tools/openvo.js',
      error: String(err || '') + (extra ? ' | ' + extra : ''),
    })
  } catch {}
}

// Field media yang dibawa konten kutipan — boolean saja, tanpa nilai
// (mediaKey dan url tidak boleh masuk log).
function mediaFields(content) {
  if (!content || typeof content !== 'object') return {}
  const out = {}
  for (const k of ['url', 'directPath', 'mediaKey', 'thumbnailDirectPath', 'fileSha256', 'fileEncSha256']) {
    out[k] = !!content[k]
  }
  return out
}

function fieldsStr(fields) {
  return Object.entries(fields).map(([k, v]) => `${k}=${v ? 'ya' : 'tidak'}`).join(' ')
}

const bareNum = (j) => String(j || '').replace(/[^0-9]/g, '')
const isExpiredError = (reason) => /404|410|expired|gone|not found/i.test(String(reason || ''))

const handler = async (m, { conn, usedPrefix }) => {
  const quoted = m.quoted

  if (!quoted) {
    return m.reply(
      '❌ *ɢᴀɢᴀʟ*\n\n' +
      '> Balas pesan 1x lihat dengan perintah ini!\n' +
      `> Gunakan: \`${usedPrefix}rvo\` (reply pesan 1x lihat)`
    )
  }

  const quotedMsg = quoted.message
  if (!quotedMsg) {
    return m.reply(
      '❌ *ᴘᴇsᴀɴ ᴛɪᴅᴀᴋ ᴅɪᴛᴇᴍᴜᴋᴀɴ*\n\n' +
      '> Tidak dapat membaca pesan yang di-reply.'
    )
  }

  const type = Object.keys(quotedMsg)[0]
  const content = quotedMsg[type]

  if (!content) {
    return m.reply(
      '❌ *ᴋᴏɴᴛᴇɴ ᴛɪᴅᴀᴋ ᴅɪᴛᴇᴍᴜᴋᴀɴ*\n\n' +
      '> Konten pesan tidak dapat dibaca.'
    )
  }

  if (!content.viewOnce) {
    return m.reply(
      '❌ *ʙᴜᴋᴀɴ ᴠɪᴇᴡᴏɴᴄᴇ*\n\n' +
      '> Pesan yang di-reply bukan pesan 1x lihat!\n' +
      '> Balas pesan dengan ikon 1x lihat (👁️).'
    )
  }

  await react(conn, m, '🕕')

  try {
    let mediaType = null
    if (type.includes('image')) mediaType = 'image'
    else if (type.includes('video')) mediaType = 'video'
    else if (type.includes('audio')) mediaType = 'audio'

    if (!mediaType) {
      return m.reply('Tipenya gak didukung, hanya support image, video, audio')
    }

    const ctx = (m.msg && m.msg.contextInfo) || {}
    const stanzaId = ctx.stanzaId || (quoted.key && quoted.key.id) || undefined

    let buffer = null
    let dlError = null

    // 1) Salinan asli yang direkam bot saat pesan tiba (jalur utama).
    //    Kutipan WhatsApp tidak membawa medianya, jadi ini satu-satunya jalan.
    try {
      const cache = require('../../lib/viewonce-cache')
      const cached = cache.get(m.chat, stanzaId)
      if (cached && conn && typeof conn.downloadMedia === 'function') {
        buffer = await conn.downloadMedia(cached)
        if (!buffer || buffer.length < 100) {
          buffer = null
        }
      }
    } catch (e) {
      dlError = e
      buffer = null
    }

    // 2) Fallback: unduh dari kutipan (jalur lama — biasanya tidak membawa media).
    if (!buffer) {
      const fields = mediaFields(content)
      const fstr = fieldsStr(fields)
      const hasDownloadable = fields.url || fields.directPath

      if (!hasDownloadable) {
        const reason = dlError ? String((dlError && dlError.message) || dlError) : ''
        if (dlError && isExpiredError(reason)) {
          logRvoError(m, 'download view-once (cache) gagal: ' + reason, `type=${type} ${fstr}`)
          return m.reply(
            '❌ *ɢᴀɢᴀʟ ᴍᴇɴɢᴜɴᴅᴜʜ*\n\n' +
            '> Tidak dapat mengunduh media.\n' +
            '> Media sudah kadaluarsa / sudah tidak ada di server WhatsApp (kemungkinan pesan sudah pernah dibuka).\n> View-once yang sudah dibuka tidak bisa diunduh ulang.'
          )
        }
        logRvoError(m, 'kutipan view-once tidak membawa url/directPath', `type=${type} ${fstr}`)
        return m.reply(
          '❌ *ɢᴀɢᴀʟ ᴍᴇɴɢᴜɴᴅᴜʜ*\n\n' +
          '> Pesan yang di-reply tidak membawa media yang bisa diunduh.\n' +
          '> WhatsApp tidak menyertakan media view-once di dalam kutipan pesan, dan bot tidak merekam pesan aslinya (pesan ini tiba sebelum bot restart, atau bot tidak ada di chat saat pesan dikirim).\n' +
          '> Coba kirim view-once BARU lalu langsung .rvo sebelum pesan dibuka — atau minta pengirim mengirim ulang medianya (bukan view-once).'
        )
      }

      // Key asli pesan yang dikutip, agar jalur reupload Baileys bisa jalan
      // (dipakai saat server jawab 404/410: minta pengirim upload ulang).
      const meId = (conn.sock && conn.sock.user && conn.sock.user.id) || (conn.user && conn.user.id) || ''
      const quotedKey = {
        remoteJid: m.chat,
        id: stanzaId,
        fromMe: !!meId && !!quoted.sender && bareNum(quoted.sender) === bareNum(meId),
        participant: ctx.participant || undefined,
      }

      try {
        if (conn && typeof conn.downloadMedia === 'function') {
          buffer = await conn.downloadMedia({ key: quotedKey, message: quotedMsg })
        } else if (typeof quoted.download === 'function') {
          buffer = await quoted.download()
        }
      } catch (e) {
        dlError = e
      }

      if (!buffer || buffer.length < 100) {
        const reason = dlError ? String((dlError && dlError.message) || dlError) : 'buffer kosong (<100 byte)'
        logRvoError(m, 'download view-once gagal: ' + reason, `type=${type} ${fstr}`)
        const expired = dlError && isExpiredError(reason)
        return m.reply(
          '❌ *ɢᴀɢᴀʟ ᴍᴇɴɢᴜɴᴅᴜʜ*\n\n' +
          '> Tidak dapat mengunduh media.\n' +
          (expired
            ? '> Media sudah kadaluarsa / sudah tidak ada di server WhatsApp (kemungkinan pesan sudah pernah dibuka).\n> View-once yang sudah dibuka tidak bisa diunduh ulang.'
            : `> ${reason}`)
        )
      }
    }

    const raw = (conn && conn.sock) || conn
    if (mediaType === 'image') {
      await raw.sendMessage(m.chat, { image: buffer }, { quoted: m })
    } else if (mediaType === 'video') {
      await raw.sendMessage(m.chat, { video: buffer }, { quoted: m })
    } else if (mediaType === 'audio') {
      await raw.sendMessage(m.chat, { audio: buffer, mimetype: 'audio/mpeg', ptt: true }, { quoted: m })
    }
    await react(conn, m, '✅')
  } catch (error) {
    await react(conn, m, '❌')
    logRvoError(m, 'error .rvo: ' + String((error && error.message) || error))
    return m.reply(
      '❌ *ᴇʀʀᴏʀ*\n\n' +
      '> Gagal membuka pesan 1x lihat.\n' +
      `> _${error.message}_`
    )
  }
}

handler.help = ['rvo (reply pesan 1x lihat)']
handler.tags = ['tools']
handler.command = ['rvo']
handler.limit = true

module.exports = handler
