const test = require('node:test')
const assert = require('node:assert/strict')
const { createRateLimiter, MAX_BLOCK_MS, RESET_AFTER_MS } = require('../lib/rate-limit')

function fakeClock(start = 1000000) {
  let time = start
  return { now: () => time, advance: (ms) => { time += ms } }
}

const SENDER = '6281111111111@s.whatsapp.net'
const CHAT = '123@g.us'

test('pengirim normal (di bawah batas) selalu lolos', () => {
  const clock = fakeClock()
  const rl = createRateLimiter({ now: clock.now })
  for (let i = 0; i < 20; i++) {
    assert.equal(rl.check({ sender: SENDER, chat: CHAT }).allowed, true)
  }
})

test('spammer kena penalti bertahap: 60 dtk, lalu 3 menit, lalu 10 menit', () => {
  const clock = fakeClock()
  const rl = createRateLimiter({ perSenderPerMin: 3, perChatPerMin: 1000, now: clock.now })
  assert.equal(rl.check({ sender: SENDER, chat: CHAT }).allowed, true)
  assert.equal(rl.check({ sender: SENDER, chat: CHAT }).allowed, true)
  assert.equal(rl.check({ sender: SENDER, chat: CHAT }).allowed, true)
  // Pelanggaran 1: peringatan + blok 60 detik.
  const v1 = rl.check({ sender: SENDER, chat: CHAT })
  assert.equal(v1.allowed, false)
  assert.equal(v1.action, 'warn')
  assert.equal(v1.retryAfterMs, 60 * 1000)
  // Masih dalam blok -> tetap ditolak.
  assert.equal(rl.check({ sender: SENDER, chat: CHAT }).action, 'block')
  // Blok habis -> hitungan jendela baru, tapi pelanggaran naik: blok 3 menit.
  clock.advance(61 * 1000)
  rl.check({ sender: SENDER, chat: CHAT })
  rl.check({ sender: SENDER, chat: CHAT })
  rl.check({ sender: SENDER, chat: CHAT })
  const v2 = rl.check({ sender: SENDER, chat: CHAT })
  assert.equal(v2.allowed, false)
  assert.equal(v2.retryAfterMs, 3 * 60 * 1000)
  // Pelanggaran 3 -> 10 menit (maksimal).
  clock.advance(3 * 60 * 1000 + 1000)
  rl.check({ sender: SENDER, chat: CHAT })
  rl.check({ sender: SENDER, chat: CHAT })
  rl.check({ sender: SENDER, chat: CHAT })
  const v3 = rl.check({ sender: SENDER, chat: CHAT })
  assert.equal(v3.retryAfterMs, 10 * 60 * 1000)
  assert.equal(v3.retryAfterMs, MAX_BLOCK_MS)
})

test('blok kedaluwarsa + 5 menit bersih -> pelanggaran direset, pengirim bisa lagi', () => {
  const clock = fakeClock()
  const rl = createRateLimiter({ perSenderPerMin: 1, perChatPerMin: 1000, now: clock.now })
  rl.check({ sender: SENDER, chat: CHAT })
  const v = rl.check({ sender: SENDER, chat: CHAT })
  assert.equal(v.allowed, false)
  // Lewati blok (60 dtk) + jeda bersih 5 menit -> lembaran baru.
  clock.advance(v.retryAfterMs + RESET_AFTER_MS + 1000)
  assert.equal(rl.check({ sender: SENDER, chat: CHAT }).allowed, true)
  // Pelanggaran berikutnya dihitung dari 1 lagi = peringatan 60 detik, bukan 3 menit.
  const v2 = rl.check({ sender: SENDER, chat: CHAT })
  assert.equal(v2.action, 'warn')
  assert.equal(v2.retryAfterMs, 60 * 1000)
})

test('owner tidak pernah diblokir walau spam', () => {
  const clock = fakeClock()
  const rl = createRateLimiter({ perSenderPerMin: 1, perChatPerMin: 1, now: clock.now })
  for (let i = 0; i < 50; i++) {
    assert.equal(rl.check({ sender: SENDER, chat: CHAT, isOwner: true }).allowed, true)
  }
})

test('batas per chat: banyak pengirim berbeda di satu chat tetap kena batas chat', () => {
  const clock = fakeClock()
  const rl = createRateLimiter({ perSenderPerMin: 1000, perChatPerMin: 3, now: clock.now })
  assert.equal(rl.check({ sender: 'a@s.whatsapp.net', chat: CHAT }).allowed, true)
  assert.equal(rl.check({ sender: 'b@s.whatsapp.net', chat: CHAT }).allowed, true)
  assert.equal(rl.check({ sender: 'c@s.whatsapp.net', chat: CHAT }).allowed, true)
  const over = rl.check({ sender: 'd@s.whatsapp.net', chat: CHAT })
  assert.equal(over.allowed, false)
  assert.match(over.reason, /chat ini/)
})

test('pengirim berbeda tidak saling memblokir', () => {
  const clock = fakeClock()
  const rl = createRateLimiter({ perSenderPerMin: 1, perChatPerMin: 1000, now: clock.now })
  rl.check({ sender: SENDER, chat: CHAT })
  assert.equal(rl.check({ sender: SENDER, chat: CHAT }).allowed, false)
  assert.equal(rl.check({ sender: '6282222222222@s.whatsapp.net', chat: CHAT }).allowed, true)
})
