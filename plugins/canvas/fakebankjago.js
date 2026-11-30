// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/canvas/fakebankjago.js -> plugins/canvas/fakebankjago.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch A 2026-11-29] Adaptasi xorizn-bot src/engine/nimbus/plugins/canvas/fakebankjago.js (ISC).
// skia-canvas dipertahankan (sumber memang memakainya; API Canvas/loadImage/FontLibrary + canvas.png terverifikasi di VPS). Path font "../data/..." di luar repo -> os.tmpdir()/fakebankjago.
// Kontrak target wabot-aq v2.7.0 (Baileys 7 + LegacyClient): m.react /
// m.isImage / m.isVideo / sock.sendMedia / sendImageAsSticker /
// sendStickerPack / config repo asal TIDAK ada — diganti helper
// lib/stage16-helpers.js (react lewat socket mentah, kirim gambar/
// stiker lewat conn.sendMessage/sendFile, PP lewat getProfilePicture).

const h = require('../../lib/stage16-helpers.js')
const react = (sock, m, emoji) => h.react(sock, m, emoji)
const { Canvas, loadImage, FontLibrary } = require('skia-canvas');
const fs = require('fs');
const os = require('os');
const path = require('path');
async function ensureFile(url, file) {
  const dir = path.dirname(file)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  if (!fs.existsSync(file)) {
    const res = await fetch(url)
    const buf = Buffer.from(await res.arrayBuffer())
    fs.writeFileSync(file, buf)
  }
}

async function generateImage(saldo, greet) {
  const bgUrl = "https://raw.githubusercontent.com/uploader762/dat2/main/uploads/52e39f-1773064858080.jpg"
  const fontUrl = "https://raw.githubusercontent.com/uploader762/dat2/main/uploads/49bbd8-1773045557233.otf"
  const font2Url = "https://raw.githubusercontent.com/uploader762/dat1/main/uploads/203827-1773063086445.ttf"

  const font1 = path.join(os.tmpdir(), "fakebankjago", "Fontspring-DEMO-ceraroundpro-medium.otf")
  const font2 = path.join(os.tmpdir(), "fakebankjago", "Roboto_Medium.ttf")

  await ensureFile(fontUrl, font1)
  await ensureFile(font2Url, font2)

  FontLibrary.use("CustomFont", font1)
  FontLibrary.use("GreetingFont", font2)

  const bgRes = await fetch(bgUrl)
  const bg = await loadImage(Buffer.from(await bgRes.arrayBuffer()))

  const canvas = new Canvas(bg.width, bg.height)
  const ctx = canvas.getContext("2d")

  ctx.drawImage(bg, 0, 0, bg.width, bg.height)

  const numberText = saldo
  const baseX = 2470
  const baseY = 894

  ctx.font = "125px CustomFont"
  ctx.fillStyle = "black"

  const numberWidth = ctx.measureText(numberText).width
  const numberX = baseX - numberWidth

  ctx.fillText(numberText, numberX, baseY)

  const rpText = "Rp"
  const rpWidth = ctx.measureText(rpText).width
  const rpX = numberX - rpWidth - 4

  ctx.fillText(rpText, rpX, baseY)

  ctx.font = "93px GreetingFont"
  ctx.fillStyle = "gray"

  ctx.fillText(greet, 98, 86)

  return await canvas.png
}
const pluginConfig = {
    name: 'fakebankjago',
    alias: ['fakebankjago', 'fkb'],
    category: 'canvas',
    description: 'Membuat gambar chat iPhone style',
    usage: '.fakebankjago <text>',
    example: '.fakebankjago Hai cantik',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 10,
    energi: 1,
    isEnabled: true
}

async function handler(m, { sock }) {
    const [nama,nominal] = m.text?.split(',')
    if (!nama || !nominal) {
        return m.reply(`*FAKE BANK*\n\n> Masukkan teks untuk chat\n\n\`Contoh: ${m.prefix}fakebank xorizn-bot,10000\``)
    }
    if(isNaN(nominal)) return m.reply(`*HARAP MASUKKAN ANGKA*`)
    react(sock, m, '🕕')
    
    try {
        const saldo = Number(nominal.replace(/[^0-9]/g, '')).toLocaleString('id-ID')
        const hour = new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false })
        const h = Number(hour)
        let waktu = 'Malam'
        if (h >= 4 && h < 11) waktu = 'Pagi'
        else if (h >= 11 && h < 15) waktu = 'Siang'
        else if (h >= 15 && h < 18) waktu = 'Sore'
        const fake = await generateImage(saldo, `Selamat ${waktu}, ${nama}`)
        await sock.sendMessage(m.chat, { image: fake }, { quoted: m })
        react(sock, m, '✅')
        
    } catch (error) {
        react(sock, m, '☢')
        m.reply('❌ Gagal memproses: ' + (error?.message || error))
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
