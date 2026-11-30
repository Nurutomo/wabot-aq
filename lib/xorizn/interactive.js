// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/lib/interactive.js -> lib/xorizn/interactive.js.
// Format sumber: lib/other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Fase 6 HOLD-key re-run 2026-11-29] lib/interactive.js — shim MINIMAL untuk play2.js.
// Upstream memakai rantai engine (pulse-style/uimode/fa/cardreply/ztsend + sock.sendButtons)
// yang tidak ada di target; yang dipakai play2.js hanya btn.* + sendRich, diimplementasi
// ulang di sini dengan interactiveMessage Baileys 7 (pola yang sama dipakai gachawaifu.js).
const { generateWAMessageFromContent } = require('baileys');

const btn = {
  reply: (text, id) => ({ name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: text, id }) }),
  url: (text, url) => ({ name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: text, url, merchant_url: url }) }),
  copy: (text, code) => ({ name: 'cta_copy', buttonParamsJson: JSON.stringify({ display_text: text, copy_code: code }) }),
  list: (title, sections) => ({ name: 'single_select', buttonParamsJson: JSON.stringify({ title, sections }) })
}

async function sendRich(sock, jid, opts) {
  const raw = (sock && sock.sock) || sock
  const { media, body, footer = '', buttons = [], quoted } = opts
  let header = { title: '', subtitle: '', hasMediaAttachment: false }
  if (media && media.image) {
    const { prepareWAMessageMedia } = await import('baileys')
    const med = await prepareWAMessageMedia({ image: media.image }, { upload: raw.waUploadToServer })
    header = { title: '', subtitle: '', hasMediaAttachment: true, imageMessage: med.imageMessage }
  }
  const msg = generateWAMessageFromContent(jid, {
    viewOnceMessage: {
      message: {
        messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
        interactiveMessage: {
          body: { text: body },
          footer: { text: footer },
          header,
          nativeFlowMessage: { buttons }
        }
      }
    }
  }, { quoted })
  await raw.relayMessage(jid, msg.message, { messageId: msg.key.id })
  return { key: msg.key }
}

module.exports = { sendRich, btn };
