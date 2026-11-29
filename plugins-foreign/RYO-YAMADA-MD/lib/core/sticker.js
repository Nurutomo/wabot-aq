// [Stage 13 Batch A 2026-11-29] Shim: RYO-YAMADA-MD lib/core/sticker.js
// dipetakan ke lib/sticker.js target (CommonJS: sticker + addExif).
// Dipakai oleh plugins/sticker/tiktoksticker.js dan plugins/sticker/bratimg.js.
// Tanda tangan sama dengan sumber RYO: sticker(img, url, packname, author),
// addExif(webpSticker, packname, author, ...).
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const target = require('../../../../lib/sticker.js')

// Jangan destructure langsung: sticker() memakai this.support, jadi harus
// dipanggil sebagai method target (kalau tidak: 'Cannot read properties of undefined (reading ffmpeg)').
export const sticker = (...a) => target.sticker(...a)
export const addExif = (...a) => target.addExif(...a)
export default (...a) => target.sticker(...a)
