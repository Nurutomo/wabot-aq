// tests/jaky-binary.test.js — handler biner Jaky (Fase 2).
// /v1/canvas/quote (TTP/quotemaker), /v1/canvas/brat (ATTP), dan
// /v1/ai/text2image mengembalikan media biner langsung, bukan envelope
// JSON — handler lama (mediaRedirectHandler/passthroughHandler) gagal
// 502 untuknya. Tes ini memakai requestBinary palsu: tidak ada
// panggilan jaringan ke api.jaky.dev.
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const jakyModule = require('../lib/api/jaky')
const { createApp } = require('../lib/api/server')

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const GIF = Buffer.from('GIF89a', 'ascii')
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])

function getBinary(port, path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path }, res => {
      const chunks = []
      res.on('data', c => chunks.push(c))
      res.on('end', () => resolve({
        status: res.statusCode,
        type: res.headers['content-type'],
        body: Buffer.concat(chunks),
      }))
    }).on('error', reject)
  })
}

// Jalankan fn dengan server API lokal + requestBinary palsu.
// `calls` merekam (path, params) tiap pemanggilan requestBinary.
// Handler JSON lama (request/requestResult) dibuat melempar bila
// terpanggil, supaya ketahuan bila rute masih memakai jalur JSON.
async function withMockBinary(buffer, contentType, fn) {
  const calls = []
  const origBinary = jakyModule.requestBinary
  const origRequest = jakyModule.request
  const origResult = jakyModule.requestResult
  jakyModule.requestBinary = async (path, params) => {
    calls.push({ path, params })
    return { buffer, contentType }
  }
  jakyModule.request = async () => { throw new Error('handler JSON lama (request) terpanggil') }
  jakyModule.requestResult = async () => { throw new Error('handler JSON lama (requestResult) terpanggil') }
  const prev = process.env.Zennith
  process.env.Zennith = 'test-key'
  const app = createApp()
  const server = app.listen(0, '127.0.0.1')
  await new Promise(r => server.on('listening', r))
  try {
    await fn(server.address().port, calls)
  } finally {
    server.close()
    jakyModule.requestBinary = origBinary
    jakyModule.request = origRequest
    jakyModule.requestResult = origResult
    if (prev === undefined) delete process.env.Zennith
    else process.env.Zennith = prev
  }
}

/* ================================================================
 *  /ttp, /ttp2, /ttpdark → /v1/canvas/quote (PNG langsung)
 * ================================================================ */

test('/ttp meneruskan PNG dari /v1/canvas/quote apa adanya', async () => {
  await withMockBinary(PNG, 'image/png', async (port, calls) => {
    const res = await getBinary(port, '/ttp?text=Halo')
    assert.equal(res.status, 200)
    assert.match(res.type, /image\/png/)
    assert.deepEqual(res.body, PNG)
    assert.equal(calls.length, 1)
    assert.equal(calls[0].path, '/v1/canvas/quote')
    assert.equal(calls[0].params.text, 'Halo')
  })
})

test('/ttp2 dan /ttpdark memakai handler biner yang sama', async () => {
  await withMockBinary(PNG, 'image/png', async (port, calls) => {
    for (const route of ['/ttp2?text=Halo', '/ttpdark?text=Halo']) {
      const res = await getBinary(port, route)
      assert.equal(res.status, 200, route)
      assert.match(res.type, /image\/png/, route)
      assert.deepEqual(res.body, PNG, route)
    }
    assert.equal(calls.length, 2)
    assert.ok(calls.every(c => c.path === '/v1/canvas/quote'))
  })
})

test('/ttp menerima alias teks → text', async () => {
  await withMockBinary(PNG, 'image/png', async (port, calls) => {
    const res = await getBinary(port, '/ttp?teks=Halo')
    assert.equal(res.status, 200)
    assert.equal(calls[0].params.text, 'Halo')
  })
})

test('/ttp tanpa teks ditolak 400', async () => {
  await withMockBinary(PNG, 'image/png', async (port, calls) => {
    const res = await getBinary(port, '/ttp')
    assert.equal(res.status, 400)
    assert.equal(calls.length, 0)
  })
})

/* ================================================================
 *  /quotemaker → /v1/canvas/quote (PNG), wm dipetakan ke author
 * ================================================================ */

test('/quotemaker meneruskan PNG + memetakan wm ke author', async () => {
  await withMockBinary(PNG, 'image/png', async (port, calls) => {
    const res = await getBinary(port, '/quotemaker?text=Halo&wm=Udin')
    assert.equal(res.status, 200)
    assert.match(res.type, /image\/png/)
    assert.deepEqual(res.body, PNG)
    assert.equal(calls[0].path, '/v1/canvas/quote')
    assert.equal(calls[0].params.text, 'Halo')
    assert.equal(calls[0].params.author, 'Udin')
  })
})

test('/quotemaker tanpa wm tidak mengirim author', async () => {
  await withMockBinary(PNG, 'image/png', async (port, calls) => {
    const res = await getBinary(port, '/quotemaker?text=Halo')
    assert.equal(res.status, 200)
    assert.equal(calls[0].params.text, 'Halo')
    assert.equal(calls[0].params.author, undefined)
  })
})

/* ================================================================
 *  /attp, /attp2 → /v1/canvas/brat?animation=true (GIF langsung)
 * ================================================================ */

test('/attp dan /attp2 meneruskan GIF dari /v1/canvas/brat', async () => {
  await withMockBinary(GIF, 'image/gif', async (port, calls) => {
    for (const route of ['/attp?text=Halo', '/attp2?text=Halo']) {
      const res = await getBinary(port, route)
      assert.equal(res.status, 200, route)
      assert.match(res.type, /image\/gif/, route)
      assert.deepEqual(res.body, GIF, route)
    }
    assert.equal(calls.length, 2)
    for (const c of calls) {
      assert.equal(c.path, '/v1/canvas/brat')
      assert.equal(c.params.text, 'Halo')
      assert.equal(c.params.animation, 'true')
    }
  })
})

/* ================================================================
 *  /ai/text2image → /v1/ai/text2image (JPEG langsung)
 * ================================================================ */

test('/ai/text2image meneruskan JPEG dari Jaky apa adanya', async () => {
  await withMockBinary(JPEG, 'image/jpeg', async (port, calls) => {
    const res = await getBinary(port, '/ai/text2image?prompt=kucing')
    assert.equal(res.status, 200)
    assert.match(res.type, /image\/jpeg/)
    assert.deepEqual(res.body, JPEG)
    assert.equal(calls[0].path, '/v1/ai/text2image')
    assert.equal(calls[0].params.prompt, 'kucing')
  })
})

test('/ai/text2image tanpa prompt ditolak 400', async () => {
  await withMockBinary(JPEG, 'image/jpeg', async (port, calls) => {
    const res = await getBinary(port, '/ai/text2image')
    assert.equal(res.status, 400)
    assert.equal(calls.length, 0)
  })
})

/* ================================================================
 *  Plugin pemakai: sendFile / sticker tetap jalan dengan byte
 *  langsung (200), tanpa mengandalkan 302 redirect.
 *  Server HTTP lokal menyajikan PNG/GIF seperti rute baru.
 * ================================================================ */

const { LegacyClient, readSource } = require('../lib/wa/legacy')
const { sticker } = require('../lib/sticker')

// PNG 1x1 dan GIF 1x1 valid, supaya ffmpeg/ImageMagick bisa mengolahnya.
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const GIF_1X1 = Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64')

function serveMedia() {
  const server = http.createServer((req, res) => {
    if (req.url === '/ttp.png') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(PNG_1X1) }
    else if (req.url === '/attp.gif') { res.writeHead(200, { 'content-type': 'image/gif' }); res.end(GIF_1X1) }
    else { res.writeHead(404); res.end() }
  })
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }))
  })
}

const silent = { info() { }, warn() { }, error() { } }

test('readSource mengambil byte langsung dari URL 200 (tanpa redirect)', async () => {
  const { server, port } = await serveMedia()
  try {
    const buf = await readSource(`http://127.0.0.1:${port}/ttp.png`)
    assert.deepEqual(buf, PNG_1X1)
  } finally {
    server.close()
  }
})

test('sendFile mengirim gambar dari URL rute biner (200 + image/png)', async () => {
  const { server, port } = await serveMedia()
  try {
    const sent = []
    const sock = {
      ev: { on() { } },
      sendMessage: async (jid, payload, options) => { sent.push({ jid, payload, options }); return { key: { id: 'ID1' } } },
    }
    const conn = new LegacyClient(sock, { logger: silent })
    await conn.sendFile('1@s.whatsapp.net', `http://127.0.0.1:${port}/ttp.png`, 'file.jpg', 'Nih', null)
    assert.equal(sent.length, 1)
    assert.deepEqual(sent[0].payload.image, PNG_1X1)
    assert.equal(sent[0].payload.caption, 'Nih')
  } finally {
    server.close()
  }
})

test('sendFile mengirim GIF attp dari URL rute biner (200 + image/gif)', async () => {
  const { server, port } = await serveMedia()
  try {
    const sent = []
    const sock = {
      ev: { on() { } },
      sendMessage: async (jid, payload, options) => { sent.push({ jid, payload, options }); return { key: { id: 'ID1' } } },
    }
    const conn = new LegacyClient(sock, { logger: silent })
    await conn.sendFile('1@s.whatsapp.net', `http://127.0.0.1:${port}/attp.gif`, 'attp.webp', '', null, false, { asSticker: true })
    assert.equal(sent.length, 1)
    assert.deepEqual(sent[0].payload.sticker, GIF_1X1)
  } finally {
    server.close()
  }
})

test('sticker() mengubah PNG dari URL rute biner menjadi webp', async () => {
  const { server, port } = await serveMedia()
  try {
    const out = await sticker(null, `http://127.0.0.1:${port}/ttp.png`, 'pack', 'author')
    assert.ok(Buffer.isBuffer(out))
    assert.ok(out.includes('WEBP'), 'hasil harus webp')
  } finally {
    server.close()
  }
})

test('sticker() mengubah GIF dari URL rute biner menjadi webp', async () => {
  const { server, port } = await serveMedia()
  try {
    const out = await sticker(null, `http://127.0.0.1:${port}/attp.gif`, 'pack', 'author')
    assert.ok(Buffer.isBuffer(out))
    assert.ok(out.includes('WEBP'), 'hasil harus webp')
  } finally {
    server.close()
  }
})
