// tests/migrasi-hitoshi.test.js — migrasi HITOSHIMD-V4 (Wave 1).
// Mock handler tiap file: panggil handler dengan mock m/conn, assert
// command terdaftar + perilaku reply tetap sama. Tanpa jaringan / WA live.
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const musik2Handler = require('../plugins/downloader/musik2')
const aicoverHandler = require('../plugins/ai/aicover')

// --- .musik2 -------------------------------------------------------------
test('musik2: metadata command/help/tags', () => {
  assert.deepEqual(musik2Handler.command, ['musik2'])
  assert.deepEqual(musik2Handler.help, ['musik2 <judul lagu / link YouTube>'])
  assert.deepEqual(musik2Handler.tags, ['downloader'])
  assert.equal(typeof musik2Handler, 'function')
})

test('musik2: tanpa teks -> reply contoh pemakaian', async () => {
  const replies = []
  const m = {
    chat: '123@s.whatsapp.net',
    sender: '6281234567890@s.whatsapp.net',
    reply: (t) => { replies.push(t) },
  }
  const conn = { sock: {} }
  await musik2Handler(m, { conn, text: '', command: 'musik2', usedPrefix: '.' })
  assert.equal(replies.length, 1)
  assert.match(replies[0], /Contoh:/)
  assert.match(replies[0], /\.musik2 another love tom odell/)
})

test('musik2: file hasil konversi CJS + BIN_DIR ke library/ root repo', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'plugins', 'downloader', 'musik2.js'), 'utf8')
  assert.doesNotMatch(src, /export default handler/)
  assert.doesNotMatch(src, /^import /m)
  assert.doesNotMatch(src, /createRequire\(import\.meta\.url\)/)
  assert.doesNotMatch(src, /fileURLToPath\(import\.meta\.url\)/)
  assert.doesNotMatch(src, /const require = createRequire/)
  assert.match(src, /module\.exports = handler/)
  assert.match(src, /require\('yt-search'\)/)
  assert.match(src, /path\.join\(__dirname, '\.\.', '\.\.', 'library', 'bin'\)/)
  // binary yt-dlp ikut pindah ke library/bin/ (bukan lagi di plugins-foreign/)
  const bin = path.join(__dirname, '..', 'library', 'bin', 'yt-dlp')
  assert.equal(fs.existsSync(bin), true)
  assert.equal((fs.statSync(bin).mode & 0o111) !== 0, true)
})

// --- .aicover ------------------------------------------------------------
test('aicover: metadata command/help/tags/limit', () => {
  assert.deepEqual(aicoverHandler.command, [
    'aicover', 'cover', 'covermodels', 'listcover',
    'coverpatrick', 'covervillager', 'covermiku',
    'aic', 'cove', 'ler', 'cvr', 'cvrv', 'cvrm',
  ])
  assert.deepEqual(aicoverHandler.help, [
    'aicover <model> [pitch]', 'covermodels',
    'coverpatrick', 'covervillager', 'covermiku',
  ])
  assert.deepEqual(aicoverHandler.tags, ['ai'])
  assert.equal(aicoverHandler.limit, true)
  assert.equal(typeof aicoverHandler, 'function')
})

test('aicover: tanpa audio/link -> reply panduan pemakaian (tanpa jaringan)', async () => {
  const replies = []
  const m = {
    chat: '123@s.whatsapp.net',
    sender: '6281234567890@s.whatsapp.net',
    quoted: null,
    isMedia: false,
    reply: (t) => { replies.push(t) },
  }
  const conn = { sock: {} }
  await aicoverHandler(m, { conn, text: '', command: 'aicover', usedPrefix: '.' })
  assert.equal(replies.length, 1)
  assert.match(replies[0], /AI COVER/)
  assert.match(replies[0], /\.aicover <model> \[pitch\]/)
  assert.match(replies[0], /covermodels/)
})

test('aicover: alias cvr -> coverpatrick, tetap panduan tanpa audio', async () => {
  const replies = []
  const m = {
    chat: '123@s.whatsapp.net',
    sender: '6281234567890@s.whatsapp.net',
    quoted: null,
    isMedia: false,
    reply: (t) => { replies.push(t) },
  }
  const conn = { sock: {} }
  await aicoverHandler(m, { conn, text: '', command: 'cvr', usedPrefix: '.' })
  assert.equal(replies.length, 1)
  assert.match(replies[0], /AI COVER/)
})

test('aicover: file hasil konversi CJS, tanpa dependensi hitoshi-compat', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'plugins', 'ai', 'aicover.js'), 'utf8')
  assert.doesNotMatch(src, /export default handler/)
  assert.doesNotMatch(src, /import\.meta/)
  assert.doesNotMatch(src, /from 'axios'/)
  assert.match(src, /module\.exports = handler/)
  assert.match(src, /require\('axios'\)/)
  assert.match(src, /require\('form-data'\)/)
  assert.match(src, /require\('file-type'\)/)
  // hitoshi-compat hanya disebut di komentar Fase 6, bukan require aktif
  assert.doesNotMatch(src, /^[^/]*require\(.*hitoshi-compat/m)
})
