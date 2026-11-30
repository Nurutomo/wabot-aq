/**
 * Shim `../lib/uploadImage.js` (RTXZY-MD) -> bot ini.
 * RTXZY mengunggah gambar ke telegra.ph; bot ini melakukan hal yang sama
 * di `lib/uploadImage.js`, jadi cukup diteruskan apa adanya.
 */
import uploadImage from '../../lib/uploadImage.js'

export default uploadImage
