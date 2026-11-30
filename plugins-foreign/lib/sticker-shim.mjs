// [Stage 13 Batch D 2026-11-29] Shim sticker target (lib/sticker.js, CJS) untuk plugin ESM asing.
// Memakai createRequire supaya `this.support` di lib/sticker.js tetap terikat ke module.exports-nya.
// Dipakai emojimix batch ini (pengganti RYO lib/core/sticker.js yang butuh fluent-ffmpeg/node-webpmux/gm).
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const stickerLib = require('../../lib/sticker.js')
export function sticker(...args) { return stickerLib.sticker(...args) }
export function addExif(...args) { return stickerLib.addExif(...args) }
export const support = stickerLib.support
