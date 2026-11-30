// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/owner/jpmslide.js -> plugins/owner/jpmslide.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari xorizn-bot (ISC)
// src/engine/zenith/plugins/owner/jpmslide.js — JPM carousel/slide ke semua
// grup yang diikuti bot.
// Patch lokal:
// - impor fork-baileys dipetakan ke paket 'baileys' yang terinstall.
// - db xorizn (setting jpmBlacklist) tidak ada di target -> blacklist & delay
//   dibaca dari lib/jpm.json (dipakai keluarga JPM target: .blacklistjpm,
//   .setdelayjpm); tanpa file itu, blacklist kosong & delay 4000 ms.
// - thumbnail: global xorizn tidak ada di target -> pakai media/jpm-thumb.jpg
//   bila ada, kalau tidak src/avatar_contact.png; bila keduanya tidak ada,
//   plugin membalas cara menyediakannya.
// - isi slide promosi xorizn diganti teks netral wabot-aq (tautan wa.me owner
//   dari global.owner); channel tidak dikonfigurasi di target.
// - generate/upload/relay lewat socket mentah ((sock.sock) || sock, pola target).
// Dipasang via adapter ESM (lib/plugin-compat.js); modul {config, handler}
// dinormalkan jadi handler + owner dari pluginConfig.isOwner.
// BELUM terverifikasi live (butuh kirim carousel sungguhan ke grup).
const { generateWAMessageFromContent, generateWAMessage, proto } = require('baileys');
const fs = require('node:fs');
const path = require('node:path');

const FEATURE_CREDIT = 'Fitur By: wabot-aq (adaptasi xorizn-bot)'

const pluginConfig = {
  name: 'jpmslide',
  alias: ['jpms'],
  category: 'owner',
  description: 'JPM carousel/slide ke semua grup yang diikuti bot',
  usage: '.jpmslide',
  example: '.jpmslide',
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 30,
  energi: 0,
  isEnabled: true,
}

function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

function jpmSettings() {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'lib', 'jpm.json'), 'utf8'))
    return {
      blacklist: Array.isArray(data.blacklist) ? data.blacklist : [],
      delay: typeof data.delay === 'number' ? data.delay : 4000,
    }
  } catch {
    return { blacklist: [], delay: 4000 }
  }
}

function findThumbnail() {
  const candidates = [
    path.join(process.cwd(), 'media', 'jpm-thumb.jpg'),
    path.join(process.cwd(), 'src', 'avatar_contact.png'),
  ]
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return fs.readFileSync(file)
    } catch {}
  }
  return null
}

async function handler(m, { sock, db }) {
  const raw = (sock && sock.sock) || sock
  const allGroups = await raw.groupFetchAllParticipating()
  const groupIDs = Object.keys(allGroups || {})
  if (!groupIDs.length) return m.reply('❌ Tidak ada grup yang diikuti bot.')

  const settings = jpmSettings()
  const blacklist = settings.blacklist
  const image = findThumbnail()
  if (!image) {
    return m.reply('❌ Thumbnail JPM belum tersedia. Simpan gambar di `media/jpm-thumb.jpg` di folder bot, lalu coba lagi.')
  }

  const processMsg = await m.reply(`⏳ *Memproses JPM Slide...*\nJumlah grup: ${groupIDs.length}\nTipe: Carousel Slide`)
  let sentCount = 0

  const ownerNumber = (global.owner && global.owner[0] ? String(global.owner[0]).replace(/\D/g, '') : '')
  const ownerLink = ownerNumber ? `https://wa.me/${ownerNumber}` : 'https://wa.me/'
  const dataSlide = [
    {
      title: '</> wabot-aq </>',
      caption: `* Bot WhatsApp multifungsi\n* Game, RPG, downloader, tools, AI\n\n*Hubungi owner:*\n${ownerLink}`,
      button: 'Hubungi Kami',
      source: ownerLink,
    },
    {
      title: '</> Informasi Bot </>',
      caption: '* Gunakan carousel ini untuk menampilkan informasi produk atau layanan.\n* Setiap kartu memiliki tombol URL yang dapat dibuka langsung.',
      button: 'Hubungi Owner',
      source: ownerLink,
    },
    {
      title: '</> wabot-aq 👑 </>',
      caption: 'Carousel slide JPM dengan beberapa kartu interaktif.\n\nGeser kartu untuk melihat informasi berikutnya.',
      button: 'Chat Owner',
      source: ownerLink,
    },
  ]

  for (const id of groupIDs) {
    if (blacklist.includes(id)) continue
    try {
      const cards = []
      for (const item of dataSlide) {
        const imgMsg = await generateWAMessage(m.chat, { image }, { upload: raw.waUploadToServer.bind(raw) })
        cards.push({
          body: proto.Message.InteractiveMessage.Body.fromObject({ text: item.caption }),
          header: proto.Message.InteractiveMessage.Header.fromObject({
            title: item.title,
            hasMediaAttachment: true,
            imageMessage: imgMsg.message.imageMessage,
          }),
          nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.fromObject({
            buttons: [{
              name: 'cta_url',
              buttonParamsJson: JSON.stringify({ display_text: item.button, url: item.source }),
            }],
          }),
        })
      }

      const bot = generateWAMessageFromContent(id, {
        viewOnceMessage: {
          message: {
            messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
            interactiveMessage: proto.Message.InteractiveMessage.fromObject({
              body: proto.Message.InteractiveMessage.Body.create({ text: '*📢 Informasi Terbaru*\n*Geser slide di bawah untuk melihat semua kartu.*' }),
              header: proto.Message.InteractiveMessage.Header.create({ hasMediaAttachment: false }),
              carouselMessage: proto.Message.InteractiveMessage.CarouselMessage.fromObject({ cards }),
            }),
          },
        },
      }, { userJid: m.sender })

      await raw.relayMessage(id, bot.message, { messageId: bot.key.id })
      sentCount++
      await delay(settings.delay || 4000)
    } catch (e) {
      console.error(`[JPM Slide] ${id}:`, e?.message || e)
    }
  }

  return m.reply(`✅ *JPM Slide Selesai!*\nBerhasil terkirim ke *${sentCount}* grup dari total *${groupIDs.length}* grup.`)
}

module.exports = wrapRichbot(pluginConfig, handler);
