// tests/calc-mock.test.js
// Mock test handler .calc (plugins/tools/calc.js) dengan parser aman.
// Dijalankan: node --test tests/calc-mock.test.js
const test = require('node:test')
const assert = require('node:assert/strict')
const handler = require('../plugins/tools/calc.js')

function mockM(text) {
  const replies = []
  const m = {
    chat: 'test-chat',
    text,
    reply: (msg) => { replies.push(msg); return msg },
  }
  const conn = { math: {} }
  return { m, conn, replies }
}

test('calc 2+3*4 = 14', async () => {
  const { m, conn, replies } = mockM('')
  await handler(m, { conn, text: '2+3*4' })
  assert.equal(replies.length, 1)
  assert.match(replies[0], /14/)
})

test('calc 2-2 = 0 (hasil nol valid)', async () => {
  const { m, conn, replies } = mockM('')
  await handler(m, { conn, text: '2-2' })
  assert.equal(replies.length, 1)
  assert.match(replies[0], /= _0_/)
})

test('calc (2+3)*4 = 20 dan pi', async () => {
  const { m, conn, replies } = mockM('')
  await handler(m, { conn, text: '(2+3)*4' })
  assert.match(replies[0], /20/)
  const t2 = mockM('')
  await handler(t2.m, { conn: t2.conn, text: '2*pi' })
  assert.match(t2.replies[0], /6\.28/)
})

test('calc menolak injeksi kode', async () => {
  const { m, conn, replies } = mockM('')
  await assert.rejects(
    handler(m, { conn, text: 'process.exit()' }),
    /Format salah/
  )
  assert.equal(replies.length, 0)
})

test('calc menolak ekspresi kosong/salah', async () => {
  const { m, conn, replies } = mockM('')
  await assert.rejects(handler(m, { conn, text: '' }), /Format salah/)
  const t2 = mockM('')
  await assert.rejects(handler(t2.m, { conn: t2.conn, text: '1+' }), /Format salah/)
})
