const test = require('node:test')
const assert = require('node:assert/strict')
const cp = require('child_process')
const { resolveRoles, checkAccess } = require('../lib/permission')
const handler = require('../plugins/owner/update')

const OWNER = '628111@s.whatsapp.net'
const BOT_JID = '628999@s.whatsapp.net'
const USER = '628333@s.whatsapp.net'

// JID bot dipakai agar cabang global.conn.user.jid == conn.user.jid terpenuhi.
function fakeCtx(overrides = {}) {
  return {
    conn: { user: { jid: BOT_JID } },
    isROwner: false,
    isOwner: false,
    text: '',
    ...overrides
  }
}

function fakeMessage() {
  const replies = []
  return {
    replies,
    reply: text => { replies.push(text) }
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

test('non-owner memanggil handler: git TIDAK dijalankan', async () => {
  const calls = []
  const origExec = cp.execSync
  cp.execSync = (...args) => { calls.push(args); return Buffer.from('') }
  const origConn = global.conn
  const origReload = global.reload
  global.conn = { user: { jid: BOT_JID } }
  global.reload = () => {}
  try {
    const m = fakeMessage()
    await handler(m, fakeCtx({ isROwner: false, isOwner: false, text: '; rm -rf /' }))
    assert.equal(calls.length, 0)
    assert.equal(m.replies.length, 0)
  } finally {
    cp.execSync = origExec
    global.conn = origConn
    global.reload = origReload
  }
})

test('owner memanggil handler: git pull jalan dengan perintah tetap, tanpa input user', async () => {
  const calls = []
  const origExec = cp.execSync
  cp.execSync = (...args) => { calls.push(args); return Buffer.from('Already up to date.\n') }
  const origConn = global.conn
  const origReload = global.reload
  global.conn = { user: { jid: BOT_JID } }
  const reloaded = []
  global.reload = (a, b) => { reloaded.push(b) }
  try {
    const m = fakeMessage()
    await handler(m, fakeCtx({ isROwner: true, isOwner: true, text: '; rm -rf /' }))
    assert.equal(calls.length, 1)
    assert.equal(calls[0][0], 'git remote set-url origin https://github.com/Azaelve/wabot-aq.git && git pull')
    assert.ok(!calls[0][0].includes('rm -rf'))
    assert.ok(!calls[0][0].includes('Nurutomo'))
    assert.deepEqual(m.replies, ['Already up to date.\n'])
    assert.ok(reloaded.length > 0)
  } finally {
    cp.execSync = origExec
    global.conn = origConn
    global.reload = origReload
  }
})
