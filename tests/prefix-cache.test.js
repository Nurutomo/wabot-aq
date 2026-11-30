// tests/prefix-cache.test.js
// Item 6 review: RegExp prefix di-cache per string — compile sekali,
// dipakai ulang untuk banyak pesan. Buktikan dengan identitas objek
// (===) dan jumlah entri cache.
const test = require('node:test')
const assert = require('node:assert/strict')
const { str2Regex, prefixRegex, clearPrefixCache, _cache } = require('../lib/prefix-cache')

test('prefixRegex mengembalikan objek RegExp yang SAMA untuk string yang sama', () => {
  clearPrefixCache()
  const a = prefixRegex('.')
  const b = prefixRegex('.')
  assert.strictEqual(a, b)
  assert.equal(_cache.size, 1)
})

test('string prefix berbeda -> RegExp berbeda', () => {
  clearPrefixCache()
  const dot = prefixRegex('.')
  const bang = prefixRegex('!')
  assert.notStrictEqual(dot, bang)
  assert.equal(_cache.size, 2)
})

test('compile sekali untuk banyak pesan (cache tidak tumbuh)', () => {
  clearPrefixCache()
  for (let i = 0; i < 100; i++) prefixRegex('.')
  assert.equal(_cache.size, 1)
  for (let i = 0; i < 50; i++) prefixRegex('!')
  assert.equal(_cache.size, 2)
})

test('prefixRegex lolos karakter khusus (str2Regex)', () => {
  clearPrefixCache()
  const re = prefixRegex('.')
  assert.equal(re.source, '\\.')
  assert.ok(re.exec('.ping'))
  assert.equal(re.exec('xping'), null)
  // '.' harus cocok sebagai titik literal, bukan "karakter apa saja"
  assert.equal(re.exec('aping'), null)
})

test('prefixRegex untuk prefix multi-karakter', () => {
  clearPrefixCache()
  const re = prefixRegex('bot.')
  assert.equal(re.source, 'bot\\.')
  assert.ok(re.exec('bot.ping'))
  assert.equal(re.exec('botxping'), null)
})

test('RegExp hasil cache stateless (tanpa flag g) — exec berulang sama', () => {
  clearPrefixCache()
  const re = prefixRegex('.')
  assert.equal(re.exec('.a')[0], '.')
  assert.equal(re.exec('.b')[0], '.')
  assert.equal(re.exec('.c')[0], '.')
})

test('clearPrefixCache mengosongkan cache', () => {
  prefixRegex('.')
  assert.ok(_cache.size >= 1)
  clearPrefixCache()
  assert.equal(_cache.size, 0)
})

test('str2Regex meng-escape semua karakter khusus regex', () => {
  assert.equal(str2Regex('a|b'), 'a\\|b')
  assert.equal(str2Regex('a+b*c?d'), 'a\\+b\\*c\\?d')
  assert.equal(str2Regex('[x]'), '\\[x\\]')
  assert.equal(str2Regex('(x)'), '\\(x\\)')
  assert.equal(str2Regex('a^b$c'), 'a\\^b\\$c')
})
