const express = require('express')
const { facebook, parseFacebookUrl } = require('../scrapers/facebook')
const { ApiError, asyncHandler, requireParam, callUpstream } = require('../errors')

/**
 * Downloader Facebook lewat scraper lokal (keyless).
 * Scraper-first: Jaky /v1/download/facebook terbukti HTTP 500 (audit Fase 1),
 * jadi rute ini TIDAK memanggil Jaky lagi — gagal berarti 502 dengan pesan
 * jelas, bukan buang kuota Jaky.
 * Bentuk respons dipertahankan seperti plugin lama (downloader/fb.js):
 * { status, result: { name, author, description, uploadDate, duration,
 *   url, isFamilyFriendly, genre, keywords, contentSize, videoQuality,
 *   commentCount } }
 * path: /dl/fb
 */
module.exports = {
  name: 'facebook',
  path: '/dl/fb',
  createRouter() {
    const router = express.Router()
    router.get('/', asyncHandler(async (req, res) => {
      const url = requireParam(req.query.url, 'url')
      try {
        parseFacebookUrl(url)
      } catch (e) {
        throw ApiError.badRequest(e.message)
      }

      const media = await callUpstream('Gagal mengunduh Facebook', () => facebook(url))
      res.json({
        status: true,
        result: {
          name: media.title || '',
          author: media.author || { name: '', url: '' },
          description: media.description || '',
          uploadDate: '',
          duration: '',
          url: media.video,
          isFamilyFriendly: true,
          genre: '',
          keywords: '',
          contentSize: '',
          videoQuality: media.hd ? 'HD' : 'SD',
          commentCount: '',
        },
      })
    }))
    return router
  },
}
