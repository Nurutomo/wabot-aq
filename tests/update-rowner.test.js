// tests/update-rowner.test.js — .update hanya untuk real owner + perilaku baru.
//
// plugins/owner/update.js adalah VERSI USER (2026-11-30 ~08:40 WIB):
// tanpa shell, --ff-only, dua langkah dengan kode, auto-revert bila
// node test.js gagal. Tes perilaku lengkapnya ada di tests/update-user.test.js
// (git di-mock). File ini hanya memastikan gerbang peran (rowner) dan
// bahwa pemanggilan langsung handler menjalankan pratinjau (gerbang
// rowner ditegakkan handler.js lewat checkAccess, BUKAN di dalam plugin).
const test = require('node:test')
const assert = require('node:assert/strict')

const OWNER = '628111@s.whatsapp.net'
const BOT_JID = '628999@s.whatsapp.net'
const USER = '628333@s.whatsapp.net'

// Mock execFile SEBELUM plugin di-require (git tidak pernah jalan nyata).
const calls = []
function fakeExecFile(cmd, args, opts, cb) {
  if (typeof opts === 'function') { cb = opts; opts = {} }
  calls.push({ cmd, args: [...(args || [])] })
  process.nextTick(() => {
    const key = (args || []).join(' ')
    let out = ''
    if (cmd === 'git' && key === 'rev-parse --show-toplevel') out = '/tmp/fake-root'
    else if (cmd === 'git' && key === 'rev-parse --abbrev-ref HEAD') out = 'Azl'
    else if (cmd === 'git' && key === 'status --porcelain --untracked-files=no') out = ''
    else if (cmd === 'git' && key === 'fetch --quiet origin Azl') out = ''
    else if (cmd === 'git' && key === 'rev-parse HEAD') out = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
    else if (cmd === 'git' && key === 'rev-parse FETCH_HEAD') out = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
    else if (cmd === 'git' && key.startsWith('merge-base')) out = ''
    else if (cmd === 'git' && key.startsWith('log --oneline')) out = 'bbbbbbb x'
    else if (cmd === 'git' && key.startsWith('diff --name-only')) out = 'lib/a.js'
    cb(null, { stdout: out, stderr: '' })
  })
}
require.cache['child_process'] = { exports: { execFile: fakeExecFile } }
const { resolveRoles, checkAccess } = require('../lib/permission')
const handler = require('../plugins/owner/update')

global.conn = { user: { jid: BOT_JID } }

function fakeCtx(overrides = {}) {
  return {
    conn: { user: { jid: BOT_JID } },
    isROwner: false,
    isOwner: false,
    text: '',
    ...overrides
  }
}

function fakeMessage(sender) {
  const replies = []
  return {
    sender: sender || OWNER,
    replies,
    reply: (text) => { replies.push(String(text)); return Promise.resolve() }
  }
}

test('update hanya untuk real owner (handler.rowner = true)', () => {
  assert.equal(handler.rowner, true)
})

test('checkAccess menolak non-owner dengan alasan rowner', () => {
  const nonOwner = resolveRoles(USER, { owner: ['628111'] })
  assert.equal(nonOwner.isROwner, false)
  assert.deepEqual(checkAccess(handler, nonOwner), { allowed: false, reason: 'rowner' })
  // fromMe (isOwner tanpa isROwner) tetap ditolak oleh rowner.
  const fromMe = resolveRoles(USER, { fromMe: true })
  assert.equal(fromMe.isOwner, true)
  assert.equal(fromMe.isROwner, false)
  assert.deepEqual(checkAccess(handler, fromMe), { allowed: false, reason: 'rowner' })
})

test('checkAccess mengizinkan real owner', () => {
  const owner = resolveRoles(OWNER, { owner: ['628111'] })
  assert.equal(owner.isROwner, true)
  assert.deepEqual(checkAccess(handler, owner), { allowed: true, reason: '' })
})

test('pemanggilan langsung handler: pratinjau jalan (tanpa shell, tanpa git pull)', async () => {
  calls.length = 0
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx({ isROwner: true, isOwner: true }), args: [] })
  assert.equal(m.replies.length, 1)
  assert.match(m.replies[0], /Update tersedia/)
  assert.ok(calls.every((c) => c.cmd === 'git' || c.cmd === process.execPath))
  assert.equal(calls.some((c) => (c.args || []).join(' ').includes('pull')), false)
  assert.equal(calls.some((c) => (c.args || []).join(' ').includes('remote set-url')), false)
})

test('non-owner TIDAK diblokir di dalam plugin — gerbangnya checkAccess di handler.js', async () => {
  // Plugin mengandalkan handler.js (checkAccess + handler.rowner) untuk
  // menolak non-owner sebelum plugin dipanggil. Pemanggilan langsung
  // tetap menjalankan pratinjau; ini perilaku yang disengaja.
  calls.length = 0
  const m = fakeMessage(USER)
  await handler(m, { ...fakeCtx({ isROwner: false, isOwner: false }), args: [] })
  assert.equal(m.replies.length, 1)
  assert.match(m.replies[0], /Update tersedia/)
})
