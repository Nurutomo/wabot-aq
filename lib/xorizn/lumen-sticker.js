// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/lib/sticker.js -> lib/xorizn/lumen-sticker.js.
// Format sumber: export-other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch A 2026-11-29] Shim: xorizn-bot src/engine/lumen/lib/sticker.js
// dipetakan ke lib/sticker.js target (CommonJS: sticker + addExif).
// Dipakai oleh src/engine/lumen/plugins/sticker/sticker-stikwiki.js.
// Tanda tangan: sticker(img, url, packname, author), addExif(webpSticker, packname, author, ...).

const target = require('../sticker.js')

// Jangan destructure langsung: sticker() memakai this.support, jadi harus
// dipanggil sebagai method target (kalau tidak: 'Cannot read properties of undefined (reading ffmpeg)').
const sticker = (...a) => target.sticker(...a)
const addExif = (...a) => target.addExif(...a)

module.exports = (...a) => target.sticker(...a);
module.exports.sticker = sticker;
module.exports.addExif = addExif;
