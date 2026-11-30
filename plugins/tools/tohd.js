// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/tools/tohd.js -> plugins/tools/tohd.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - sock/example/reply/global.mess (tak ada di ctx/target) -> conn/m.reply/teks tetap.
// - react 2-arg -> 3-arg; ffmpeg via execFile array (tanpa shell), file temp di os.tmpdir.
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFile } = require('child_process')
const { promisify } = require('util')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "tohd",
    alias: [],
    category: "tools",
    description: "tohd <reply video / dokumen foto/video>",
    usage: ".tohd <reply video / dokumen foto/video>",
    example: ".tohd <reply video / dokumen foto/video>",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const execFileAsync = promisify(execFile)

  const react = (client, m, text) => client.sendMessage(m.chat, { react: { text, key: m.key } }, { quoted: m }).catch(() => null)

  async function handler(m, { conn }) {
      if (!m.quoted) return m.reply('Balas video atau dokumen (foto/video) dengan perintah ini.')

      const q = m.quoted
      const isVideo = q.mtype === 'videoMessage'

      if (q.mtype !== 'documentMessage' && !isVideo) {
          return m.reply('Reply video, atau file foto/video yang dikirim dalam bentuk *Dokumen*!')
      }

      const mime = (q.msg || q).mimetype || (isVideo ? 'video/mp4' : '')

      if (!mime.includes('image') && !mime.includes('video')) {
          return m.reply('Dokumen yang direply bukan format foto atau video!')
      }

      await react(conn, m, '⏳')
      await m.reply('⏳ Tunggu sebentar...')

      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      const tempIn = path.join(os.tmpdir(), `swhd_in_${id}.mp4`)
      const tempOut = path.join(os.tmpdir(), `swhd_out_${id}.mp4`)

      try {
          const buffer = await q.download()
          if (!Buffer.isBuffer(buffer) || !buffer.length) throw new Error('Gagal mengunduh dokumen')

          if (mime.includes('image')) {
              await conn.sendMessage(m.chat, {
                  image: buffer,
                  caption: `乂  *SW HD*\n\nSiap di-forward ke status WhatsApp!`
              }, { quoted: m })
          } else {
              fs.writeFileSync(tempIn, buffer)

              await execFileAsync('ffmpeg', [
                  '-y', '-i', tempIn,
                  '-c:v', 'libx264', '-crf', '20', '-preset', 'slow',
                  '-c:a', 'aac', '-b:a', '128k',
                  '-vf', "scale='min(720,iw)':-2",
                  '-pix_fmt', 'yuv420p',
                  tempOut
              ])

              await conn.sendMessage(m.chat, {
                  video: fs.readFileSync(tempOut),
                  caption: `乂  *Proses di selesaikan*`
              }, { quoted: m })
          }

          await react(conn, m, '')
      } catch (e) {
          console.error('[SWHD ERROR]', e)
          await react(conn, m, '')
          await m.reply('Terjadi kesalahan saat memproses dokumen.')
      } finally {
          for (const f of [tempIn, tempOut]) fs.promises.unlink(f).catch(() => null)
      }
  }
module.exports = wrapRichbot(pluginConfig, handler)