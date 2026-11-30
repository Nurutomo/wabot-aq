// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// Adapter ESM RTXZY-MD plugins/tools-resize.js (MIT). Perintah: resize.
// Ubah ukuran gambar (reply/caption) + kirim hasil + link upload.
// Adaptasi: jimp 1.7.0 ({ Jimp }, properti width/height, resize objek,
// getBuffer png); conn.resize (tidak ada di LegacyClient) diganti
// resize jimp; sendFile diberi nama berkas (null membuat
// LegacyClient crash di path.extname).
const { Jimp } = require('jimp')
const uploadImage = require('../../lib/uploadImage.js')
const uploadFile = require('../../lib/uploadFile.js')

let handler = async (m, { conn, usedPrefix, args }) => {
    let toWidth = args[0]
    let toHeight = args[1]
    if (!toWidth) throw 'Please provide the width.'
    if (!toHeight) throw 'Please provide the height.'
    let quotedMsg = m.quoted ? m.quoted : m
    let mime = (quotedMsg.msg || quotedMsg).mimetype || ''
    if (!mime) throw "Media not found."

    let media = await quotedMsg.download()
    let isMedia = /image\/(png|jpe?g|gif)|video\/mp4/.test(mime)
    if (!isMedia) throw `The "${mime}" type is not supported.`
    let link = await (isMedia ? uploadImage : uploadImage)(media)
    let source = await Jimp.read(media)
    let size = {
        before: {
            height: source.height,
            width: source.width
        },
        after: { 
            height: toHeight,
            width: toWidth,
        }
    }
    const resized = await Jimp.read(media)
    resized.resize({ w: Number(toWidth), h: Number(toHeight) })
    let compres = await resized.getBuffer('image/png')
    let linkCompres = await (isMedia ? uploadImage : uploadImage)(compres)
    conn.sendFile(m.chat, compres, 'resize.png', `
• BEFORE
*+* Width : ${size.before.width}
*+* Height : ${size.before.height}

• AFTER
*+* Width : ${size.after.width}
*+* Height : ${size.after.height}

• LINK
*+* Original: ${link}
*+* Compressed: ${linkCompres}`, m)
}

handler.help = ['resize <width> <height> (reply|caption)']
handler.tags = ['tools']
handler.command = /^(resize)$/i

module.exports = handler
