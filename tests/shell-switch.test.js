// tests/shell-switch.test.js — dead man's switch untuk shell `$` (exec2.js).
//
// Default DISARMED; `.shellon` (rowner) mencetak kode 6 digit ke KONSOL
// server (bukan ke chat); `.shell <kode>` mengaktifkan shell 10 menit;
// tanpa aktivitas owner 10 menit shell otomatis DISARMED.
// Jam + random di-inject (bukan setTimeout asli) agar tes deterministik.

const test = require('node:test')
const assert = require('node:assert/strict')

const OWNER = '628111@s.whatsapp.net'
const BOT_JID = '628999@s.whatsapp.net'
const OTHER = '628333@s.whatsapp.net'

// Mock child_process.exec SEBELUM plugin di-require (shell tidak pernah jalan nyata).
const execCalls = []
function fakeExec(cmd, cb) {
  execCalls.push(String(cmd))
  process.nextTick(() => cb(null, { stdout: 'mock-out\n', stderr: '' }))
}
require.cache['child_process'] = { exports: { exec: fakeExec } }

const handler = require('../plugins/tools/exec2')

global.conn = { user: { jid: BOT_JID } }
global.prefix = /^\./ // untuk parseShellControl (.shellon / .shell)

// Tangkap console.log (kode .shellon dicetak ke konsol, bukan ke chat).
const consoleLines = []
const origLog = console.log
console.log = (...args) => { consoleLines.push(args.join(' ')) }
test.after(() => { console.log = origLog })

// Jam + random yang bisa dikontrol.
let nowMs = 1000000
const now = () => nowMs
const FIXED_CODE = 123456
const randomInt = () => FIXED_CODE

function reset() {
  nowMs = 1000000
  execCalls.length = 0
  consoleLines.length = 0
  handler._resetShellSwitch({ now, randomInt })
}

function fakeMessage(sender, text) {
  const replies = []
  return {
    sender: sender || OWNER,
    text: text || '',
    replies,
    reply: (t) => { replies.push(String(t)); return Promise.resolve() },
  }
}

function fakeCtx(overrides = {}) {
  return {
    conn: { user: { jid: BOT_JID } },
    isROwner: true,
    isOwner: true,
    command: '',
    text: '',
    ...overrides,
  }
}

// Panggil main handler seolah `$ <cmd>` (command = kata pertama, text = sisanya).
async function runShell(shellCmd) {
  const parts = String(shellCmd).trim().split(/\s+/)
  const m = fakeMessage(OWNER, '$ ' + shellCmd)
  await handler(m, fakeCtx({ command: parts[0] || '', text: parts.slice(1).join(' ') }))
  return m
}

// (a) Default DISARMED -> `$` ditolak, exec tidak jalan.
test('(a) default DISARMED: $ ditolak', async () => {
  reset()
  assert.equal(handler._shellSwitch._state().armed, false)
  const m = await runShell('echo hi')
  assert.equal(execCalls.length, 0, 'exec tidak boleh jalan saat DISARMED')
  assert.match(m.replies.join('\n'), /Shell mati/)
})

// (b) `.shellon` membuat kode, TIDAK menampilkan kode di balasan chat.
test('(b) .shellon: kode ke konsol, bukan ke chat', async () => {
  reset()
  const m = fakeMessage(OWNER, '.shellon')
  const handled = await handler.before(m, { isROwner: true })
  assert.equal(handled, true, '.shellon harus ditangani before')
  assert.equal(consoleLines.length, 1, 'kode harus dicetak sekali ke konsol')
  assert.match(consoleLines[0], /\[shell\] Kode aktivasi: 123456/, 'konsol berisi kode')
  assert.match(consoleLines[0], /5 menit/, 'konsol menyebut masa berlaku')
  assert.equal(m.replies.length, 1)
  assert.match(m.replies[0], /konsol server/, 'balasan chat mengarahkan ke konsol')
  assert.doesNotMatch(m.replies[0], /123456/, 'balasan chat TIDAK boleh berisi kode')
})

// (c) `.shell <kode benar>` -> ARMED dan `$` jalan.
test('(c) .shell kode benar: ARMED lalu $ jalan', async () => {
  reset()
  const m1 = fakeMessage(OWNER, '.shellon')
  await handler.before(m1, { isROwner: true })
  const m2 = fakeMessage(OWNER, '.shell 123456')
  const handled = await handler.before(m2, { isROwner: true })
  assert.equal(handled, true)
  assert.match(m2.replies.join('\n'), /Shell aktif/)
  assert.equal(handler._shellSwitch._state().armed, true)
  const m3 = await runShell('echo hi')
  assert.equal(execCalls.length, 1, 'exec jalan sekali saat ARMED')
  assert.equal(execCalls[0], 'echo hi')
  assert.match(m3.replies.join('\n'), /Executing/)
})

// (d) Kode salah ditolak (dan kode hangus — sekali pakai).
test('(d) kode salah ditolak', async () => {
  reset()
  await handler.before(fakeMessage(OWNER, '.shellon'), { isROwner: true })
  const m = fakeMessage(OWNER, '.shell 000000')
  await handler.before(m, { isROwner: true })
  assert.match(m.replies.join('\n'), /Kode salah atau sudah kedaluwarsa/)
  assert.equal(handler._shellSwitch._state().armed, false)
  // Kode benar pun sudah hangus karena sekali pakai.
  const m2 = fakeMessage(OWNER, '.shell 123456')
  await handler.before(m2, { isROwner: true })
  assert.match(m2.replies.join('\n'), /Kode salah atau sudah kedaluwarsa/)
  assert.equal(handler._shellSwitch._state().armed, false)
})

// (e) Kode kadaluarsa (lewat 5 menit) ditolak.
test('(e) kode kadaluarsa ditolak', async () => {
  reset()
  await handler.before(fakeMessage(OWNER, '.shellon'), { isROwner: true })
  nowMs += 5 * 60 * 1000 + 1 // lewat 5 menit
  const m = fakeMessage(OWNER, '.shell 123456')
  await handler.before(m, { isROwner: true })
  assert.match(m.replies.join('\n'), /Kode salah atau sudah kedaluwarsa/)
  assert.equal(handler._shellSwitch._state().armed, false)
})

// (f) Kode dari pengirim lain ditolak (factory + before).
test('(f) kode dari pengirim lain ditolak', async () => {
  reset()
  // Level factory: kode terikat ke pengirim.
  const sw = handler._createShellSwitch({ now, randomInt })
  sw.requestCode(OWNER)
  const res = sw.verifyCode(OTHER, '123456')
  assert.equal(res.ok, false)
  assert.equal(res.reason, 'sender')
  assert.equal(sw._state().armed, false)
  // Level plugin: non-owner tidak bisa memakai .shell (before mengabaikan).
  await handler.before(fakeMessage(OWNER, '.shellon'), { isROwner: true })
  const m = fakeMessage(OTHER, '.shell 123456')
  const handled = await handler.before(m, { isROwner: false })
  assert.equal(handled, false, 'non-owner tidak ditangani')
  assert.equal(m.replies.length, 0, 'non-owner tidak dapat balasan')
  assert.equal(handler._shellSwitch._state().armed, false)
})

// (g) Setelah 10 menit tanpa aktivitas -> DISARMED (jam inject).
test('(g) 10 menit tanpa aktivitas: DISARMED', async () => {
  reset()
  await handler.before(fakeMessage(OWNER, '.shellon'), { isROwner: true })
  await handler.before(fakeMessage(OWNER, '.shell 123456'), { isROwner: true })
  assert.equal(handler._shellSwitch._state().armed, true)
  nowMs += 10 * 60 * 1000 // tepat 10 menit tanpa aktivitas
  assert.equal(handler._shellSwitch.isArmed(), false, 'tepat 10 menit -> DISARMED')
  const m = await runShell('echo hi')
  assert.equal(execCalls.length, 0, 'exec tidak jalan setelah DISARMED')
  assert.match(m.replies.join('\n'), /Shell mati/)
})

// (h) Aktivitas owner me-reset timer 10 menit.
test('(h) aktivitas owner me-reset timer', async () => {
  reset()
  await handler.before(fakeMessage(OWNER, '.shellon'), { isROwner: true })
  await handler.before(fakeMessage(OWNER, '.shell 123456'), { isROwner: true })
  assert.equal(handler._shellSwitch._state().armed, true)
  nowMs += 9 * 60 * 1000 // 9 menit berlalu
  // Aktivitas owner (pesan apa pun, mis. .ping) me-reset timer.
  await handler.before(fakeMessage(OWNER, '.ping'), { isROwner: true })
  nowMs += 9 * 60 * 1000 // 9 menit lagi (total 18 menit sejak ARMED, tapi 9 menit sejak aktivitas terakhir)
  assert.equal(handler._shellSwitch.isArmed(), true, 'masih ARMED karena aktivitas me-reset timer')
  const m = await runShell('echo hi')
  assert.equal(execCalls.length, 1, 'exec jalan karena masih ARMED')
})

// Tambahan: `.shell` tanpa kode -> petunjuk pakai (bukan bocor kode).
test('tambahan: .shell tanpa kode memberi petunjuk pakai', async () => {
  reset()
  const m = fakeMessage(OWNER, '.shell')
  const handled = await handler.before(m, { isROwner: true })
  assert.equal(handled, true)
  assert.match(m.replies.join('\n'), /\.shell <kode>/)
  assert.doesNotMatch(m.replies.join('\n'), /123456/)
})

// Tambahan: kode hanya 1 pending (minta baru = ganti yang lama).
test('tambahan: minta kode baru mengganti yang lama', async () => {
  reset()
  const seq = () => { let n = 111111; return () => n++ }
  // Bagian 1: kode lama hangus setelah minta baru.
  const sw1 = handler._createShellSwitch({ now, randomInt: seq() })
  sw1.requestCode(OWNER) // 111111
  sw1.requestCode(OWNER) // 111112 (ganti yang lama)
  assert.equal(sw1.verifyCode(OWNER, '111111').ok, false, 'kode lama hangus')
  // Bagian 2: kode baru berlaku (instance baru — sekali pakai: percobaan
  // verifikasi pertama menghanguskan kode pending, jadi tidak bisa dites
  // dua-duanya pada instance yang sama).
  const sw2 = handler._createShellSwitch({ now, randomInt: seq() })
  sw2.requestCode(OWNER) // 111111
  sw2.requestCode(OWNER) // 111112 (ganti yang lama)
  assert.equal(sw2.verifyCode(OWNER, '111112').ok, true, 'kode baru berlaku')
})
