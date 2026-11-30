// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch B 2026-11-29] uguu — RYO-YAMADA-MD plugins/tools/uguu.js; verbatim; memakai shim lib/scrape/uguu.js (uguu.se terverifikasi live: upload 200).
const { uguu } = require('../../lib/api/scrapers/uguu')

let handler = async (m) => {
  const q = m.quoted || m
  const mime = (q.msg || q).mimetype || ''

  if (!mime) return m.reply('Reply media')

  await m.reply('wait')

  try {
    const buffer = await q.download()

    const ext = mime.split('/')[1]?.split(';')[0] || 'bin'
    const filename =
      q.fileName ||
      `file.${ext}`

    const { url } = await uguu(buffer, filename, mime)

    await m.reply(url)
  } catch (e) {
    console.error(e)
    m.reply(`Gagal upload\n\n${e.message}`)
  }
}

handler.help = ['uguu']
handler.tags = ['tools']
handler.command = /^uguu$/i
handler.limit = false

module.exports = handler