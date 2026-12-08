// tests/migrasi-bochiteam.test.js — migrasi bochiteam/swhd.js -> plugins/tools/swgchd.js (Wave 2).
// Mock handler: panggil handler dengan mock m/conn, assert command terdaftar +
// jalur error utama. Tanpa jaringan / WA live / ffmpeg (download & enhance tidak
// pernah tercapai di jalur yang diuji: semua gagal sebelum prosesEnhance).
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const handler = require('../plugins/tools/swgchd')

function makeM(overrides = {}) {
  const replies = []
  const reacts = []
  const m = {
    chat: '120363000000000000@g.us',
    sender: '6281234567890@s.whatsapp.net',
    quoted: null,
    msg: {},
    mimetype: '',
    mediaType: '',
    reply: (t) => { replies.push(String(t)); return Promise.resolve() },
    react: (e) => { reacts.push(e); return Promise.resolve() },
    ...overrides,
  }
  m._replies = replies
  m._reacts = reacts
  return m
}

// --- metadata ---------------------------------------------------------------
test('swgchd: metadata command/help/tags/limit', () => {
  assert.equal(typeof handler, 'function')
  assert.ok(handler.command.test('swgchd'), 'cocok .swgchd')
  assert.ok(handler.command.test('uphd'), 'cocok .uphd')
  assert.ok(handler.command.test('SWGCHD'), 'case-insensitive')
  assert.ok(!handler.command.test('swhd'), 'TIDAK cocok .swhd (itu plugin lokal lain)')
  assert.ok(!handler.command.test('upswgc'), 'TIDAK cocok .upswgc (plugin lokal lain)')
  assert.deepEqual(handler.help, ['swgchd', 'uphd'])
  assert.deepEqual(handler.tags, ['status', 'tools'])
  assert.equal(handler.limit, true)
  assert.equal(handler.owner, false)
})

// --- jalur error utama -------------------------------------------------------
test('swgchd: tanpa video & tanpa URL -> reply panduan pemakaian', async () => {
  const m = makeM()
  await handler(m, { conn: {}, text: '', command: 'swgchd', usedPrefix: '.' })
  assert.equal(m._replies.length, 1)
  assert.match(m._replies[0], /reply video/)
  assert.match(m._replies[0], /\.swgchd/)
})

test('swgchd: alias .uphd tanpa media -> panduan yang sama', async () => {
  const m = makeM()
  await handler(m, { conn: {}, text: '', command: 'uphd', usedPrefix: '.' })
  assert.equal(m._replies.length, 1)
  assert.match(m._replies[0], /\.uphd/)
})

test('swgchd: video di chat pribadi tanpa target grup -> tolak (bukan grup)', async () => {
  const m = makeM({
    chat: '6281234567890@s.whatsapp.net',
    quoted: { msg: { mimetype: 'video/mp4' }, mimetype: 'video/mp4', caption: '' },
  })
  await handler(m, { conn: {}, text: '', command: 'swgchd', usedPrefix: '.' })
  assert.equal(m._replies.length, 1)
  assert.match(m._replies[0], /hanya bisa digunakan di dalam grup/)
})

test('swgchd: link grup tidak valid -> tolak sebelum download', async () => {
  const m = makeM({
    quoted: { msg: { mimetype: 'video/mp4' }, mimetype: 'video/mp4', caption: '' },
  })
  const conn = {
    groupGetInviteInfo: async () => { throw new Error('invalid invite') },
  }
  await handler(m, { conn, text: 'https://chat.whatsapp.com/INVALIDCODE123', command: 'swgchd', usedPrefix: '.' })
  assert.equal(m._replies.length, 1)
  assert.match(m._replies[0], /Link grup tidak valid/)
})

test('swgchd: download video gagal -> reply error, react ❌', async () => {
  const m = makeM({
    quoted: {
      msg: { mimetype: 'video/mp4' },
      mimetype: 'video/mp4',
      caption: '',
      download: async () => { throw new Error('mock download fail') },
    },
  })
  await handler(m, { conn: {}, text: '', command: 'swgchd', usedPrefix: '.' })
  assert.equal(m._replies.length, 2)
  assert.match(m._replies[0], /Sedang meningkatkan kualitas video/)
  assert.match(m._replies[1], /Gagal upload status HD/)
  assert.match(m._replies[1], /mock download fail/)
  assert.ok(m._reacts.includes('⏳'))
  assert.ok(m._reacts.includes('❌'))
})

// --- hasil konversi CJS ------------------------------------------------------
test('swgchd: file hasil konversi CJS (tanpa sisa ESM)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'plugins', 'tools', 'swgchd.js'), 'utf8')
  assert.doesNotMatch(src, /export default handler/)
  assert.doesNotMatch(src, /^import /m)
  assert.doesNotMatch(src, /import\.meta/)
  assert.match(src, /module\.exports = handler/)
  assert.match(src, /require\('baileys'\)/)
  assert.match(src, /require\('axios'\)/)
  assert.match(src, /require\('cheerio'\)/)
  assert.ok(src.includes('handler.command = /^(swgchd|uphd)$/i'))
  // header mendokumentasikan: .swhd lokal tetap milik plugins/tools/swhd.js, bukan file ini
  assert.match(src, /BUKAN \.swhd/)
})
