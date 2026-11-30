/**
 * Shim `../lib/uploadFile.js` (RTXZY-MD) -> bot ini.
 * Bentuknya sama (default export: fungsi async buffer -> URL). Bedanya hanya
 * penyedia cadangan: RTXZY memakai file.botcahx.eu.org + catbox, bot ini
 * memakai storage.restfulapi.my.id + file.io. Untuk plugin pemakai, hasilnya
 * sama: sebuah URL berkas.
 */
import uploadFile from '../../lib/uploadFile.js'

export default uploadFile
