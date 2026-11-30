// tests/bugreport.test.js — buildBugReport, sendBugReport, dan plugin .bugreport.
// Semua data di sini PALSU berformat asli (nomor contoh, JID contoh, token
// contoh) — bukan data siapa pun.
const test = require('node:test')
const assert = require('node:assert/strict')
const { buildBugReport, sendBugReport, SCHEMA, DEFAULT_MAX_BYTES } = require('../lib/bugreport')
const handler = require('../plugins/owner/bugreport')

const PHONE = '6281234567890'
const JID_USER = '6281234567890@s.whatsapp.net'
const JID_GROUP = '120363012345678@g.us'
const OWNER_JID = '6281111111111@s.whatsapp.net'
const USER_JID = '6282222222222@s.whatsapp.net'

const FIXED_KEYS = ['botVersion', 'command', 'createdAt', 'error', 'nodeVersion', 'os', 'plugin', 'schema']

// ---------------------------------------------------------------- buildBugReport
test('buildBugReport: skema tetap, tanpa field bebas', () => {
  const r = buildBugReport({
    plugin: 'sticker',
    command: 'sticker',
    error: new Error('boom'),
    botVersion: '2.7.0',
    nodeVersion: 'v22.23.5',
    os: 'linux',
    // Field bebas ini TIDAK BOLEH masuk laporan (termasuk teks pesan user!).
    text: 'pesan rahasia user jangan ikut',
    sender: JID_USER,
    chat: JID_GROUP,
    extra: 'bebas',
  })
  assert.equal(r.schema, SCHEMA)
  assert.deepEqual(Object.keys(r).sort(), FIXED_KEYS)
  assert.deepEqual(Object.keys(r.error).sort(), ['message', 'stack'])
  const json = JSON.stringify(r)
  assert.ok(!json.includes('pesan rahasia user'), 'teks pesan lolos ke laporan!')
  assert.ok(!json.includes('extra'), 'field bebas lolos ke laporan!')
  assert.ok(!json.includes('"text"'), 'field text lolos ke laporan!')
  assert.ok(!json.includes('"sender"'), 'field sender lolos ke laporan!')
  assert.ok(!json.includes('"chat"'), 'field chat lolos ke laporan!')
})

test('buildBugReport: semua field ter-scrub', () => {
  const r = buildBugReport({
    plugin: 'sticker',
    command: 'sticker',
    error: {
      message: 'gagal kirim ke ' + JID_USER + ' nomor ' + PHONE + ' token sk-abc123XYZ456',
      stack: 'at /root/wabot/handler.js:1:1\nfrom ' + JID_GROUP + ' api_key=RAHASIA123',
    },
  })
  const json = JSON.stringify(r)
  for (const s of [PHONE, JID_USER, JID_GROUP, 'sk-abc123XYZ456', '/root/', 'RAHASIA123', 's.whatsapp.net']) {
    assert.ok(!json.includes(s), 'tidak ter-scrub: ' + s + ' -> ' + json.slice(0, 400))
  }
  assert.ok(json.includes('[REDACTED]'))
})

test('buildBugReport: pemotongan panjang (message 1000, stack 4000)', () => {
  const r = buildBugReport({
    plugin: 'p',
    command: 'c',
    error: { message: 'm'.repeat(3000), stack: 's'.repeat(9000) },
  })
  assert.ok(r.error.message.length <= 1001, 'message: ' + r.error.message.length)
  assert.ok(r.error.stack.length <= 4001, 'stack: ' + r.error.stack.length)
  assert.ok(r.error.message.endsWith('…'))
  assert.ok(r.error.stack.endsWith('…'))
})

test('buildBugReport: menerima Error, string, dan input aneh tanpa throw', () => {
  assert.equal(buildBugReport({ error: new Error('e1') }).error.message, 'e1')
  assert.equal(buildBugReport({ error: 'teks error' }).error.message, 'teks error')
  assert.equal(buildBugReport({ error: { message: 'm', stack: 's' } }).error.stack, 's')
  assert.equal(buildBugReport(null).schema, SCHEMA)
  assert.equal(buildBugReport({}).error.message, '')
  assert.doesNotThrow(() => buildBugReport({ error: { message: null, stack: 123 } }))
})

// ---------------------------------------------------------------- sendBugReport
test('sendBugReport: menolak saat URL kosong (default mati)', async () => {
  let called = 0
  const fakeFetch = async () => { called++; return { ok: true, status: 200 } }
  for (const url of ['', '   ', undefined, null]) {
    const res = await sendBugReport({ url, payload: buildBugReport({ plugin: 'p', error: new Error('e') }), fetch: fakeFetch })
    assert.deepEqual(res, { ok: false, reason: 'disabled' })
  }
  assert.equal(called, 0, 'fetch terpanggil padahal URL kosong!')
})

test('sendBugReport: menolak URL bukan http(s)', async () => {
  const res = await sendBugReport({ url: 'ftp://contoh.invalid/x', payload: {}, fetch: async () => ({ ok: true, status: 200 }) })
  assert.equal(res.ok, false)
  assert.equal(res.reason, 'invalid_url')
})

test('sendBugReport: menolak payload kebesaran', async () => {
  let called = 0
  const fakeFetch = async () => { called++; return { ok: true, status: 200 } }
  const payload = buildBugReport({ plugin: 'p', error: new Error('e') })
  const res = await sendBugReport({ url: 'https://contoh.invalid/lapor', payload, fetch: fakeFetch, maxBytes: 100 })
  assert.deepEqual(res, { ok: false, reason: 'too_large' })
  assert.equal(called, 0, 'fetch terpanggil padahal payload kebesaran!')
})

test('sendBugReport: sukses dengan fetch mock dan URL ter-set; hanya field skema', async () => {
  let seen = null
  const fakeFetch = async (url, opts) => {
    seen = { url, opts }
    return { ok: true, status: 200 }
  }
  const payload = buildBugReport({
    plugin: 'sticker', command: 'sticker',
    error: { message: 'gagal ke ' + JID_USER, stack: 'at /root/wabot/x.js' },
    text: 'pesan rahasia user', sender: JID_USER, extra: 'bebas',
  })
  const res = await sendBugReport({ url: 'https://contoh.invalid/lapor', payload, fetch: fakeFetch })
  assert.deepEqual(res, { ok: true, status: 200 })
  assert.ok(seen, 'fetch tidak dipanggil')
  assert.equal(seen.url, 'https://contoh.invalid/lapor')
  assert.equal(seen.opts.method, 'POST')
  assert.equal(seen.opts.headers['content-type'], 'application/json')
  const body = JSON.parse(seen.opts.body)
  assert.deepEqual(Object.keys(body).sort(), FIXED_KEYS)
  assert.deepEqual(Object.keys(body.error).sort(), ['message', 'stack'])
  assert.ok(!seen.opts.body.includes('pesan rahasia user'), 'teks pesan terkirim!')
  assert.ok(!seen.opts.body.includes(PHONE), 'nomor terkirim!')
  assert.ok(!seen.opts.body.includes('/root/'), 'path home terkirim!')
  assert.ok(Buffer.byteLength(seen.opts.body, 'utf8') <= DEFAULT_MAX_BYTES, 'payload di atas 64 KB')
})

test('sendBugReport: HTTP non-2xx dan fetch gagal tidak throw', async () => {
  const r500 = await sendBugReport({
    url: 'https://contoh.invalid/lapor',
    payload: buildBugReport({ plugin: 'p', error: new Error('e') }),
    fetch: async () => ({ ok: false, status: 500 }),
  })
  assert.deepEqual(r500, { ok: false, status: 500, reason: 'http_error' })
  const rErr = await sendBugReport({
    url: 'https://contoh.invalid/lapor',
    payload: buildBugReport({ plugin: 'p', error: new Error('e') }),
    fetch: async () => { throw new Error('jaringan putus') },
  })
  assert.deepEqual(rErr, { ok: false, reason: 'fetch_error' })
})

// ---------------------------------------------------------------- plugin .bugreport
function fakeMessage(sender) {
  const replies = []
  return {
    replies,
    sender,
    reply: async (t) => { replies.push(String(t)) },
  }
}

test('plugin: owner-only (rowner) dan command/alias cocok', () => {
  assert.equal(handler.rowner, true)
  assert.ok(handler.command.test('bugreport'))
  assert.ok(handler.command.test('bugrep'))
  assert.ok(handler.command.test('lapormasalah'))
  assert.ok(!handler.command.test('bugreportx'))
  assert.deepEqual(handler.tags, ['owner'])
  assert.ok(String(handler.help[0]).includes('bugreport'))
})

test('plugin: non-owner tidak mendapat balasan dan tidak membuat pending', async () => {
  handler._clearPendingForTests()
  const m = fakeMessage(USER_JID)
  const out = await handler(m, { text: 'sticker', isROwner: false })
  assert.equal(out, undefined)
  assert.equal(m.replies.length, 0)
  assert.equal(handler._pendingForTests.size, 0)
})

test('plugin: tanpa argumen membalas cara pakai (tanpa membocorkan URL)', async () => {
  handler._clearPendingForTests()
  const prev = process.env.ERROR_REPORT_URL
  process.env.ERROR_REPORT_URL = 'https://contoh.invalid/rahasia-lapor'
  try {
    const m = fakeMessage(OWNER_JID)
    await handler(m, { text: '', isROwner: true })
    assert.equal(m.replies.length, 1)
    assert.ok(m.replies[0].includes('.bugreport <nama plugin>'))
    assert.ok(!m.replies[0].includes('contoh.invalid'), 'nilai URL bocor ke chat!')
    assert.ok(!m.replies[0].includes('rahasia-lapor'), 'nilai URL bocor ke chat!')
  } finally {
    if (prev === undefined) delete process.env.ERROR_REPORT_URL
    else process.env.ERROR_REPORT_URL = prev
  }
})

test('plugin: plugin tanpa error tercatat -> placeholder berlabel, pending dibuat', async () => {
  handler._clearPendingForTests()
  const m = fakeMessage(OWNER_JID)
  await handler(m, { text: 'plugin-tidak-ada-xyz', isROwner: true })
  assert.equal(m.replies.length, 1)
  assert.ok(m.replies[0].includes('PLACEHOLDER'), 'placeholder tidak berlabel: ' + m.replies[0].slice(0, 200))
  assert.ok(m.replies[0].includes('Tidak ada error tercatat'), 'tidak menjelaskan ketiadaan error')
  assert.ok(m.replies[0].includes('YA'), 'tidak meminta konfirmasi YA')
  assert.equal(handler._pendingForTests.size, 1)
  assert.ok(handler._pendingForTests.has(OWNER_JID))
  handler._clearPendingForTests()
})

test('plugin: balas YA tanpa ERROR_REPORT_URL -> tidak kirim, beri tahu mati', async () => {
  handler._clearPendingForTests()
  const prevUrl = process.env.ERROR_REPORT_URL
  delete process.env.ERROR_REPORT_URL
  const prevFetch = globalThis.fetch
  let called = 0
  globalThis.fetch = async () => { called++; return { ok: true, status: 200 } }
  try {
    const m1 = fakeMessage(OWNER_JID)
    await handler(m1, { text: 'plugin-tidak-ada-xyz', isROwner: true })
    const m2 = fakeMessage(OWNER_JID)
    m2.text = 'YA'
    const consumed = await handler.before(m2, { match: [null, /x/], isROwner: true })
    assert.equal(consumed, true)
    assert.equal(m2.replies.length, 1)
    assert.ok(m2.replies[0].includes('ERROR_REPORT_URL belum di-set'), 'pesan mati tidak muncul: ' + m2.replies[0])
    assert.equal(called, 0, 'fetch terpanggil padahal URL kosong!')
    assert.equal(handler._pendingForTests.size, 0)
  } finally {
    if (prevUrl === undefined) delete process.env.ERROR_REPORT_URL
    else process.env.ERROR_REPORT_URL = prevUrl
    globalThis.fetch = prevFetch
    handler._clearPendingForTests()
  }
})

test('plugin: balas YA dengan URL ter-set -> kirim sekali, lalu pending hilang', async () => {
  handler._clearPendingForTests()
  const prevUrl = process.env.ERROR_REPORT_URL
  process.env.ERROR_REPORT_URL = 'https://contoh.invalid/lapor'
  const prevFetch = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, opts })
    return { ok: true, status: 201 }
  }
  try {
    const m1 = fakeMessage(OWNER_JID)
    await handler(m1, { text: 'plugin-tidak-ada-xyz', isROwner: true })
    const m2 = fakeMessage(OWNER_JID)
    m2.text = 'YA'
    const consumed = await handler.before(m2, { match: [null, /x/], isROwner: true })
    assert.equal(consumed, true)
    assert.equal(calls.length, 1, 'harus tepat 1x POST')
    assert.equal(calls[0].url, 'https://contoh.invalid/lapor')
    assert.equal(calls[0].opts.method, 'POST')
    const body = JSON.parse(calls[0].opts.body)
    assert.equal(body.schema, SCHEMA)
    assert.equal(body.plugin, 'plugin-tidak-ada-xyz')
    assert.equal(handler._pendingForTests.size, 0)
    assert.ok(m2.replies[0].includes('terkirim'), 'balasan sukses tidak muncul: ' + m2.replies[0])
  } finally {
    if (prevUrl === undefined) delete process.env.ERROR_REPORT_URL
    else process.env.ERROR_REPORT_URL = prevUrl
    globalThis.fetch = prevFetch
    handler._clearPendingForTests()
  }
})

test('plugin: balas BATAL membatalkan tanpa kirim; jawaban lain diingatkan', async () => {
  handler._clearPendingForTests()
  const prevFetch = globalThis.fetch
  let called = 0
  globalThis.fetch = async () => { called++; return { ok: true, status: 200 } }
  try {
    const m1 = fakeMessage(OWNER_JID)
    await handler(m1, { text: 'plugin-tidak-ada-xyz', isROwner: true })
    const mOther = fakeMessage(OWNER_JID)
    mOther.text = 'hmm apa ya'
    assert.equal(await handler.before(mOther, { match: [null, /x/], isROwner: true }), true)
    assert.ok(mOther.replies[0].includes('Masih nunggu konfirmasi'))
    assert.equal(handler._pendingForTests.size, 1, 'pending hilang padahal hanya jawaban lain')
    const mNo = fakeMessage(OWNER_JID)
    mNo.text = 'BATAL'
    assert.equal(await handler.before(mNo, { match: [null, /x/], isROwner: true }), true)
    assert.ok(mNo.replies[0].includes('DIBATALKAN'))
    assert.equal(called, 0)
    assert.equal(handler._pendingForTests.size, 0)
  } finally {
    globalThis.fetch = prevFetch
    handler._clearPendingForTests()
  }
})

test('plugin: before tanpa pending tidak mengonsumsi pesan', async () => {
  handler._clearPendingForTests()
  const m = fakeMessage(OWNER_JID)
  m.text = 'YA'
  assert.equal(await handler.before(m, { match: [null, /x/], isROwner: true }), false)
  assert.equal(m.replies.length, 0)
})
