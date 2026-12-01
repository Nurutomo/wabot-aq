// tests/arithmetic.test.js
// Tes lib/arithmetic.js (parser matematika aman pengganti `new Function`).
// Dijalankan: node --test tests/arithmetic.test.js
const test = require('node:test')
const assert = require('node:assert/strict')
const { evaluate } = require('../lib/arithmetic.js')

test('aritmatika dasar', () => {
  assert.equal(evaluate('2+3'), 5)
  assert.equal(evaluate('2+3*4'), 14) // precedence * sebelum +
  assert.equal(evaluate('(2+3)*4'), 20)
  assert.equal(evaluate('10/2'), 5)
  assert.equal(evaluate('2-5'), -3)
  assert.equal(evaluate('2.5*2'), 5)
  assert.equal(evaluate('2-2'), 0) // 0 adalah hasil valid (bug lama: 0 dianggap error)
})

test('kurung dan minus unary', () => {
  assert.equal(evaluate('((2+3))'), 5)
  assert.equal(evaluate('-5'), -5)
  assert.equal(evaluate('2*-3'), -6)
  assert.equal(evaluate('-(2+3)'), -5)
})

test('konstanta pi dan e', () => {
  assert.equal(evaluate('pi'), Math.PI)
  assert.equal(evaluate('π'), Math.PI)
  assert.equal(evaluate('e'), Math.E)
  assert.equal(evaluate('2*pi'), 2 * Math.PI)
  assert.equal(evaluate('2*π'), 2 * Math.PI)
})

test('ekspresi tidak valid harus throw', () => {
  assert.throws(() => evaluate(''), /kosong/)
  assert.throws(() => evaluate('1+'), /tidak lengkap|tidak valid/)
  assert.throws(() => evaluate('(2+3'), /seimbang/)
  assert.throws(() => evaluate('2..3'), /tidak valid/)
  assert.throws(() => evaluate('2+*3'), /tidak valid/)
})

test('upaya injeksi kode harus throw (tidak dieksekusi)', () => {
  // Kata/kode JS apa pun selain pi/e harus ditolak
  assert.throws(() => evaluate('process.exit()'), /tidak dikenal|tidak didukung/)
  assert.throws(() => evaluate('Math.PI'), /tidak dikenal/)
  assert.throws(() => evaluate('1;console.log(1)'), /tidak didukung|tidak valid/)
  assert.throws(() => evaluate('__proto__'), /tidak dikenal|tidak didukung/)
  assert.throws(() => evaluate('require("fs")'), /tidak dikenal|tidak didukung/)
  assert.throws(() => evaluate('1+2)'), /tidak valid/)
})

test('pembagian nol menghasilkan Infinity (ditolak handler via isFinite)', () => {
  assert.equal(evaluate('1/0'), Infinity)
})
