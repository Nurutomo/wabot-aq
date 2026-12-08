// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/main/creator2.js -> plugins/main/creator2.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch E 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/zenith/plugins/main/creator2.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Impor fork-baileys diarahkan ke paket 'baileys' yang terinstall.
// - relayMessage tidak ada di LegacyClient -> socket Baileys mentah (sock.sock).
// - global.wm / global.nomorown / global.linkch TIDAK ADA di bot target ->
//   nomor owner dari global.owner[0] (config.js target), footer 'wabot-aq',
//   tautan saluran dari README target (0029Vb80ZFEBPzjcJDKZ5n0i).
const FEATURE_CREDIT = "Fitur By: xorizn-bot\nSaluran Resmi: https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R";


const { generateWAMessageFromContent } = require('baileys');

let handler = async (m, { sock, conn }) => {
  const client = sock || conn
  const raw = (client && client.sock) || client
  if (!raw || typeof raw.relayMessage !== 'function') return m.reply('Klien ini belum mendukung tombol interaktif.')
  const nomorown = (global.owner && global.owner[0]) || ''
  const linkch = 'https://whatsapp.com/channel/0029Vb80ZFEBPzjcJDKZ5n0i'
  let msg
  try {
  msg = generateWAMessageFromContent(
    m.chat,
    {
      interactiveMessage: {
        header: {
          title: 'Owner Bot',
          subtitle: 'Informasi & Kontak'
        },
        body: {
          text: `Hai, jika ada pertanyaan, laporan bug, atau keperluan lainnya silakan hubungi owner melalui tombol di bawah ini.`
        },
        footer: {
          text: 'wabot-aq'
        },
        nativeFlowMessage: {
          buttons: [
            {
              name: 'cta_call',
              buttonParamsJson: JSON.stringify({
                display_text: 'Hubungi Owner',
                phone_number: nomorown
              })
            },
            {
              name: 'cta_url',
              buttonParamsJson: JSON.stringify({
                display_text: 'Chat WhatsApp',
                url: `https://wa.me/${nomorown}`
              })
            },
            {
              name: 'cta_url',
              buttonParamsJson: JSON.stringify({
                display_text: 'Saluran WhatsApp',
                url: linkch
              })
            },
            {
              name: 'cta_copy',
              buttonParamsJson: JSON.stringify({
                display_text: 'Salin Nomor Owner',
                copy_code: nomorown
              })
            },
            {
              name: 'single_select',
              buttonParamsJson: JSON.stringify({
                title: 'Navigasi Cepat',
                sections: [
                  {
                    title: 'Menu Bot',
                    rows: [
                      {
                        title: 'Menu Utama',
                        description: 'Buka menu bot',
                        id: '.menu'
                      },
                      {
                        title: 'Cek Status Bot',
                        description: 'Lihat kecepatan respon bot',
                        id: '.ping'
                      }
                    ]
                  }
                ]
              })
            }
          ]
        }
      }
    },
    {
      quoted: m
    }
  )
  } catch (e) {
    // Baileys 7 tidak menerima konten interactiveMessage lama; kirim teks kontak.
    return m.reply(`👤 *Owner Bot*\n\nwa.me/${nomorown}\n\n📢 ${linkch}`)
  }

  await raw.relayMessage(
    m.chat,
    msg.message,
    { messageId: msg.key.id }
  )
}
const pluginConfig = {
  name: 'creator2',
  alias: ['owner2', 'crtr'],
  category: 'main',
  description: 'Varian kontak owner dari Tensura.',
  usage: '.creator2',
  example: '.creator2',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

module.exports = wrapRichbot(pluginConfig, handler);
