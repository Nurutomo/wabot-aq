// Adapter ESM RTXZY-MD plugins/tools-cekresolusi.js (MIT).
// Perintah: cekreso, cekresolution. Tampilkan resolusi gambar + link
// upload-nya. Adaptasi: jimp 1.7.0 ({ Jimp }, properti width/height);
// uploadImage via shim plugins-foreign/lib (telegra.ph); guard video
// (jimp tidak bisa membaca video, sumber akan crash).
import { Jimp } from 'jimp'
import uploadImage from '../../lib/uploadImage.js'
import uploadFile from '../../lib/uploadFile.js'

let handler = async (m, { conn, usedPrefix }) => {
	
let q = m.quoted ? m.quoted : m
let mime = (q.msg || q).mimetype || ''
if (!mime) throw "where the media?"

let media = await q.download()
let isMedia = /image\/(png|jpe?g|gif)|video\/mp4/.test(mime)
let link = await (isMedia ? uploadImage : uploadImage)(media)

if (!/^image\//.test(mime)) throw 'Hanya gambar yang bisa dicek resolusinya (video tidak didukung).'
let source = await Jimp.read(media)
let height = source.height
let width = source.width

m.reply(`*_RESOLUSI:_* ${width} x ${height}

*> Lebar :* ${width}
*> Tinggi :* ${height}

*> Link :* ${link}`)
}
handler.help = ['cekresolution *<foto>*', 'cekreso *<foto>*']
handler.tags = ['tools']
handler.command = /^(cekreso(lution)?)$|^ckrs$|^ceo$/i

export default handler
