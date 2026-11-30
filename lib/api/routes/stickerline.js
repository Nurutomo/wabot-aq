const express = require('express')
const { linesticker, parseLineUrl } = require('../scrapers/linesticker')
const { ApiError, asyncHandler, requireParam, callUpstream } = require('../errors')

/**
 * Stiker LINE lewat scraper lokal (store.line.me, keyless).
 * Bentuk respons dipertahankan seperti plugin lama (sticker/stickerLine.js):
 * { status, result: { title, author, animated, stickers: [url] } }
 * path: /sticker/stickerline
 */
module.exports = {
  name: 'stickerline',
  path: '/sticker/stickerline',
  createRouter() {
    const router = express.Router()
    router.get('/', asyncHandler(async (req, res) => {
      const url = requireParam(req.query.url, 'url')
      try {
        parseLineUrl(url)
      } catch (e) {
        throw ApiError.badRequest(e.message)
      }

      const pack = await callUpstream('Gagal mengambil stiker LINE', () => linesticker(url))
      res.json({
        status: true,
        result: {
          title: pack.title,
          author: pack.author,
          animated: pack.animated,
          stickers: pack.stickers,
        },
      })
    }))
    return router
  },
}
