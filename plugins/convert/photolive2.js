// plugins/convert/photolive2.js — Port richbot plugins/convert/photolive2.js (ISC).
// Perintah: photolive2. Live Photo 2 langkah: kirim foto sampul dulu,
// lalu video — digabung jadi satu Live Photo WhatsApp.
// Adaptasi target: impor fork-baileys -> paket baileys terpasang; sesi
// in-memory dipertahankan (TTL 5 menit); kirim/relay + upload via raw
// sock; m.react diganti helper raw sock.
'use strict'

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

const { prepareWAMessageMedia, generateWAMessageFromContent } = require('baileys')

const sessions = new Map()
const SESSION_TTL = 5 * 60 * 1000

function cleanupSessions() {
  const now = Date.now()
  for (const [key, val] of sessions) {
    if (now - val.timestamp > SESSION_TTL) sessions.delete(key)
  }
}

function pickMedia(m) {
  const ok = ["imageMessage", "videoMessage"]
  const mType = m.type || m.mtype || ""
  if (ok.includes(mType) && typeof m.download === "function") return { type: mType, download: () => m.download() }
  const qType = m.quoted?.type || m.quoted?.mtype || ""
  if (m.quoted && ok.includes(qType) && typeof m.quoted.download === "function") {
    return { type: qType, download: () => m.quoted.download() }
  }
  return null
}

async function handler(m, { conn, usedPrefix = '.', command = 'photolive2' }) {
  const client = (conn && conn.sock) || conn
  const prefix = usedPrefix
  cleanupSessions()

  const p = (prefix || usedPrefix || ".") + command
  const sender = m.sender
  const session = sessions.get(sender)
  const target = pickMedia(m)

  if (!target) {
    if (session) {
      const sisa = Math.ceil((SESSION_TTL - (Date.now() - session.timestamp)) / 60000)
      return m.reply(
        `✅ *Langkah 1 selesai* — Gambar sampul sudah tersimpan.\n\n` +
        `Sekarang kirim atau reply *video* dengan perintah *${p}*\n` +
        `_(Sesi berakhir dalam ${sisa} menit)_`
      )
    }
    return m.reply(
      `📸 *CUSTOM LIVE PHOTO BUILDER*\n\n` +
      `Gabungkan foto sampul pilihanmu dan video menjadi satu *Live Photo* WhatsApp.\n\n` +
      `📌 *Langkah Penggunaan:*\n` +
      `1. Kirim/reply *foto* dengan perintah \`${p}\`\n` +
      `2. Kirim/reply *video* dengan perintah \`${p}\``
    )
  }

  if (target.type === "imageMessage") {
    await react(client, m, "⏳")
    try {
      const image = await target.download()
      sessions.set(sender, { image, timestamp: Date.now() })
      await react(client, m, "✅")
      return m.reply(
        `✅ *Foto sampul berhasil disimpan!*\n\n` +
        `Selanjutnya kirim atau reply *video* dengan perintah *${p}*\n` +
        `_(Batas waktu sesi 5 menit)_`
      )
    } catch (e) {
      await react(client, m, "❌")
      return m.reply(`❌ *Gagal mengunduh gambar:* ${e.message}`)
    }
  }

  if (target.type === "videoMessage") {
    if (!session) {
      return m.reply(`⚠️ Belum ada foto sampul yang disimpan.\nKirim atau reply *foto* terlebih dahulu dengan perintah *${p}*.`)
    }

    await react(client, m, "⏳")
    sessions.delete(sender)

    try {
      const videoBuffer = await target.download()

      const [imageMedia, videoMedia] = await Promise.all([
        prepareWAMessageMedia({ image: session.image }, { upload: client.waUploadToServer }),
        prepareWAMessageMedia({ video: videoBuffer }, { upload: client.waUploadToServer })
      ])

      const imgMsg = generateWAMessageFromContent(
        m.chat,
        {
          imageMessage: {
            ...imageMedia.imageMessage,
            contextInfo: {
              pairedMediaType: 5,
              statusSourceType: 0
            }
          }
        },
        { userJid: client.user.id }
      )

      await client.relayMessage(m.chat, imgMsg.message, { messageId: imgMsg.key.id })

      await client.relayMessage(
        m.chat,
        {
          videoMessage: {
            ...videoMedia.videoMessage,
            contextInfo: {
              pairedMediaType: 6,
              statusSourceType: 0
            }
          },
          messageContextInfo: {
            messageAssociation: {
              associationType: 12,
              parentMessageKey: imgMsg.key
            }
          }
        },
        {}
      )

      await react(client, m, "✅")
    } catch (e) {
      await react(client, m, "❌")
      return m.reply(`❌ *Gagal membuat Live Photo:* ${e.message}`)
    }
  }
}

handler.help = ['photolive2 (foto lalu video)']
handler.tags = ['tools']
handler.command = ['photolive2', 'pho']
handler.limit = true

module.exports = handler
