const express = require('express')
const { request } = require('../http')
const { asyncHandler, requireParam, callUpstream } = require('../errors')

const TWEMOJI = 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72'
const OPENMOJI = 'https://cdn.jsdelivr.net/gh/hfg-gmuend/openmoji@14.0.0/color/72x72'
const CHECK_TIMEOUT_MS = 8000

// Semua tipe yang dikenali plugin sticker/semoji.js.
const TYPES = [
  'apple', 'google', 'samsung', 'microsoft', 'whatsapp', 'twitter',
  'facebook', 'joypixels', 'openmoji', 'emojidex', 'messenger', 'lg',
  'htc', 'mozilla', 'softbank', 'docomo', 'au_by_kddi',
]

/**
 * Ubah satu emoji menjadi kode Twemoji (codepoint hex dipisah '-', tanpa FE0F).
 * Contoh: 😎 -> '1f60e', ❤️ -> '2764', 👍🏽 -> '1f44d-1f3fd'.
 */
function emojiToCodepoints(emoji) {
  return [...String(emoji || '').trim()]
    .map((ch) => ch.codePointAt(0).toString(16))
    .filter((hex) => hex !== 'fe0f')
    .join('-')
}

function twemojiUrl(emoji) {
  return `${TWEMOJI}/${emojiToCodepoints(emoji)}.png`
}

function openmojiUrl(emoji) {
  return `${OPENMOJI}/${emojiToCodepoints(emoji).toUpperCase()}.png`
}

/** Cek cepat (HEAD) apakah sebuah URL gambar bisa diakses. */
async function urlOk(url) {
  try {
    await request(url, { method: 'HEAD', timeout: CHECK_TIMEOUT_MS })
    return true
  } catch {
    return false
  }
}

/**
 * Emoji -> PNG lewat CDN Twemoji (tanpa API key).
 * Plugin sticker/semoji.js memanggil /sticker/emojitopng?emo=<emoji> dan
 * memakai result[<tipe>].img — semua tipe dipetakan ke gambar yang sama
 * (Twemoji), karena tidak ada sumber keyless per-vendor.
 * path: /sticker/emojitopng
 */
module.exports = {
  name: 'emojitopng',
  path: '/sticker/emojitopng',
  emojiToCodepoints,
  twemojiUrl,
  openmojiUrl,
  TYPES,
  createRouter() {
    const router = express.Router()
    router.get('/', asyncHandler(async (req, res) => {
      const emo = requireParam(req.query.emo, 'emo')
      const code = emojiToCodepoints(emo)
      if (!code) throw new Error('Emoji tidak valid')

      const img = await callUpstream('Gagal mengubah emoji menjadi PNG', async () => {
        const tw = twemojiUrl(emo)
        if (await urlOk(tw)) return tw
        const om = openmojiUrl(emo)
        if (await urlOk(om)) return om
        throw new Error('Emoji tidak ditemukan di Twemoji/OpenMoji: ' + emo)
      })

      const result = {}
      for (const type of TYPES) result[type] = { img, name: emo }
      res.json({ status: true, result })
    }))
    return router
  },
}
