const test = require('node:test')
const assert = require('node:assert/strict')
const { nextDelay, createRestartPolicy } = require('../lib/restart-policy')

function fakeClock(start = 0) {
  let time = start
  return { now: () => time, advance: ms => { time += ms } }
}

test('nextDelay naik eksponensial tiap percobaan lalu mentok di batas atas', () => {
  assert.equal(nextDelay(1), 1000)
  assert.equal(nextDelay(2), 2000)
  assert.equal(nextDelay(3), 4000)
  assert.equal(nextDelay(4), 8000)
  assert.equal(nextDelay(5), 16000)
  assert.equal(nextDelay(6), 32000)
  assert.equal(nextDelay(7), 60000)
  assert.equal(nextDelay(8), 60000)
  assert.equal(nextDelay(100), 60000)
  assert.equal(nextDelay(0), 0)
})

test('nextDelay menghormati base dan batas kustom', () => {
  assert.equal(nextDelay(1, { baseDelayMs: 500, maxDelayMs: 5000 }), 500)
  assert.equal(nextDelay(3, { baseDelayMs: 500, maxDelayMs: 5000 }), 2000)
  assert.equal(nextDelay(5, { baseDelayMs: 500, maxDelayMs: 5000 }), 5000)
})

test('recordCrash menaikkan delay tiap crash berurutan', () => {
  const clock = fakeClock()
  const policy = createRestartPolicy({ now: clock.now })

  policy.recordStart()
  assert.deepEqual(policy.recordCrash(), { shouldRestart: true, delayMs: 1000, attempt: 1, reason: 'crash' })
  assert.deepEqual(policy.recordCrash(), { shouldRestart: true, delayMs: 2000, attempt: 2, reason: 'crash' })
  assert.deepEqual(policy.recordCrash(), { shouldRestart: true, delayMs: 4000, attempt: 3, reason: 'crash' })
  assert.equal(policy.attempts, 3)
})

test('setelah maxAttempts crash berurutan, shouldRestart = false (berhenti)', () => {
  const clock = fakeClock()
  const policy = createRestartPolicy({ maxAttempts: 5, now: clock.now })

  policy.recordStart()
  for (let i = 1; i <= 5; i++) {
    const decision = policy.recordCrash()
    assert.equal(decision.shouldRestart, true)
    assert.equal(decision.attempt, i)
  }
  const giveUp = policy.recordCrash()
  assert.equal(giveUp.shouldRestart, false)
  assert.equal(giveUp.delayMs, 0)
  assert.equal(giveUp.attempt, 6)
  assert.equal(giveUp.reason, 'max-attempts')
  // Tetap berhenti walau crash lagi
  assert.equal(policy.recordCrash().shouldRestart, false)
})

test('child stabil selama stableMs mereset counter ke 0', () => {
  const clock = fakeClock()
  const policy = createRestartPolicy({ stableMs: 60000, now: clock.now })

  policy.recordStart()
  policy.recordCrash() // attempt 1, delay 1000
  policy.recordCrash() // attempt 2, delay 2000
  assert.equal(policy.attempts, 2)

  // Restart, lalu child hidup stabil 60 detik sebelum crash lagi
  policy.recordStart()
  clock.advance(60000)
  assert.equal(policy.recordStable(), true)
  assert.equal(policy.attempts, 0)

  const next = policy.recordCrash()
  assert.equal(next.attempt, 1)
  assert.equal(next.delayMs, 1000)
  assert.equal(next.shouldRestart, true)
})

test('recordStable tidak mereset bila child belum cukup lama hidup', () => {
  const clock = fakeClock()
  const policy = createRestartPolicy({ stableMs: 60000, now: clock.now })

  policy.recordStart()
  policy.recordCrash()
  clock.advance(59999)
  assert.equal(policy.recordStable(), false)
  assert.equal(policy.attempts, 1)

  // Crash sebelum stabil: counter tetap berlanjut, bukan reset
  const next = policy.recordCrash()
  assert.equal(next.attempt, 2)
  assert.equal(next.delayMs, 2000)
})

test('recordCrash otomatis mereset bila child sempat stabil sebelum crash', () => {
  const clock = fakeClock()
  const policy = createRestartPolicy({ stableMs: 60000, now: clock.now })

  policy.recordStart()
  policy.recordCrash()
  policy.recordCrash()
  policy.recordStart()
  clock.advance(61000)
  const next = policy.recordCrash()
  assert.equal(next.attempt, 1)
  assert.equal(next.delayMs, 1000)
})

test('exit code 0 bukan crash: tidak restart dan counter direset', () => {
  const clock = fakeClock()
  const policy = createRestartPolicy({ now: clock.now })

  policy.recordStart()
  policy.recordCrash()
  policy.recordCrash()
  assert.equal(policy.attempts, 2)

  const clean = policy.recordExit(0)
  assert.deepEqual(clean, { shouldRestart: false, delayMs: 0, attempt: 0, reason: 'clean-exit' })
  assert.equal(policy.attempts, 0)
})

test('recordExit dengan code != 0 sama dengan recordCrash', () => {
  const clock = fakeClock()
  const policy = createRestartPolicy({ now: clock.now })

  policy.recordStart()
  const decision = policy.recordExit(1)
  assert.equal(decision.shouldRestart, true)
  assert.equal(decision.delayMs, 1000)
  assert.equal(decision.attempt, 1)
  assert.equal(decision.reason, 'crash')
})

test('reset membersihkan counter dan waktu start (restart manual)', () => {
  const clock = fakeClock()
  const policy = createRestartPolicy({ now: clock.now })

  policy.recordStart()
  policy.recordCrash()
  policy.reset()
  assert.equal(policy.attempts, 0)
  assert.equal(policy.recordStable(), false)
})
