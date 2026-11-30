// tests/upscale.test.js — plugin .upscale (iLoveIMG AI, adaptasi XvnSynC).
// Semua HTTP di-mock (fake http { get, post }); tidak ada request jaringan nyata.
// URL privat diuji lewat lib/media-guard sungguhan (IP literal, tanpa DNS).
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const handler = require('../plugins/tools/upscale')
const {
  normalizeScale,
  parseUpscaleArgs,
  getToken,
  upscaleBuffer,
  iloveimgUpscaleBuffer,
} = handler
const { validateDownloadUrl } = require('../lib/media-guard')

const TOKEN_HTML =
  '<html><head><meta name="csrf-token" content="CSRF123"></head>' +
  '<body><script>var x = 1; iloveimgConfig = {"token":"TOKENABC","foo":1};</script></body></html>'

// (a) normalizeScale
test('normalizeScale: 2 dan 4 lolos, default 2', () => {
  assert.equal(normalizeScale(2), 2)
  assert.equal(normalizeScale(4), 4)
  assert.equal(normalizeScale('2'), 2)
  assert.equal(normalizeScale('4'), 4)
  assert.equal(normalizeScale(), 2)
  assert.equal(normalizeScale(undefined), 2)
})

test('normalizeScale: 3, 0, 1, 5, 8, string ditolak', () => {
  for (const bad of [3, 0, 1, 5, 8, 'x', '', null]) {
    assert.throws(() => normalizeScale(bad), /hanya tersedia 2x atau 4x/, String(bad))
  }
})

// (b) parsing argumen
test('parseUpscaleArgs: kosong -> default 2x tanpa URL', () => {
  assert.deepEqual(parseUpscaleArgs(''), { url: null, scale: 2 })
  assert.deepEqual(parseUpscaleArgs('   '), { url: null, scale: 2 })
  assert.deepEqual(parseUpscaleArgs(undefined), { url: null, scale: 2 })
})

test('parseUpscaleArgs: skala 4 saja', () => {
  assert.deepEqual(parseUpscaleArgs('4'), { url: null, scale: 4 })
  assert.deepEqual(parseUpscaleArgs('2'), { url: null, scale: 2 })
})

test('parseUpscaleArgs: URL saja dan URL + skala', () => {
  assert.deepEqual(parseUpscaleArgs('https://example.com/a.jpg'), { url: 'https://example.com/a.jpg', scale: 2 })
  assert.deepEqual(parseUpscaleArgs('https://example.com/a.jpg 4'), { url: 'https://example.com/a.jpg', scale: 4 })
  assert.deepEqual(parseUpscaleArgs('4 https://example.com/a.jpg'), { url: 'https://example.com/a.jpg', scale: 4 })
})

test('parseUpscaleArgs: skala tidak valid ditolak', () => {
  assert.match(parseUpscaleArgs('3').error, /hanya tersedia 2x atau 4x/)
  assert.match(parseUpscaleArgs('0').error, /hanya tersedia 2x atau 4x/)
  assert.match(parseUpscaleArgs('https://example.com/a.jpg 3').error, /hanya tersedia 2x atau 4x/)
})

test('parseUpscaleArgs: argumen tidak dikenal ditolak', () => {
  assert.match(parseUpscaleArgs('hello').error, /tidak dikenal/)
  assert.match(parseUpscaleArgs('https://a.com/x.jpg https://b.com/y.jpg').error, /Hanya satu URL/)
  assert.match(parseUpscaleArgs('2 4').error, /hanya boleh diberikan sekali/)
})

// (c) getToken
test('getToken: parse token + CSRF dari HTML', async () => {
  const fakeHttp = { get: async () => ({ data: TOKEN_HTML }) }
  const { token, csrf } = await getToken(fakeHttp)
  assert.equal(token, 'TOKENABC')
  assert.equal(csrf, 'CSRF123')
})

test('getToken: gagal kalau script/config tidak ada', async () => {
  const noScript = { get: async () => ({ data: '<html><head></head><body>kosong</body></html>' }) }
  await assert.rejects(() => getToken(noScript), /tidak ditemukan/)
  const noToken = {
    get: async () => ({
      data: '<html><head><meta name="csrf-token" content="C"></head><body><script>iloveimgConfig = {"foo":1};</script></body></html>',
    }),
  }
  await assert.rejects(() => getToken(noToken), /tidak ditemukan/)
  const badJson = {
    get: async () => ({
      data: '<html><head><meta name="csrf-token" content="C"></head><body><script>iloveimgConfig = {token:;};</script></body></html>',
    }),
  }
  await assert.rejects(() => getToken(badJson), /tidak ditemukan|tidak valid/)
})

// (d) media-guard menolak URL privat
test('validateDownloadUrl: URL privat/loopback/metadata ditolak', async () => {
  const blocked = [
    'http://127.0.0.1/x.jpg',
    'http://127.1/x.jpg',
    'http://10.0.0.5/x.jpg',
    'http://192.168.1.1/x.jpg',
    'http://169.254.169.254/x.jpg',
    'http://localhost/x.jpg',
  ]
  for (const u of blocked) {
    const r = await validateDownloadUrl(u, { allowedTypes: ['image/*'] })
    assert.equal(r.ok, false, u + ' harus ditolak')
    assert.ok(r.reason, u + ' harus punya alasan')
  }
})

test('validateDownloadUrl: URL publik lolos (resolve palsu)', async () => {
  const r = await validateDownloadUrl('https://example.com/gambar.jpg', {
    allowedTypes: ['image/*'],
    resolve: async () => '93.184.216.34',
  })
  assert.equal(r.ok, true)
})

// (e) alur upscale penuh dengan http mock
function fakeHttpFull() {
  return {
    get: async (url) => {
      assert.match(url, /iloveimg\.com\/upscale-image/)
      return { data: TOKEN_HTML }
    },
    post: async (url) => {
      if (url.includes('/v1/upload')) return { data: { server_filename: 'srv_abc123.jpg' } }
      if (url.includes('/v1/upscale')) return { data: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]) }
      if (url.includes('cdn.zass.in/upload')) return { data: { url: 'https://cdn.zass.in/abc.jpg' } }
      throw new Error('URL tak dikenal di mock: ' + url)
    },
  }
}

test('iloveimgUpscaleBuffer: alur penuh (mock) mengembalikan buffer + result_url', async () => {
  const out = await iloveimgUpscaleBuffer(Buffer.from([0xff, 0xd8, 0xff]), 'test.jpg', 4, fakeHttpFull())
  assert.equal(out.status, true)
  assert.equal(out.scale, 4)
  assert.ok(Buffer.isBuffer(out.resultBuffer) && out.resultBuffer.length > 0)
  assert.equal(out.resultUrl, 'https://cdn.zass.in/abc.jpg')
})

test('upscaleBuffer: hasil kosong ditolak', async () => {
  const fakeHttp = {
    get: async () => ({ data: TOKEN_HTML }),
    post: async (url) => {
      if (url.includes('/v1/upload')) return { data: { server_filename: 'srv.jpg' } }
      if (url.includes('/v1/upscale')) return { data: Buffer.alloc(0) }
      throw new Error('URL tak dikenal di mock')
    },
  }
  await assert.rejects(() => upscaleBuffer(Buffer.from([1, 2, 3]), 't.jpg', 2, fakeHttp), /kosong/)
})

test('iloveimgUpscaleBuffer: zass gagal tetap kirim gambar (resultUrl null)', async () => {
  const fakeHttp = {
    get: async () => ({ data: TOKEN_HTML }),
    post: async (url) => {
      if (url.includes('/v1/upload')) return { data: { server_filename: 'srv.jpg' } }
      if (url.includes('/v1/upscale')) return { data: Buffer.from([0xff, 0xd8]) }
      if (url.includes('cdn.zass.in/upload')) throw new Error('CDN down')
      throw new Error('URL tak dikenal di mock')
    },
  }
  const out = await iloveimgUpscaleBuffer(Buffer.from([1, 2, 3]), 't.jpg', 2, fakeHttp)
  assert.ok(Buffer.isBuffer(out.resultBuffer) && out.resultBuffer.length > 0)
  assert.equal(out.resultUrl, null)
})

// handler: jalur tanpa jaringan (validasi argumen + usage)
test('handler: tanpa gambar dan tanpa URL membalas cara pakai', async () => {
  const replies = []
  const m = { quoted: null, mimetype: '', msg: {}, reply: async (t) => { replies.push(t) } }
  await handler(m, { conn: {}, text: '', usedPrefix: '.', command: 'upscale' })
  assert.equal(replies.length, 1)
  assert.match(replies[0], /UPSCALE/)
  assert.match(replies[0], /Balas\/reply gambar/)
})

test('handler: skala 3 ditolak dengan pesan jelas', async () => {
  const replies = []
  const m = { quoted: null, mimetype: '', msg: {}, reply: async (t) => { replies.push(t) } }
  await handler(m, { conn: {}, text: '3', usedPrefix: '.', command: 'upscale' })
  assert.equal(replies.length, 1)
  assert.match(replies[0], /hanya tersedia 2x atau 4x/)
})

test('handler: command + help + limit terdaftar', () => {
  assert.match('upscale', handler.command)
  assert.match('upscaleimg', handler.command)
  assert.match('upimg', handler.command)
  assert.equal(handler.limit, true)
  assert.ok(handler.help.includes('upscale [2|4]'))
  assert.ok(handler.tags.includes('tools'))
})
