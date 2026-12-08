// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/maker/igstorypost.js -> plugins/maker/igstorypost.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 16 Batch B 2026-11-29] plugins-foreign/richbot/plugins/maker/igstorypost.js — Port richbot plugins/maker/igstorypost.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient): ElysiaRuntime tidak dipakai -> import dihapus; profilePictureUrl -> helper ppUrl; temp cwd -> os.tmpdir(); {image:{url:pathLokal}} -> dibaca jadi Buffer.
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const axios = require('axios')
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas')
const { writeFile, mkdir, readFile } = require('node:fs/promises')
const { existsSync, unlinkSync } = require('node:fs')
const os = require('node:os')
const { join } = require('node:path')

const { Sticker, StickerTypes } = require('wa-sticker-formatter')
const { wrapRichbot } = require('../../lib/richbot-wrap')
const rawSock = (conn) => (conn && conn.sock) || conn
async function react(conn, m, emoji) {
  try { await rawSock(conn).sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}
async function sendStickerBuf(conn, m, buffer, opts = {}) {
  const sticker = await new Sticker(buffer, { pack: opts.pack || global.packname || 'wabot-aq', author: opts.author || global.author || 'Nurutomo', type: StickerTypes.FULL, quality: 80 }).toBuffer()
  await rawSock(conn).sendMessage(m.chat, { sticker }, { quoted: m })
}
async function ppUrl(conn, jid) {
  try { return await conn.getProfilePicture(jid) } catch { return await rawSock(conn).profilePictureUrl(jid, 'image') }
}

  const pluginConfig = {
      name: 'igstorypost',
      alias: ['gstr'],
      category: "maker",
      description: 'Membuat gambar simulasi post Instagram Story dari foto profil dan gambarmu.',
      usage: '.igstorypost [kirim/reply gambar]',
      isOwner: false,
      isPremium: false,
      isGroup: false,
      isPrivate: false,
      cooldown: 5,
      energi: 2,
      isEnabled: true
  }

  const BG_URL     = 'https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/igstory/storyig.png'
  const FONT_URL   = 'https://github.com/rsms/inter/raw/refs/heads/master/docs/font-files/Inter-Medium.woff2'

  const ICON_URLS = {
    like:    'https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/igstory/like.svg',
    comment: 'https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/igstory/comment.svg',
    repost:  'https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/igstory/repost.svg',
    share:   'https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/igstory/share.svg',
    save:    'https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/igstory/save.svg',
    verify:  'https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/igstory/verifyig.svg',
  }
  const ICON_COLOR   = '#f9fdfe'
  const VERIFY_COLOR = '#0095F6'

  let fontsLoaded = false;
  let bgImgBuffer = null;
  let cachedIcons = null;

  const CANVAS_W = 1080
  const CANVAS_H = 1564
  const CANVAS_BG_COLOR = '#0c0f14'
  const OUTPUT_HEIGHT = 1400

  const ICON_SIZE = 80
  const BOTTOM_BAR_Y_OFFSET = 17
  const ICON_Y    = 1264 + BOTTOM_BAR_Y_OFFSET
  const GAP_ICON_TO_TEXT  = 24
  const GAP_TEXT_TO_ICON  = 43
  const DEFAULT_X = { like: 22, comment: 256, repost: 459, share: 688, save: 978 }

  const COUNT_FONT   = '500 43px InterIG'
  const COUNT_ZONE_Y = 1285 + BOTTOM_BAR_Y_OFFSET
  const COUNT_ZONE_H = 48

  const USERNAME_FONT   = '500 38px InterIG'
  const USERNAME_X      = 159
  const USERNAME_ZONE_Y = 58
  const USERNAME_ZONE_H = 59
  const VERIFY_SIZE      = 40
  const VERIFY_Y          = 71
  const GAP_USERNAME_VERIFY = 14

  const AVATAR_CX = 83.5, AVATAR_CY = 85.5, AVATAR_R = 48.5
  const AVATAR_DRAW = { x: 35, y: 37, w: 97, h: 97 }

  const MAIN_PHOTO_ZONE = { x: -3, y: 157, w: 1089, h: 1089 }
  const MAIN_PHOTO_BLUR = 28

  async function download(url) {
    const res = await axios.get(url, { responseType: 'arraybuffer', headers: { 'User-Agent': 'Mozilla/5.0' }, maxRedirects: 5 })
    return Buffer.from(res.data)
  }

  async function setupEnv() {
    if (!bgImgBuffer) bgImgBuffer = await download(BG_URL)
    if (!fontsLoaded) {
      GlobalFonts.register(await download(FONT_URL), 'InterIG')
      fontsLoaded = true;
    }

    if (cachedIcons) return cachedIcons;

    const icons = {}
    for (const [name, url] of Object.entries(ICON_URLS)) {
      const targetSize = name === 'verify' ? VERIFY_SIZE : ICON_SIZE

      const svgBuffer = await download(url)
      const color = name === 'verify' ? VERIFY_COLOR : ICON_COLOR

      const svgImg = await loadImage(svgBuffer)
      const targetW = targetSize * 3
      const targetH = targetSize * 3
      const c = createCanvas(targetW, targetH)
      const cx = c.getContext('2d')
      cx.drawImage(svgImg, 0, 0, targetW, targetH)
      cx.globalCompositeOperation = 'source-in'
      cx.fillStyle = color
      cx.fillRect(0, 0, targetW, targetH)

      icons[name] = await loadImage(await c.encode('png'))
    }
    cachedIcons = icons;
    return icons
  }

  function computeBottomBarLayout(ctx, { like, comment, repost }) {
    ctx.font = COUNT_FONT
    const likeX = DEFAULT_X.like
    const likeTextX = likeX + ICON_SIZE + GAP_ICON_TO_TEXT
    const likeTextW = ctx.measureText(String(like)).width

    const minCommentX = likeTextX + likeTextW + GAP_TEXT_TO_ICON
    const commentX = Math.max(DEFAULT_X.comment, minCommentX)
    const commentTextX = commentX + ICON_SIZE + GAP_ICON_TO_TEXT
    const commentTextW = ctx.measureText(String(comment)).width

    const minRepostX = commentTextX + commentTextW + GAP_TEXT_TO_ICON
    const repostX = Math.max(DEFAULT_X.repost, minRepostX)
    const repostTextX = repostX + ICON_SIZE + GAP_ICON_TO_TEXT
    const repostTextW = ctx.measureText(String(repost)).width

    const minShareX = repostTextX + repostTextW + GAP_TEXT_TO_ICON
    const shareX = Math.max(DEFAULT_X.share, minShareX)

    return {
      like:    { iconX: likeX,    textX: likeTextX },
      comment: { iconX: commentX, textX: commentTextX },
      repost:  { iconX: repostX,  textX: repostTextX },
      share:   { iconX: shareX },
      save:    { iconX: DEFAULT_X.save },
    }
  }

  function computeUsernameLayout(ctx, username) {
    ctx.font = USERNAME_FONT
    const textW = ctx.measureText(username).width
    const verifyX = USERNAME_X + textW + GAP_USERNAME_VERIFY
    return { textX: USERNAME_X, verifyX }
  }

  function drawIcon(ctx, img, x, y, size) {
    ctx.drawImage(img, x, y, size, size)
  }

  function drawCountText(ctx, text, x) {
    ctx.save()
    ctx.font = COUNT_FONT
    ctx.fillStyle = '#f9fdfe'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(text), x, COUNT_ZONE_Y + COUNT_ZONE_H / 2)
    ctx.restore()
  }

  function drawUsernameText(ctx, text, x) {
    ctx.save()
    ctx.font = USERNAME_FONT
    ctx.fillStyle = '#f9fdfe'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x, USERNAME_ZONE_Y + USERNAME_ZONE_H / 2)
    ctx.restore()
  }

  function drawAvatar(ctx, img) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(AVATAR_CX, AVATAR_CY, AVATAR_R, 0, Math.PI * 2)
    ctx.closePath()
    ctx.clip()
    const sw = img.width, sh = img.height
    const crop = Math.min(sw, sh)
    const sx = (sw - crop) / 2
    const sy = (sh - crop) / 2
    ctx.drawImage(img, sx, sy, crop, crop, AVATAR_DRAW.x, AVATAR_DRAW.y, AVATAR_DRAW.w, AVATAR_DRAW.h)
    ctx.restore()
  }

  function drawMainPhoto(ctx, img, zone, blurPx = MAIN_PHOTO_BLUR) {
    const { x, y, w, h } = zone
    const imgRatio = img.width / img.height
    const boxRatio = w / h

    ctx.save()
    ctx.beginPath()
    ctx.rect(x, y, w, h)
    ctx.clip()

    let cw, ch
    if (imgRatio > boxRatio) {
      ch = h
      cw = ch * imgRatio
    } else {
      cw = w
      ch = cw / imgRatio
    }
    ctx.filter = `blur(${blurPx}px)`
    ctx.drawImage(img, x - (cw - w) / 2, y - (ch - h) / 2, cw, ch)
    ctx.filter = 'none'

    let fw, fh
    if (imgRatio > boxRatio) {
      fw = w
      fh = fw / imgRatio
    } else {
      fh = h
      fw = fh * imgRatio
    }
    ctx.drawImage(img, x + (w - fw) / 2, y + (h - fh) / 2, fw, fh)

    ctx.restore()
  }

  async function generateIgStory(profileBuffer, mainBuffer, username, like, comment, repost, outPath) {
    const icons = await setupEnv()

    const bgImg = await loadImage(bgImgBuffer)
    const avatarImg = await loadImage(profileBuffer)
    const photoImg = await loadImage(mainBuffer)

    const canvas = createCanvas(CANVAS_W, CANVAS_H)
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = CANVAS_BG_COLOR
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
    ctx.drawImage(bgImg, 0, 0, CANVAS_W, CANVAS_H)

    drawMainPhoto(ctx, photoImg, MAIN_PHOTO_ZONE)
    drawAvatar(ctx, avatarImg)

    const uLayout = computeUsernameLayout(ctx, username)
    drawUsernameText(ctx, username, uLayout.textX)
    drawIcon(ctx, icons.verify, uLayout.verifyX, VERIFY_Y, VERIFY_SIZE)

    const bar = computeBottomBarLayout(ctx, { like, comment, repost })
    drawIcon(ctx, icons.like, bar.like.iconX, ICON_Y, ICON_SIZE)
    drawCountText(ctx, like, bar.like.textX)
    drawIcon(ctx, icons.comment, bar.comment.iconX, ICON_Y, ICON_SIZE)
    drawCountText(ctx, comment, bar.comment.textX)
    drawIcon(ctx, icons.repost, bar.repost.iconX, ICON_Y, ICON_SIZE)
    drawCountText(ctx, repost, bar.repost.textX)
    drawIcon(ctx, icons.share, bar.share.iconX, ICON_Y, ICON_SIZE)
    drawIcon(ctx, icons.save, bar.save.iconX, ICON_Y, ICON_SIZE)

    const cropH = Math.min(OUTPUT_HEIGHT, CANVAS_H)
    const finalCanvas = createCanvas(CANVAS_W, cropH)
    const finalCtx = finalCanvas.getContext('2d')
    finalCtx.drawImage(canvas, 0, 0, CANVAS_W, cropH, 0, 0, CANVAS_W, cropH)

    await writeFile(outPath, await finalCanvas.encode('png'))
    return outPath
  }

  async function handler(m, { sock }) {
      try {
          let targetImgBuffer = null;
          try {
              if (m.quoted && typeof m.quoted.download === 'function') {
                  targetImgBuffer = await m.quoted.download();
              } else if (typeof m.download === 'function' && (m.isMedia || m.mtype === 'imageMessage' || m.type === 'imageMessage')) {
                  targetImgBuffer = await m.download();
              }
          } catch (e) { }

          if (!targetImgBuffer) {
              return m.reply(
                  `📸 *FITUR IG STORY POST*\n\n` +
                  `Sistem ini akan membuat simulasi gambar postingan Instagram Story menggunakan foto yang kamu kirimkan.\n\n` +
                  `*CARA PENGGUNAAN:*\n` +
                  `- Kirimkan gambar langsung dengan caption \`${m.prefix}igstory\`\n` +
                  `- Atau balas (*reply*) pesan gambar yang sudah ada dengan perintah \`${m.prefix}igstory\`\n\n` +
                  `_Bot akan otomatis memasukkan nama pengguna, foto profilmu, beserta detail interaksi seperti jumlah suka dan komentar secara acak!_`
              );
          }

          await react(sock, m, '🕕');

          let ppUrl;
          try {
              ppUrl = await ppUrl(sock, m.sender);
          } catch (e) { ppUrl = 'https://i.ibb.co/3Fh9Q6M/empty-profile.png';
          }

          let ppBuffer;
          try {
              ppBuffer = await download(ppUrl);
          } catch (e) { ppBuffer = targetImgBuffer;
          }

          const username = m.pushName || 'Someone';
          const like = Math.floor(Math.random() * 900) + 100;
          const comment = Math.floor(Math.random() * 90) + 10;
          const repost = Math.floor(Math.random() * 50) + 1;

          const tempDir = join(os.tmpdir(), 'wabot-igstory');
          if (!existsSync(tempDir)) await mkdir(tempDir, { recursive: true });

          const outPath = join(tempDir, `igstory_post_${Date.now()}.png`);

          await generateIgStory(ppBuffer, targetImgBuffer, username, like, comment, repost, outPath);

          await rawSock(sock).sendMessage(m.chat, { image: await readFile(outPath) }, { quoted: m });

          if (existsSync(outPath)) unlinkSync(outPath);
          await react(sock, m, '✅');

      } catch (e) { bgImgBuffer = null;
          cachedIcons = null;
          fontsLoaded = false;
          console.error(e);
          await react(sock, m, '❌');
          m.reply(`❌ *GAGAL MEMPROSES GAMBAR*\n\nMaaf, terjadi kesalahan saat mencoba membuat gambar IG Story. Pastikan gambar yang dikirim valid dan coba lagi beberapa saat.`);
      }
  }
module.exports = wrapRichbot(pluginConfig, handler)