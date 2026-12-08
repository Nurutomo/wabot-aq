// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch A 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchA.md).
// m.react -> m.react?.
const axios = require('axios')
const FormData = require('form-data')

let handler = async (m, { conn }) => {
  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || ''

  if (!mime) return m.reply('✨ Reply/kirim file yang mau diupload.')

  try {
    await m.react?.('✨')

    let buffer = await q.download()
    if (!buffer) throw 'Gagal download media'

    let ext = mime.split('/')[1] || 'bin'
    let filename = `upload_${Date.now()}.${ext}`

    const form = new FormData()
    form.append('file', buffer, filename)

    const { data } = await axios.post(
      'https://cdn.nekohime.site/upload',
      form,
      { headers: form.getHeaders() }
    )

    if (!data?.files?.length) throw 'Upload gagal'

    let url = data.files[0].url || data.files[0]

    await conn.sendMessage(m.chat, { text: `✨ *Berhasil Upload ke CDN!*\n\n✨ ${url}` }, { quoted: m })

  } catch (e) {
    console.error(e)
    m.reply('✨ Gagal upload ke CDN.')
  }
}

handler.help = ['tourl']
handler.tags = ['tools']
handler.command = /^tourl$/i
handler.limit = false
handler.register = false

module.exports = handler