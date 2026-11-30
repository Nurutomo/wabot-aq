// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/fun/wa-canvas.js -> plugins/fun/wa-canvas.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch F 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/zenith/plugins/fun/wa-canvas.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Hapus impor config / ZENITH_CORE_CONFIG (tidak ada di target); contextInfo
//   newsletter (saluran) dibuang — kirim gambar+caption biasa.
// - BG_URL (files.cloudkuimages.guru) MATI (curl 000 dari VPS 2026-11-29) ->
//   background digambar prosedural dengan canvas (tema gelap WhatsApp).
//   Bila BG hidup pun, diambil via axios->Buffer dulu (loadImage URL tidak
//   diandalkan), gagal -> fallback prosedural.
// - m.react tidak ada di target -> m.react?.(...); m.isImage/m.quoted.type
//   tidak ada -> pakai mtype; kirim via socket Baileys mentah bila ada.
// - canvas.toBuffer('image/png') sinkron di @napi-rs/canvas (terverifikasi).
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const axios = require('axios');

const pluginConfig = {
  name: 'wa-canvas',
  alias: ['fakewaprofile', 'waca', 'fkw'],
  category: 'fun',
  description: 'Buat fake WhatsApp profile card',
  usage: '.wa-canvas <nama> | <nomor> | [status]',
  example: '.wa-canvas John Doe | 6281234567890 | Available',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 15,
  energi: 1,
  isEnabled: true
}

const BG_URL = 'https://files.cloudkuimages.guru/images/3W4zr6dp.jpg'
const FALLBACK_PP = 'https://telegra.ph/file/1ecdb5a0aee62ef17d7fc.jpg'

function formatNomor (nomor) {
  nomor = String(nomor || '').replace(/[^0-9]/g, '')
  if (nomor.startsWith('0')) nomor = '62' + nomor.slice(1)
  if (!nomor.startsWith('62')) nomor = '62' + nomor

  const kode = `+${nomor.slice(0, 2)}`
  const prefix = nomor.slice(2, 5)
  const tengah = nomor.slice(5, 9)
  const akhir = nomor.slice(9)
  return `${kode} ${prefix}-${tengah}-${akhir}`
}

// Background prosedural (BG_URL sumber mati): layar profil WA gelap 1080x1920.
function drawFallbackBackground () {
  const W = 1080
  const H = 1920
  const canvas = createCanvas(W, H)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#111b21'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#1f2c34'
  ctx.fillRect(0, 0, W, 150)
  ctx.fillStyle = '#8696a0'
  ctx.font = '44px Arial'
  ctx.fillText('‹', 40, 100)
  ctx.fillStyle = '#e9edef'
  ctx.font = 'bold 44px Arial'
  ctx.fillText('Profil', 110, 100)
  ctx.fillStyle = '#1f2c34'
  ctx.fillRect(0, 560, W, 120)
  ctx.fillStyle = '#8696a0'
  ctx.font = '36px Arial'
  ctx.fillText('Nama', 165, 745)
  ctx.fillText('Status', 165, 895)
  ctx.fillText('Nomor', 165, 1045)
  return { canvas, ctx }
}

async function handler (m, { sock, conn }) {
  const client = conn || sock
  const raw = (client && client.sock) || client
  const text = m.text?.trim()

  if (!text || text.split('|').length < 2) {
    return m.reply(
      '📱 *ꜰᴀᴋᴇ ᴡᴀ ᴘʀᴏꜰɪʟᴇ*\n\n' +
      '> Buat fake WhatsApp profile card\n\n' +
      '╭┈┈⬡「 📋 *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ* 」\n' +
      `┃ ${m.prefix}wa-canvas Nama | Nomor | Status\n` +
      '╰┈┈┈┈┈┈┈⬡\n\n' +
      '*ᴄᴏɴᴛᴏʜ:*\n' +
      `> ${m.prefix}wa-canvas John Doe | 6281234567890\n` +
      `> ${m.prefix}wa-canvas John | 081234567890 | Sibuk\n\n` +
      '> _Status bersifat opsional (default: Sibuk)_'
    )
  }

  const parts = text.split('|').map(v => v.trim())
  const nama = parts[0]
  const nomor = parts[1]
  const status = parts[2] || 'Sibuk'

  if (!nama || !nomor) {
    return m.reply('❌ Nama dan nomor wajib diisi.')
  }

  await m.react?.('⏳')

  try {
    let ppBuffer

    if (m.mtype === 'imageMessage' || (m.quoted && m.quoted.mtype === 'imageMessage')) {
      ppBuffer = m.quoted ? await m.quoted.download() : await m.download()
    } else {
      try {
        const ppUrl = await client.profilePictureUrl(m.sender, 'image')
        const res = await axios.get(ppUrl, { responseType: 'arraybuffer', timeout: 10000 })
        ppBuffer = Buffer.from(res.data)
      } catch {
        const res = await axios.get(FALLBACK_PP, { responseType: 'arraybuffer', timeout: 10000 })
        ppBuffer = Buffer.from(res.data)
      }
    }

    let background = null
    try {
      const res = await axios.get(BG_URL, { responseType: 'arraybuffer', timeout: 10000 })
      background = await loadImage(Buffer.from(res.data))
    } catch {
      background = null
    }

    const avatar = await loadImage(ppBuffer)

    let canvas
    let ctx
    if (background) {
      canvas = createCanvas(background.width, background.height)
      ctx = canvas.getContext('2d')
      ctx.drawImage(background, 0, 0, canvas.width, canvas.height)
    } else {
      const fb = drawFallbackBackground()
      canvas = fb.canvas
      ctx = fb.ctx
    }

    const avatarSize = 350
    const avatarX = (canvas.width - avatarSize) / 2
    const avatarY = 163

    ctx.save()
    ctx.beginPath()
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2)
    ctx.closePath()
    ctx.clip()
    ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize)
    ctx.restore()

    const startY = 760
    const gapY = 150

    ctx.textAlign = 'left'
    ctx.font = '30px Arial'
    ctx.fillStyle = '#e9edef'

    ctx.fillText(nama, 165, startY + 25)
    ctx.fillText(status, 165, startY + gapY + 25)
    ctx.fillText(formatNomor(nomor), 165, startY + gapY * 2 + 25)

    ctx.fillStyle = '#25D366'
    ctx.fillText('Instagram', 165, startY + gapY * 3 + 26)

    const buffer = canvas.toBuffer('image/png')

    await raw.sendMessage(m.chat, {
      image: buffer,
      caption: `✅ *ꜰᴀᴋᴇ ᴡʜᴀᴛsᴀᴘᴘ ᴘʀᴏꜰɪʟᴇ*\n\n> 📱 ${nama}\n> 📞 ${formatNomor(nomor)}\n> 💬 ${status}`
    }, { quoted: m })

    await m.react?.('✅')
  } catch (err) {
    console.error('[WA-Canvas] Error:', err.message)
    await m.react?.('❌')
    return m.reply(`❌ *ɢᴀɢᴀʟ*\n\n> ${err.message}`)
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
