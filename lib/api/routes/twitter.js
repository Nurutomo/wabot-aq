const express = require('express')
const { twitter, parseTwitterUrl } = require('../scrapers/twitter')
const { ApiError, asyncHandler, requireParam, callUpstream } = require('../errors')

/**
 * Downloader Twitter/X lewat scraper lokal (fxtwitter, keyless).
 * Scraper-first: Jaky /v1/download/twitter terbukti HTTP 500 (audit Fase 1),
 * jadi rute ini TIDAK memanggil Jaky lagi.
 * path: /dl/twitter
 */
module.exports = {
  name: 'twitter',
  path: '/dl/twitter',
  createRouter() {
    const router = express.Router()
    router.get('/', asyncHandler(async (req, res) => {
      const url = requireParam(req.query.url, 'url')
      try {
        parseTwitterUrl(url)
      } catch (e) {
        throw ApiError.badRequest(e.message)
      }

      const tweet = await callUpstream('Gagal mengunduh Twitter', () => twitter(url))
      const first = tweet.media[0] || null
      res.json({
        status: true,
        result: {
          id: tweet.id,
          author: tweet.author,
          authorUrl: tweet.authorUrl,
          text: tweet.text,
          createdAt: tweet.createdAt,
          type: first ? first.type : 'none',
          url: first ? first.url : '',
          thumbnail: first ? first.thumbnail : '',
          media: tweet.media,
        },
      })
    }))
    return router
  },
}
