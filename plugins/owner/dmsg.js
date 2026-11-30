// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/owner/dmsg.js -> plugins/owner/dmsg.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari xorizn-bot (ISC)
// src/engine/lumen/plugins/owner/dmsg.js — hapus pesan orang lain tanpa perlu
// jadi admin, via trik protocolMessage edit (groupStatusMessageV2 + edit type 14).
// Patch lokal:
// - impor fork-baileys dipetakan ke paket 'baileys' yang terinstall.
// - relay/sendMessage lewat socket mentah ((conn.sock) || conn, pola target).
// - m.quoted target tidak punya .id -> stanzaId dari m.msg.contextInfo.stanzaId.
// - handler.owner = true dipertahankan dari sumber; group = true.
// Dipasang via adapter ESM (lib/plugin-compat.js); export default langsung
// dipakai dispatcher (ctx: conn).
// BELUM terverifikasi live (butuh hapus pesan sungguhan di grup); trik ini
// bergantung pada perilaku server WhatsApp dan bisa berhenti jalan sewaktu-waktu.
const { delay } = require('baileys');

const handler = async (m, {
  conn
}) => {
  const raw = (conn && conn.sock) || conn
  if (!m.quoted) {
    return m.reply('Reply pesan yang ingin diproses.')
  }

  try {
    const chatId = m.chat
    const stanzaId = (m.msg && m.msg.contextInfo && m.msg.contextInfo.stanzaId) || m.quoted.id

    const tempId = await raw.relayMessage(
      chatId, {
        groupStatusMessageV2: {
          message: {
            extendedTextMessage: {
              text: '',
              contextInfo: {
                isGroupStatus: true,
              },
            },
          },
        },
      }, {}
    )

    const tempId2 = await raw.relayMessage(
      chatId, {
        protocolMessage: {
          key: {
            jid: chatId,
            fromMe: false,
            id: tempId,
          },
          type: 14,
          editedMessage: {
            extendedTextMessage: {
              text: '\0',
              contextInfo: {
                isGroupStatus: false,
              },
            },
          },
        },
      }, {
        messageId: stanzaId,
      }
    )

    await delay(100)

    await Promise.allSettled([
      raw.sendMessage(chatId, {
        delete: {
          remoteJid: chatId,
          id: tempId,
          fromMe: false,
        },
      }),
      raw.sendMessage(chatId, {
        delete: {
          remoteJid: chatId,
          id: tempId2,
          fromMe: true,
        },
      }),
    ])
  } catch (e) {
    console.error('[dmsg]', e)
    await m.reply('Error: ' + (e?.message || e))
  }
}

handler.help = ['dmsg']
handler.tags = ['owner']
handler.command = /^dmsg$/i
handler.owner = true
handler.group = true

module.exports = handler;
