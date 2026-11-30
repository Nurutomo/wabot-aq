// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/canvas/fakedana.js -> plugins/canvas/fakedana.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 16 Batch A 2026-11-29] Adaptasi richbot plugins/canvas/fakedana.js (ISC, atribusi arthazy).
// Error helper repo asal dihapus; sendMedia -> sendMessage image; react via helper.
// Kontrak target wabot-aq v2.7.0 (Baileys 7 + LegacyClient): m.react /
// m.isImage / m.isVideo / sock.sendMedia / sendImageAsSticker /
// sendStickerPack / config repo asal TIDAK ada — diganti helper
// lib/stage16-helpers.js (react lewat socket mentah, kirim gambar/
// stiker lewat conn.sendMessage/sendFile, PP lewat getProfilePicture).
const h = require('../../lib/stage16-helpers.js')
const { wrapRichbot } = require('../../lib/richbot-wrap')
const react = (sock, m, emoji) => h.react(sock, m, emoji)
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas')
try {
  GlobalFonts.registerFromPath(process.cwd() + '/assets/fonts/Epep.ttf', 'CartoonVibes')
} catch (e) {
  console.warn('[fakedana] font assets/fonts/Epep.ttf tidak ditemukan, pakai font bawaan')
}

async function generate(angka) {
  const bg = await loadImage('https://raw.githubusercontent.com/uploader762/dat3/main/uploads/9c18e0-1772932032348.jpg')
  const logo = await loadImage('https://raw.githubusercontent.com/uploader762/dat3/main/uploads/d0f081-1772929197100.png')

  const canvas = createCanvas(bg.width, bg.height)
  const ctx = canvas.getContext('2d')

  ctx.drawImage(bg, 0, 0)

  ctx.font = '205px CartoonVibes'
  ctx.fillStyle = 'white'
  ctx.textBaseline = 'top'

  const x = 664
  const y = 293

  ctx.fillText(angka, x, y)

  const textWidth = ctx.measureText(angka).width
  const jarak = 11
  const logoSize = 370
  const offsetY = -31

  const logoX = x + textWidth + jarak
  const logoY = y + offsetY

  ctx.drawImage(logo, logoX, logoY, logoSize, logoSize)

  return canvas.toBuffer('image/png')
}
const pluginConfig = {
    name: 'fakedana',
    alias: ['danafake', 'fkd', 'dan'],
    category: 'canvas',
    description: 'Membuat gambar fake dana',
    usage: '.fakedana <text>',
    example: '.fakedana Hai cantik',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 1,
    isEnabled: true
}

async function handler(m, { sock }) {
    const nominal = m.text
    if (!nominal) {
        return m.reply(`*FAKE DANA*\n\n\`Contoh: ${m.prefix}fakedana 10000\``)
    }
    if(isNaN(nominal)) return m.reply(`*HARAP MASUKKAN ANGKA*`)
    react(sock, m, '🕕')

    try {
        const saldo = Number(nominal.replace(/[^0-9]/g, '')).toLocaleString('id-ID')
        const fake = await generate(saldo)
        await sock.sendMessage(m.chat, { image: fake }, { quoted: m })
        react(sock, m, '✅')

    } catch (error) {
        react(sock, m, '☢')
        m.reply('❌ Gagal memproses: ' + (error?.message || error))
    }
}
module.exports = wrapRichbot(pluginConfig, handler)