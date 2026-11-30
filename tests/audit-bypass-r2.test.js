'use strict'
/**
 * tests/audit-bypass-r2.test.js — Tes bypass yang ditemukan koordinator pada
 * loop audit round 2 (penyerang). Setiap tes di sini MEMBUKTIKAN celah yang
 * sudah diperbaiki; tanpa perbaikan, tes-tes ini GAGAL.
 *
 * R2-1 (C9): redirect manual di lib/api/http.js — URL publik yang me-redirect
 *   ke IP privat harus DITOLAK (bukan diikuti).
 * R2-2 (B1): JWT telanjang harus di-scrub lib/bugreport-scrubber.js.
 * R2-3 (C7): nomor berformat (+62 812-3456-7890) harus terdeteksi
 *   lib/secret-check.js.
 */
const test = require('node:test')
const assert = require('node:assert/strict')

// ---------- R2-2: JWT telanjang ----------
const { scrubText } = require('../lib/bugreport-scrubber')

test('R2-2: JWT telanjang (tanpa label Bearer) di-scrub', () => {
  const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'
  const out = scrubText('gagal auth, token jwt ' + jwt + ' mohon cek')
  assert.ok(!out.includes('eyJhbGciOi'), 'JWT tidak boleh tersisa: ' + out)
  assert.ok(out.includes('[REDACTED]'), 'harus ada [REDACTED]: ' + out)
})

test('R2-2: JWT di dalam pesan error panjang ikut di-scrub (idempotent)', () => {
  const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'
  const once = scrubText('err ' + jwt)
  const twice = scrubText(once)
  assert.equal(twice, once, 'scrub harus idempotent')
  assert.ok(!twice.includes('eyJ'), 'JWT tidak boleh tersisa setelah scrub ganda')
})

// ---------- R2-3: nomor berformat di secret-check ----------
const { findRealNumbers } = require('../lib/secret-check')

test('R2-3: nomor berformat spasi/dash terdeteksi', () => {
  // Nomor PALSU berformat asli (bukan nomor siapa pun).
  const found = findRealNumbers("global.owner = ['+62 811-2233-4455']")
  assert.deepEqual(found, ['6281122334455'])
})

test('R2-3: nomor berformat titik/kurung terdeteksi', () => {
  const found = findRealNumbers('owner: (+62) 811.2233.4455')
  assert.deepEqual(found, ['6281122334455'])
})

test('R2-3: contoh/placeholder tetap dikecualikan setelah normalisasi', () => {
  assert.deepEqual(findRealNumbers("owner = ['6281234567890']"), [])
  assert.deepEqual(findRealNumbers("owner = ['+62 812-3456-7890']"), [])
  assert.deepEqual(findRealNumbers("owner = ['628xxxxxxxxxx']"), [])
})

// ---------- R2-1: redirect manual ----------
// Mock node-fetch SEBELUM require http.js (http.js me-require node-fetch
// di top-level). node --test menjalankan tiap file di proses terpisah,
// jadi mock ini tidak bocor ke file tes lain.
const fetchPath = require.resolve('node-fetch')
let calls = []
let behavior = null
function mockFetch(url, options) {
  calls.push({ url, options })
  return behavior(url, options)
}
require.cache[fetchPath] = {
  id: fetchPath,
  filename: fetchPath,
  loaded: true,
  exports: mockFetch,
}
const { request } = require('../lib/api/http')

function resLike(status, location, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: {
      get: (name) => (String(name).toLowerCase() === 'location' ? location : null),
    },
    text: async () => body || '',
    json: async () => ({}),
    body: { destroy: () => {} },
  }
}

test('R2-1: redirect ke IP privat DITOLAK dan TIDAK diikuti', async () => {
  calls = []
  behavior = (url) => {
    // URL awal publik (IP literal publik, tanpa DNS) -> redirect ke 127.0.0.1
    if (url === 'http://93.184.216.34/start') return Promise.resolve(resLike(302, 'http://127.0.0.1:3001/secret'))
    return Promise.resolve(resLike(200, null, 'RAHASIA'))
  }
  await assert.rejects(
    () => request('http://93.184.216.34/start'),
    /URL ditolak media-guard/,
    'redirect ke 127.0.0.1 harus ditolak'
  )
  assert.equal(calls.length, 1, 'fetch hanya dipanggil 1x (redirect tidak diikuti)')
})

test('R2-1: redirect ke host publik tetap diikuti', async () => {
  calls = []
  behavior = (url) => {
    if (url === 'http://93.184.216.34/start') return Promise.resolve(resLike(302, 'http://93.184.216.34/ok'))
    if (url === 'http://93.184.216.34/ok') return Promise.resolve(resLike(200, null, 'OK'))
    return Promise.resolve(resLike(404, null, ''))
  }
  const res = await request('http://93.184.216.34/start')
  assert.equal(res.status, 200)
  assert.equal(await res.text(), 'OK')
  assert.equal(calls.length, 2, 'fetch dipanggil 2x (awal + redirect publik)')
})

test('R2-1: redirect berantai melebihi batas ditolak', async () => {
  calls = []
  behavior = () => Promise.resolve(resLike(302, 'http://93.184.216.34/loop'))
  await assert.rejects(
    () => request('http://93.184.216.34/loop'),
    /Terlalu banyak redirect/,
    'redirect loop harus ditolak setelah batas'
  )
})

// ---------- R3-1: kredensial di URL ----------
test('R3-1: password di URL https di-scrub', () => {
  const out = scrubText('gagal fetch https://admin:secret123@example.com/path')
  assert.ok(!out.includes('secret123'), 'password URL tidak boleh tersisa: ' + out)
  assert.ok(out.includes('[REDACTED]@example.com'), 'host tetap terlihat, kredensial di-redact: ' + out)
})

test('R3-1: password di URL ftp di-scrub; URL tanpa kredensial tidak tersentuh', () => {
  const out = scrubText('ftp://user:pass123@host.com/x dan https://example.com:8080/a')
  assert.ok(!out.includes('pass123'), 'password ftp tidak boleh tersisa: ' + out)
  assert.ok(out.includes('https://example.com:8080/a'), 'URL tanpa kredensial/port tidak boleh berubah: ' + out)
})
