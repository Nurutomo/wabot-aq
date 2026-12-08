const test = require('node:test')
const assert = require('node:assert/strict')
const { createTwoStep, CONFIRM_TTL_MS, MAX_ATTEMPTS } = require('../lib/two-step')

function fakeClock(start = 1000000) {
  let time = start
  return { now: () => time, advance: (ms) => { time += ms } }
}

const OWNER = '6281234567890@s.whatsapp.net'
const OTHER = '6281111111111@s.whatsapp.net'

test('request menghasilkan kode 6 digit dan verify benar -> ok sekali saja', () => {
  const clock = fakeClock()
  const ts = createTwoStep({ now: clock.now, randomCode: () => '123456' })
  const req = ts.requestConfirmation({ ownerJid: OWNER, action: 'restart' })
  assert.equal(req.code, '123456')
  const ok = ts.verifyConfirmation({ ownerJid: OWNER, code: '123456' })
  assert.equal(ok.ok, true)
  assert.equal(ok.action, 'restart')
  // Dipakai ulang -> gagal.
  assert.deepEqual(ts.verifyConfirmation({ ownerJid: OWNER, code: '123456' }), { ok: false, reason: 'tidak ada konfirmasi yang menunggu' })
})

test('kode salah -> gagal, percobaan ke-3 menghanguskan konfirmasi', () => {
  const clock = fakeClock()
  const ts = createTwoStep({ now: clock.now, randomCode: () => '123456' })
  ts.requestConfirmation({ ownerJid: OWNER, action: 'restart' })
  assert.equal(ts.verifyConfirmation({ ownerJid: OWNER, code: '000000' }).ok, false)
  assert.equal(ts.verifyConfirmation({ ownerJid: OWNER, code: '111111' }).ok, false)
  const third = ts.verifyConfirmation({ ownerJid: OWNER, code: '222222' })
  assert.equal(third.ok, false)
  assert.match(third.reason, /dibatalkan/)
  // Kode benar pun sudah tidak berlaku.
  assert.equal(ts.verifyConfirmation({ ownerJid: OWNER, code: '123456' }).ok, false)
  // Tapi kode salah 1x masih memberi kesempatan (kode benar tetap bisa).
  ts.requestConfirmation({ ownerJid: OWNER, action: 'restart' })
  assert.equal(ts.verifyConfirmation({ ownerJid: OWNER, code: '000000' }).ok, false)
  assert.equal(ts.verifyConfirmation({ ownerJid: OWNER, code: '123456' }).ok, true)
})

test('kode kedaluwarsa setelah 60 detik', () => {
  const clock = fakeClock()
  const ts = createTwoStep({ now: clock.now, randomCode: () => '123456' })
  ts.requestConfirmation({ ownerJid: OWNER, action: 'delplugins' })
  clock.advance(CONFIRM_TTL_MS + 1)
  const res = ts.verifyConfirmation({ ownerJid: OWNER, code: '123456' })
  assert.equal(res.ok, false)
  assert.match(res.reason, /kedaluwarsa/)
})

test('kode dari JID berbeda -> gagal, permintaan pemilik tetap ada', () => {
  const clock = fakeClock()
  const ts = createTwoStep({ now: clock.now, randomCode: () => '123456' })
  ts.requestConfirmation({ ownerJid: OWNER, action: 'restart' })
  assert.equal(ts.verifyConfirmation({ ownerJid: OTHER, code: '123456' }).ok, false)
  assert.equal(ts.verifyConfirmation({ ownerJid: OWNER, code: '123456' }).ok, true)
})

test('permintaan baru menggantikan yang lama; peek tidak mengonsumsi', () => {
  const clock = fakeClock()
  let codes = ['111111', '222222']
  const ts = createTwoStep({ now: clock.now, randomCode: () => codes.shift() })
  ts.requestConfirmation({ ownerJid: OWNER, action: 'restart' })
  ts.requestConfirmation({ ownerJid: OWNER, action: 'gantifile' })
  assert.equal(ts.peekConfirmation(OWNER).action, 'gantifile')
  assert.equal(ts.verifyConfirmation({ ownerJid: OWNER, code: '111111' }).ok, false)
  assert.equal(ts.verifyConfirmation({ ownerJid: OWNER, code: '222222' }).ok, true)
})

test('tanpa permintaan -> verify gagal dengan alasan jelas', () => {
  const ts = createTwoStep({})
  assert.equal(ts.verifyConfirmation({ ownerJid: OWNER, code: '123456' }).ok, false)
})

test('MAX_ATTEMPTS = 3 dan TTL = 60 detik', () => {
  assert.equal(MAX_ATTEMPTS, 3)
  assert.equal(CONFIRM_TTL_MS, 60000)
})
