const express = require('express')
const { pick } = require('../data/tebakgambar')

/**
 * Kuis tebak gambar dari bank soal lokal.
 * Bentuk respons dipertahankan seperti yang diharapkan plugin
 * game/tebakgambar.js dan game/guessimage.js:
 * { status, result: { images, jawaban, deskripsi } }
 * path: /api/kuis/tebakgambar
 */
module.exports = {
  name: 'tebakgambar',
  path: '/api/kuis/tebakgambar',
  createRouter() {
    const router = express.Router()
    router.get('/', (req, res) => {
      const item = pick()
      res.json({
        status: true,
        result: {
          images: item.img,
          jawaban: item.jawaban,
          deskripsi: item.deskripsi,
        },
      })
    })
    return router
  },
}
