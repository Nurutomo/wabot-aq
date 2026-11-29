'use strict'

/**
 * Route debug per-plugin — statistik, log, dan daftar error plugin bot.
 * path: /debug
 *
 * Ringkasan dulu, detail di bawah (standar UI/UX): setiap respons diawali
 * { ok: ... }, label status berbahasa sederhana dari modul debug
 * ('Bekerja' / 'Perlu diperbaiki' / 'Perlu maintenance'). Semua handler
 * dibungkus try/catch dan tidak pernah throw; data sensitif (nomor/IP)
 * sudah dimasking oleh modul debug, dan route tidak menambahkan data mentah.
 *
 * Endpoint:
 *   GET  /debug/plugins                    ringkasan + daftar plugin
 *   GET  /debug/plugin/*                   satu plugin (nama boleh berisi '/')
 *   GET  /debug/log?n=50                   kejadian log terakhir (1..500)
 *   POST /debug/ship                       kirim log lokal ke server (bila diset)
 *   GET  /debug/errors?n=50                error yang masih terbuka (1..500)
 *   POST /debug/errors/:fingerprint/fix     tandai error sudah diperbaiki
 *   POST /debug/errors/:fingerprint/reopen  buka lagi error yang sudah diperbaiki
 */

const express = require('express')
const dbg = require('../../plugin-debug')
const errorsDb = require('../../plugin-errors-db')

const FP_RE = /^[0-9a-f]{64}$/i
const DEFAULT_N = 50
const MAX_N = 500

// Batas ?n=... ke 1..500, default 50.
function clampN(value) {
  const n = Number.parseInt(value, 10)
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_N
  return Math.min(n, MAX_N)
}

// Masking pertahanan terakhir untuk teks error/stack yang lewat route.
// Modul debug sudah memasking sebelum menyimpan; ini hanya memastikan
// route tidak pernah mengembalikan data mentah bila ada jalur lain yang
// menulis ke DB tanpa masking. Fingerprint (hash) tidak disentuh.
function maskErrorText(value) {
  try {
    return typeof value === 'string' ? dbg.maskText(value) : value
  } catch {
    return value
  }
}

function publicLogEvent(ev) {
  if (!ev || typeof ev !== 'object') return ev
  const out = { ...ev }
  if (typeof out.error === 'string') out.error = maskErrorText(out.error)
  if (typeof out.stack === 'string') out.stack = maskErrorText(out.stack)
  return out
}

function publicErrorRow(row) {
  if (!row || typeof row !== 'object') return row
  const out = { ...row }
  if (typeof out.error === 'string') out.error = maskErrorText(out.error)
  if (typeof out.stack === 'string') out.stack = maskErrorText(out.stack)
  return out
}

// Apakah fingerprint ini dikenal: masih terbuka ATAU sudah diperbaiki.
// Dipakai sebelum markFixed, karena markFixed() mengembalikan true untuk
// fingerprint apa pun selama DB ada (ia selalu mencatat ke fixed) —
// tanpa cek ini, fingerprint asal-asalan ikut tercatat sebagai fixed.
function fingerprintKnown(fp) {
  try {
    const open = errorsDb.listOpenErrors(MAX_N) || []
    if (open.some((row) => row && row.fingerprint === fp)) return true
  } catch {}
  try {
    if (errorsDb.isFixed(fp)) return true
  } catch {}
  return false
}

function invalidFingerprint(res) {
  return res.status(400).json({ ok: false, error: 'fingerprint tidak valid' })
}

module.exports = {
  name: 'debug',
  path: '/debug',
  createRouter() {
    const router = express.Router()

    // Ringkasan + daftar semua plugin.
    router.get('/plugins', (req, res) => {
      try {
        const { summary, plugins } = dbg.getStats()
        return res.json({ ok: true, summary, plugins })
      } catch {
        return res.status(500).json({ ok: false, error: 'gagal membaca statistik plugin' })
      }
    })

    // Satu plugin, dicocokkan lewat nama file ATAU command.
    // Wildcard karena nama file plugin mengandung '/' (mis. plugins/x.js).
    router.get('/plugin/*', (req, res) => {
      try {
        const name = String((req.params && req.params[0]) || '')
        const found = name ? dbg.getPlugin(name) : null
        if (!found) {
          return res.status(404).json({ ok: false, error: 'plugin tidak ditemukan' })
        }
        return res.json({ ok: true, summary: found.summary, detail: found.detail })
      } catch {
        return res.status(500).json({ ok: false, error: 'gagal membaca data plugin' })
      }
    })

    // Kejadian log terakhir.
    router.get('/log', (req, res) => {
      try {
        const n = clampN(req.query && req.query.n)
        const events = dbg.readLog(n).map(publicLogEvent)
        return res.json({ ok: true, summary: { count: events.length }, events })
      } catch {
        return res.status(500).json({ ok: false, error: 'gagal membaca log plugin' })
      }
    })

    // Kirim log lokal ke server (hanya bila DEBUG_LOG_SERVER_URL diset).
    router.post('/ship', async (req, res) => {
      try {
        const result = await dbg.ship()
        if (result && result.ok) {
          return res.json({ ok: true, sent: result.sent || 0 })
        }
        const reason = (result && result.reason) || 'gagal kirim'
        if (reason === 'server belum diset') {
          return res.status(503).json({ ok: false, error: 'server belum diset' })
        }
        return res.status(502).json({ ok: false, error: 'gagal mengirim log', reason })
      } catch {
        return res.status(500).json({ ok: false, error: 'gagal mengirim log' })
      }
    })

    // Error yang masih terbuka saja (yang sudah fixed tidak ada di DB).
    router.get('/errors', (req, res) => {
      try {
        const n = clampN(req.query && req.query.n)
        const errors = errorsDb.listOpenErrors(n).map(publicErrorRow)
        return res.json({
          ok: true,
          summary: { open: errors.length, total: errors.length },
          errors,
        })
      } catch {
        return res.status(500).json({ ok: false, error: 'gagal membaca daftar error' })
      }
    })

    // Tandai satu error sudah diperbaiki (idempotent: yang sudah fixed
    // tetap dibalas 200; fingerprint yang tidak dikenal dibalas 404).
    router.post('/errors/:fingerprint/fix', (req, res) => {
      try {
        const fp = String((req.params && req.params.fingerprint) || '').toLowerCase()
        if (!FP_RE.test(fp)) return invalidFingerprint(res)
        if (!fingerprintKnown(fp)) {
          return res.status(404).json({ ok: false, error: 'fingerprint tidak ditemukan' })
        }
        errorsDb.markFixed(fp)
        return res.json({
          ok: true,
          fingerprint: fp,
          status: 'fixed',
          message: 'Error ditandai sudah diperbaiki dan tidak akan disimpan lagi.',
        })
      } catch {
        return res.status(500).json({ ok: false, error: 'gagal menandai error sudah diperbaiki' })
      }
    })

    // Buka lagi error yang sudah diperbaiki.
    router.post('/errors/:fingerprint/reopen', (req, res) => {
      try {
        const fp = String((req.params && req.params.fingerprint) || '').toLowerCase()
        if (!FP_RE.test(fp)) return invalidFingerprint(res)
        let reopened = false
        try {
          reopened = errorsDb.reopen(fp)
        } catch {
          reopened = false
        }
        if (!reopened) {
          return res.status(404).json({ ok: false, error: 'fingerprint tidak ditemukan' })
        }
        return res.json({
          ok: true,
          fingerprint: fp,
          status: 'open',
          message: 'Error dibuka lagi dan akan dicatat bila muncul.',
        })
      } catch {
        return res.status(500).json({ ok: false, error: 'gagal membuka lagi error' })
      }
    })

    return router
  },
}
