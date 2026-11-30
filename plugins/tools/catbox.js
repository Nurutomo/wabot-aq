// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Ditulis ulang in-memory: sumber menulis media ke os.tmpdir() lalu mengunggah
//   via stream dan menghapusnya. Versi ini mengunggah Buffer langsung (tanpa file
//   sementara di disk).
const axios = require('axios')
const FormData = require('form-data')

let handler = async (m, { conn, usedPrefix, command }) => {
  let q = m.quoted || m
  let mime = (q.msg || q).mimetype || ''
  if (!mime) throw `Balas media dengan perintah *${usedPrefix + command}*`

  try {
    const media = await q.download()
    if (!media?.length) throw new Error('media kosong')
    const ext = mime.split('/')[1] || 'bin'

    const form = new FormData()
    form.append('reqtype', 'fileupload')
    form.append('fileToUpload', media, { filename: `upload-${Date.now()}.${ext}` })

    const { data } = await axios.post('https://catbox.moe/user/api.php', form, {
      headers: form.getHeaders(),
      timeout: 60000,
    })

    const url = String(data || '').trim()
    if (!/^https?:\/\//.test(url)) throw new Error('respons catbox tidak berisi URL: ' + url.slice(0, 120))
    m.reply(`✅ *Upload berhasil!*\n${url}`)
  } catch (err) {
    console.error('❌ Error upload:', err?.message || err)
    throw '❌ Gagal upload ke catbox.moe'
  }
}

handler.help = ['catbox']
handler.tags = ['tools']
handler.command = /^catbox$/i
handler.limit = true

module.exports = handler