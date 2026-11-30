/**
 * Tes mock keputusan premium Jaky (2026-11-30) bagian B: downloader limit 2.
 *
 * Downloader Jaky yang MASIH AKTIF tetap gratis (bukan premium) tapi biaya
 * limit 2 per pakai. Mekanisme: handler.js menyalin plugin.limit ke m.limit
 * (baris ~357) lalu memotong user.limit -= m.limit (baris ~403);
 * preseden handler.limit = 2 ada di plugins/sticker/iqc.js.
 *
 * REVISI 2026-11-30 ~14:47 WIB: 4 dari 7 downloader DINONAKTIFKAN atas
 * keputusan user (audit live LAPORAN-AUDIT-55-PLUGIN.md — endpoint Jaky-nya
 * gagal): fb, igstory, snackvideo, ighightlight (file .js.disabled).
 * Tes ini hanya mencakup 3 yang masih aktif (tiktok, igstalk, soundcloud)
 * + guard bahwa keempat file nonaktif TIDAK ADA sebagai .js (tidak boleh
 * dihidupkan lagi diam-diam).
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('path')

const ACTIVE = [
  'tiktok',
  'igstalk',
  'soundcloud',
]

const DISABLED_NO_FILE = [
  'fb',
  'igstory',
  'ighightlight',
]

// snackvideo.js masih ada sebagai file, tapi sudah nonaktif sejak lama via
// handler.disabled = true (worker penonaktif membiarkannya begitu).
const DISABLED_FLAGGED = [
  'snackvideo',
]

test('tiga downloader Jaky aktif: require OK + handler.limit === 2 + tetap gratis', () => {
  for (const name of ACTIVE) {
    const handler = require(path.join(__dirname, '..', 'plugins', 'downloader', `${name}.js`))
    assert.equal(typeof handler, 'function', `${name}: handler harus function`)
    assert.equal(handler.limit, 2, `${name}: handler.limit harus 2, dapat ${handler.limit}`)
    assert.ok(Array.isArray(handler.tags) && handler.tags.includes('downloader'), `${name}: tags harus downloader`)
    assert.ok(handler.command instanceof RegExp, `${name}: command harus regex`)
    assert.notEqual(handler.premium, true, `${name}: downloader tidak boleh premium`)
  }
})

test('tiga downloader Jaky nonaktif (rename): file .js tidak ada (jangan dihidupkan lagi)', () => {
  for (const name of DISABLED_NO_FILE) {
    const jsPath = path.join(__dirname, '..', 'plugins', 'downloader', `${name}.js`)
    assert.ok(!fs.existsSync(jsPath), `${name}.js harus TIDAK ADA (nonaktif sejak 2026-11-30)`)
  }
})

test('snackvideo nonaktif via handler.disabled = true', () => {
  for (const name of DISABLED_FLAGGED) {
    const handler = require(path.join(__dirname, '..', 'plugins', 'downloader', `${name}.js`))
    assert.equal(handler.disabled, true, `${name}: handler.disabled harus true`)
  }
})
