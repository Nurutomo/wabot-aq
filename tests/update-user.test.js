// tests/update-user.test.js — Tes perilaku .update versi user (115 baris).
//
// File plugins/owner/update.js DITULIS USER (2026-11-30 ~08:40 WIB) —
// tes ini TIDAK mengubah implementasinya. Semua git di-mock lewat
// require.cache['child_process'] SEBELUM plugin di-require, jadi tidak
// ada perintah git nyata yang jalan dan repo asli tidak tersentuh.
//
// Yang diuji: pratinjau + kode sekali pakai 60 detik terikat pengirim,
// kode salah/kedaluwarsa/JID beda ditolak, HEAD berubah ditolak,
// worktree kotor ditolak, non-fast-forward ditolak, sudah terbaru,
// test.js gagal -> auto-revert, token di URL disensor, tanpa shell.
const test = require('node:test')
const assert = require('node:assert/strict')

const BOT_JID = '628999@s.whatsapp.net'
const OWNER = '6281234567890@s.whatsapp.net'
const OTHER = '6281111111111@s.whatsapp.net'
const HEAD = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const TARGET = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'

// --- Mock execFile (dipasang sebelum require plugin) -----------------------
const calls = []
let scenario = null

function fakeExecFile(cmd, args, opts, cb) {
  if (typeof opts === 'function') { cb = opts; opts = {} }
  calls.push({ cmd, args: [...(args || [])] })
  process.nextTick(() => {
    try {
      const out = scenario(cmd, args || [])
      cb(null, { stdout: out, stderr: '' })
    } catch (e) {
      cb(e)
    }
  })
}
require.cache['child_process'] = { exports: { execFile: fakeExecFile } }
const handler = require('../plugins/owner/update')

global.conn = { user: { jid: BOT_JID } }

function fakeMessage(sender) {
  const replies = []
  return {
    sender,
    replies,
    reply: (text) => { replies.push(String(text)); return Promise.resolve() },
  }
}

function fakeCtx() {
  return { conn: { user: { jid: BOT_JID } }, isROwner: true, isOwner: true, text: '' }
}

/** Skenario git standar: ada update HEAD -> TARGET, worktree bersih, FF ok. */
function baseScenario(overrides = {}) {
  let headCalls = 0
  const o = {
    dirty: '',
    canFF: true,
    log: 'bbbbbbb update penting',
    files: 'lib/a.js\nplugins/owner/x.js',
    testFails: false,
    verifyFails: false,
    headValue: () => HEAD,
    ...overrides,
  }
  return (cmd, args) => {
    if (cmd === process.execPath && args[0] === 'test.js') {
      if (o.testFails) {
        const e = new Error('Command failed: node test.js')
        e.stderr = 'SyntaxError: x'
        throw e
      }
      return ''
    }
    if (cmd !== 'git') throw new Error('perintah tak dikenal: ' + cmd)
    const key = args.join(' ')
    if (key === 'rev-parse --show-toplevel') return '/tmp/fake-root'
    if (key === 'rev-parse --abbrev-ref HEAD') return 'Azl'
    if (key === 'status --porcelain --untracked-files=no') return o.dirty
    if (key === 'fetch --quiet origin Azl') return ''
    if (key === 'rev-parse HEAD') { headCalls++; return o.headValue(headCalls) }
    if (key === 'rev-parse FETCH_HEAD') return TARGET
    if (key.startsWith('merge-base --is-ancestor')) {
      if (!o.canFF) { const e = new Error('bukan ancestor'); e.code = 1; throw e }
      return ''
    }
    if (key.startsWith('log --oneline')) return o.log
    if (key.startsWith('diff --name-only')) return o.files
    if (key === 'merge --ff-only ' + TARGET) return ''
    if (key === 'verify-commit ' + TARGET) {
      if (o.verifyFails) { const e = new Error('tidak valid'); e.code = 1; throw e }
      return ''
    }
    if (key === 'reset --hard ' + HEAD) return ''
    throw new Error('git tak terduga: ' + key)
  }
}

function extractCode(replyText) {
  const m = /\.update ([0-9a-f]{6})/.exec(replyText)
  return m ? m[1] : null
}

test('handler.rowner = true dan command = update (hanya owner nyata)', () => {
  assert.equal(handler.rowner, true)
  assert.equal(handler.command.test('update'), true)
  assert.equal(handler.command.test('UPDATE'), true)
})

test('pratinjau: menampilkan commit + jumlah berkas + kode, tanpa menerapkan', async () => {
  calls.length = 0
  scenario = baseScenario()
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  assert.equal(m.replies.length, 1)
  assert.match(m.replies[0], /Azl/)
  assert.match(m.replies[0], /aaaaaaa → bbbbbbb/)
  assert.match(m.replies[0], /2 berkas berubah/)
  const code = extractCode(m.replies[0])
  assert.ok(code, 'pratinjau harus berisi kode .update <kode>')
  assert.equal(calls.some((c) => c.cmd === 'git' && c.args.includes('merge')), false, 'pratinjau tidak boleh merge')
})

test('pratinjau menandai berkas sensitif', async () => {
  scenario = baseScenario({ files: 'lib/a.js\nplugins/owner/restart.js\nREADME.md' })
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  assert.match(m.replies[0], /Berkas sensitif/)
  assert.match(m.replies[0], /plugins\/owner\/restart\.js/)
})

test('kode benar -> merge + test.js jalan -> sukses; kode tidak bisa dipakai ulang', async () => {
  calls.length = 0
  scenario = baseScenario()
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  const code = extractCode(m.replies[0])
  await handler(m, { ...fakeCtx(), args: [code] })
  assert.equal(m.replies.length, 2)
  assert.match(m.replies[1], /Update diterapkan: aaaaaaa → bbbbbbb \(2 berkas\)/)
  assert.ok(calls.some((c) => c.cmd === 'git' && c.args[0] === 'merge' && c.args.includes('--ff-only')), 'merge harus --ff-only')
  assert.ok(calls.some((c) => c.cmd === process.execPath && c.args[0] === 'test.js'), 'habis update harus jalan node test.js')
  // Kode sama dipakai ulang -> ditolak (pending sudah dihapus).
  await handler(m, { ...fakeCtx(), args: [code] })
  assert.match(m.replies[2], /Tidak ada update yang menunggu/)
})

test('kode salah ditolak; kode dari pengirim lain ditolak', async () => {
  scenario = baseScenario()
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  const code = extractCode(m.replies[0])
  const wrong = code === '000000' ? '000001' : '000000'
  await handler(m, { ...fakeCtx(), args: [wrong] })
  assert.match(m.replies[1], /Kode salah/)
  // Kode benar dari pengirim lain tetap ditolak.
  const m2 = fakeMessage(OTHER)
  await handler(m2, { ...fakeCtx(), args: [code] })
  assert.match(m2.replies[0], /Kode salah/)
  // Kode benar dari pemilik tetap bisa (percobaan salah tidak menghanguskan).
  await handler(m, { ...fakeCtx(), args: [code] })
  assert.match(m.replies[2], /Update diterapkan/)
})

test('kode kedaluwarsa setelah 60 detik', async () => {
  scenario = baseScenario()
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  const code = extractCode(m.replies[0])
  const realNow = Date.now
  try {
    Date.now = () => realNow() + 61 * 1000
    await handler(m, { ...fakeCtx(), args: [code] })
  } finally {
    Date.now = realNow
  }
  assert.match(m.replies[1], /kedaluwarsa/)
})

test('HEAD berubah sejak pratinjau -> ditolak', async () => {
  const NEWHEAD = 'cccccccccccccccccccccccccccccccccccccccc'
  scenario = baseScenario({ headValue: (n) => (n <= 1 ? HEAD : NEWHEAD) })
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  const code = extractCode(m.replies[0])
  await handler(m, { ...fakeCtx(), args: [code] })
  assert.match(m.replies[1], /HEAD berubah/)
})

test('worktree kotor (perubahan ter-track) -> pratinjau ditolak', async () => {
  scenario = baseScenario({ dirty: ' M lib/a.js\n M handler.js' })
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  assert.match(m.replies[0], /perubahan lokal yang belum di-commit/)
  assert.match(m.replies[0], /lib\/a\.js/)
})

test('riwayat remote bukan fast-forward -> ditolak', async () => {
  scenario = baseScenario({ canFF: false })
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  assert.match(m.replies[0], /tidak bisa di-fast-forward/)
})

test('sudah versi terbaru -> tidak minta kode', async () => {
  scenario = baseScenario({ headValue: () => TARGET })
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  assert.match(m.replies[0], /Sudah versi terbaru/)
  assert.equal(extractCode(m.replies[0]), null)
})

test('test.js gagal setelah merge -> auto-revert ke commit sebelumnya', async () => {
  calls.length = 0
  scenario = baseScenario({ testFails: true })
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  const code = extractCode(m.replies[0])
  await handler(m, { ...fakeCtx(), args: [code] })
  assert.match(m.replies[1], /dikembalikan ke aaaaaaa/)
  assert.ok(calls.some((c) => c.cmd === 'git' && c.args[0] === 'reset' && c.args.includes('--hard') && c.args.includes(HEAD)), 'harus reset --hard ke HEAD lama')
})

test('token di URL remote disensor (tidak bocor ke balasan)', async () => {
  scenario = baseScenario({ log: 'bbbbbbb dari https://SECRETTOKEN123@github.com/Azaelve/wabot-aq' })
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  assert.equal(m.replies[0].includes('SECRETTOKEN123'), false)
  assert.match(m.replies[0], /\/\/\*\*\*@github\.com/)
})

test('tanpa shell: semua execFile berupa git / node dengan argumen array', async () => {
  calls.length = 0
  scenario = baseScenario()
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: [] })
  const code = extractCode(m.replies[0])
  await handler(m, { ...fakeCtx(), args: [code] })
  assert.ok(calls.length > 0)
  for (const c of calls) {
    assert.ok(c.cmd === 'git' || c.cmd === process.execPath, 'hanya git/node, bukan shell: ' + c.cmd)
    assert.ok(Array.isArray(c.args), 'argumen harus array (tanpa shell string)')
  }
  assert.equal(calls.some((c) => c.args.join(' ').includes('remote set-url')), false, 'remote TIDAK diganti')
  assert.equal(calls.some((c) => c.args.join(' ').includes('npm install')), false, 'tidak menjalankan npm install')
})

test('UPDATE_REQUIRE_SIGNED=1: commit tak bertanda tangan ditolak', async () => {
  process.env.UPDATE_REQUIRE_SIGNED = '1'
  try {
    scenario = baseScenario({ verifyFails: true })
    const m = fakeMessage(OWNER)
    await handler(m, { ...fakeCtx(), args: [] })
    const code = extractCode(m.replies[0])
    await handler(m, { ...fakeCtx(), args: [code] })
    assert.match(m.replies[1], /tidak bertanda tangan/)
  } finally {
    delete process.env.UPDATE_REQUIRE_SIGNED
  }
})

test('apply tanpa pratinjau -> ditolak dengan pesan jelas', async () => {
  scenario = baseScenario()
  const m = fakeMessage(OWNER)
  await handler(m, { ...fakeCtx(), args: ['abcdef'] })
  assert.match(m.replies[0], /Tidak ada update yang menunggu/)
})
