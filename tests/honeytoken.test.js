const test = require('node:test')
const assert = require('node:assert/strict')
const { HONEYTOKEN_PATTERN, scanForHoneytoken, containsHoneytoken } = require('../lib/honeytoken')

test('honeytoken di teks terdeteksi beserta kodenya', () => {
  const r = scanForHoneytoken('key bocor: HONEYTOKEN-wabot-0000-xxxx jangan dipakai')
  assert.equal(r.found, true)
  assert.deepEqual(r.matches, ['HONEYTOKEN-wabot-0000-xxxx'])
  assert.equal(containsHoneytoken('ada HONEYTOKEN-abc-123 di sini'), true)
})

test('teks bersih tidak memicu', () => {
  assert.deepEqual(scanForHoneytoken('halo, apa kabar?'), { found: false, matches: [] })
  assert.deepEqual(scanForHoneytoken(''), { found: false, matches: [] })
  assert.deepEqual(scanForHoneytoken(null), { found: false, matches: [] })
  assert.deepEqual(scanForHoneytoken('HONEY adalah madu'), { found: false, matches: [] })
  assert.deepEqual(scanForHoneytoken('TOKEN-wabot-0000'), { found: false, matches: [] })
})

test('beberapa honeytoken: matches unik sesuai urutan', () => {
  const r = scanForHoneytoken('HONEYTOKEN-a-1 dan HONEYTOKEN-b-2 dan HONEYTOKEN-a-1 lagi')
  assert.equal(r.found, true)
  assert.deepEqual(r.matches, ['HONEYTOKEN-a-1', 'HONEYTOKEN-b-2'])
})

test('pola JELAS palsu (bukan key layanan sungguhan)', () => {
  assert.match('HONEYTOKEN-wabot-0000-xxxx', HONEYTOKEN_PATTERN)
  assert.doesNotMatch('sk-abcdefghij1234567890', HONEYTOKEN_PATTERN)
})

test('hook error-log: honeytoken di error menandai kebocoran', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const alertFile = path.join(__dirname, '..', 'logs', 'honeytoken-alert.jsonl')
  const hadAlert = fs.existsSync(alertFile)
  const before = hadAlert ? fs.readFileSync(alertFile, 'utf8') : ''
  global.__honeytokenLeaked = false
  const { logUserError } = require('../lib/error-log')
  const id = logUserError({
    stage: 'command',
    command: 'test',
    text: 'coba HONEYTOKEN-wabot-0000-xxxx bocor',
    sender: '6281234567890@s.whatsapp.net',
    chat: '6281234567890@s.whatsapp.net',
    plugin: 'test.js',
    error: new Error('contoh error'),
  })
  assert.ok(id, 'logUserError mengembalikan id')
  assert.equal(global.__honeytokenLeaked, true)
  const after = fs.readFileSync(alertFile, 'utf8')
  assert.ok(after.length > before.length, 'alert tertulis ke logs/honeytoken-alert.jsonl')
  const last = JSON.parse(after.trim().split('\n').pop())
  assert.deepEqual(last.matches, ['HONEYTOKEN-wabot-0000-xxxx'])
  // Bersihkan: kembalikan file alert seperti semula (log error biasa tetap ada).
  if (!hadAlert) fs.unlinkSync(alertFile)
  else fs.writeFileSync(alertFile, before)
  delete global.__honeytokenLeaked
})

test('hook error-log: teks bersih tidak menandai kebocoran', () => {
  const { logUserError } = require('../lib/error-log')
  global.__honeytokenLeaked = false
  logUserError({
    stage: 'command', command: 'test', text: 'error biasa tanpa token',
    sender: 'x', chat: 'y', plugin: 'test.js', error: new Error('biasa'),
  })
  assert.equal(global.__honeytokenLeaked, false)
  delete global.__honeytokenLeaked
})
