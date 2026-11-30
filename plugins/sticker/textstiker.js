// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/sticker/attp.js -> plugins/sticker/textstiker.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 16 Batch A 2026-11-29] Adaptasi richbot plugins/sticker/attp.js (ISC, atribusi arthazy).
// Bridge ElysiaRuntime dihapus (packname/author dari global target); font Inter-Bold repo asal tidak ada -> DejaVuSans-Bold sistem; sendImageAsSticker -> lib/sticker.js target; reply ctx tidak ada -> m.reply.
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
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const pluginConfig = {
    name: "textstiker",
    alias: ["stikeranim", "stim"],
    category: "sticker",
    description: "attp <teks>",
    usage: ".textstiker <teks>",
    example: ".textstiker <teks>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

const execFileAsync = promisify(execFile)
const FONT_FILE = fs.existsSync('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
  ? '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' : ''
const COLORS = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#00c7ff', '#3d5afe', '#aa44ff', '#ff2d95']
const SIZE = 512

let ffmpegBin = 'ffmpeg'
try { ffmpegBin = require('@ffmpeg-installer/ffmpeg').path || 'ffmpeg' } catch {}

let busy = 0

async function handler(m, { sock, text, prefix, usedPrefix }) {
  const p = usedPrefix ?? prefix ?? '.'
  const raw = String(text || '').trim()
  if (!raw) return m.reply(`✨ *ATTP*\n\nStiker teks animasi.\nContoh: ${p}textstiker Halo semua`)
  if (raw.length > 100) return m.reply('❌ Teks terlalu panjang (maksimal 100 huruf).')
  if (busy >= 2) return m.reply('⏳ Lagi ramai, coba lagi sebentar ya.')

  let canvasLib
  try { canvasLib = await import('@napi-rs/canvas') } catch {
    return m.reply('❌ Fitur ini butuh @napi-rs/canvas, belum terpasang di server.')
  }
  const { createCanvas, GlobalFonts } = canvasLib.default ?? canvasLib
  if (FONT_FILE) { try { GlobalFonts.registerFromPath(FONT_FILE, 'AttpFont') } catch {} }

  busy++
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'attp-'))
  try {
    const canvas = createCanvas(SIZE, SIZE)
    const ctx = canvas.getContext('2d')
    const family = '"AttpFont", Impact, "Arial Black", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'

    const words = raw.split(/\s+/).filter(Boolean)
    let size = 170, lines = []
    for (; size >= 24; size -= 4) {
      ctx.font = `bold ${size}px ${family}`
      lines = []
      let line = ''
      for (const w of words) {
        const t = line ? `${line} ${w}` : w
        if (ctx.measureText(t).width <= SIZE * 0.92 || !line) line = t
        else { lines.push(line); line = w }
      }
      if (line) lines.push(line)
      const ok = lines.every(l => ctx.measureText(l).width <= SIZE * 0.94) && lines.length * size * 1.15 <= SIZE * 0.92
      if (ok) break
    }

    const lh = size * 1.15
    const startY = SIZE / 2 - ((lines.length - 1) * lh) / 2
    ctx.font = `bold ${size}px ${family}`
    ctx.lineWidth = Math.max(4, size / 9)

    for (let f = 0; f < COLORS.length; f++) {
      ctx.clearRect(0, 0, SIZE, SIZE)
      ctx.strokeStyle = '#000000'
      ctx.fillStyle = COLORS[f]
      lines.forEach((l, i) => {
        ctx.strokeText(l, SIZE / 2, startY + i * lh)
        ctx.fillText(l, SIZE / 2, startY + i * lh)
      })
      fs.writeFileSync(path.join(dir, `f${f}.png`), canvas.toBuffer('image/png'))
    }

    const out = path.join(dir, 'out.webp')
    await execFileAsync(ffmpegBin, [
      '-y', '-hide_banner', '-nostdin', '-loglevel', 'error',
      '-framerate', '6', '-i', path.join(dir, 'f%d.png'),
      '-vcodec', 'libwebp', '-lossless', '1', '-loop', '0',
      '-preset', 'default', '-an', '-vsync', '0',
      '-s', `${SIZE}:${SIZE}`, out
    ], { timeout: 60000 })

    await h.sendImageAsSticker(sock, m.chat, fs.readFileSync(out), m, {
      packname: global.packname || '', author: global.author || ''
    })
  } catch (e) {
    console.error('[attp]', e?.message || e)
    return m.reply('❌ Gagal membuat stiker animasi. Pastikan ffmpeg dengan dukungan webp terpasang.')
  } finally {
    busy--
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
module.exports = wrapRichbot(pluginConfig, handler)