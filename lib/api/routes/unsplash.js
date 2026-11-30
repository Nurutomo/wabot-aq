const express = require('express')
const { asyncHandler, requireParam } = require('../errors')

/**
 * Unsplash tanpa API key.
 * source.unsplash.com SUDAH MATI (HTTP 503, 2026-11-30) — diganti
 * picsum.photos (foto-foto dari Unsplash, tanpa key, stabil): satu gambar
 * deterministik per kata kunci + nomor, jadi plugin yang memilih acak dari
 * result tetap mendapat variasi.
 * Bentuk respons dipertahankan seperti plugin lama (tools/unsplah.js):
 * { status, result: [{ img_hd }] }
 * path: /api/unsplash
 */
module.exports = {
  name: 'unsplash',
  path: '/api/unsplash',
  createRouter() {
    const router = express.Router()
    router.get('/', asyncHandler(async (req, res) => {
      const q = requireParam(req.query.q || req.query.query, 'q')
      const seed = String(q).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'random'
      const result = [0, 1, 2, 3, 4].map((i) => ({
        img_hd: `https://picsum.photos/seed/${encodeURIComponent(`unsplash-${seed}-${i}`)}/1200/800`,
      }))
      res.json({ status: true, result })
    }))
    return router
  },
}
