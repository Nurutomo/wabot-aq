// tests/bugreport-scrubber.test.js — tes adversarial scrubber laporan error.
// Semua data di sini PALSU berformat asli (nomor contoh, JID contoh, token
// contoh, path contoh) — bukan data siapa pun.
const test = require('node:test')
const assert = require('node:assert/strict')
const { scrubText, scrubReport } = require('../lib/bugreport-scrubber')

const PHONE = '6281234567890'
const JID_USER = '6281234567890@s.whatsapp.net'
const JID_LID = '123456789@lid'
const JID_GROUP = '120363012345678@g.us'
const TOKEN_SK = 'sk-abc123XYZ456def789'
const TOKEN_GH = 'ghp_abcdefghij1234567890'
const BEARER = 'Bearer abc.def.ghi123'
const PATH_ROOT = '/root/wabot/handler.js'
const PATH_HOME = '/home/hatch/.ssh/id_ed25519'
const PATH_WIN = 'C:\\Users\\Budi\\file.js'

function assertGone(out, secret, label) {
  assert.ok(!out.includes(secret), label + ': masih ada "' + secret + '" di: ' + out.slice(0, 300))
}

test('scrubber membuang nomor telepon polos 62xxxxxxxxx', () => {
  const out = scrubText('error di ' + PHONE + ' saat kirim')
  assertGone(out, PHONE, 'nomor polos')
  assert.ok(out.includes('[REDACTED]'))
})

test('scrubber membuang nomor telepon varian berformat', () => {
  for (const v of ['+62 812-3456-7890', '62812 3456 7890', '62812-3456-7890', '081234567890', '+6281234567890']) {
    const out = scrubText('hubungi ' + v)
    assert.ok(!out.includes('812'), 'varian ' + v + ' lolos: ' + out)
    assert.ok(!out.includes('0812'), 'varian ' + v + ' lolos: ' + out)
  }
})

test('scrubber membuang JID user, LID, dan JID grup (ID chat)', () => {
  const out = scrubText('from ' + JID_USER + ' lid ' + JID_LID + ' group ' + JID_GROUP)
  assertGone(out, '6281234567890', 'JID user')
  assertGone(out, '123456789', 'JID LID')
  assertGone(out, '120363012345678', 'JID grup')
  assertGone(out, 's.whatsapp.net', 'domain JID')
  assertGone(out, '@lid', 'domain LID')
  assertGone(out, '@g.us', 'domain grup')
})

test('scrubber membuang token/key berbagai format', () => {
  const out = scrubText(
    'key ' + TOKEN_SK + ' gh ' + TOKEN_GH + ' auth ' + BEARER +
    ' api_key=RAHASIA123 token=xyz987 Authorization: Bearer tokenrahasia999'
  )
  assertGone(out, TOKEN_SK, 'sk-...')
  assertGone(out, TOKEN_GH, 'ghp_...')
  assertGone(out, 'abc.def.ghi123', 'bearer token')
  assertGone(out, 'RAHASIA123', 'api_key=')
  assertGone(out, 'xyz987', 'token=')
  assertGone(out, 'tokenrahasia999', 'Authorization Bearer')
  assert.ok(out.includes('api_key=[REDACTED]'), 'nama key dipertahankan: ' + out)
  assert.ok(out.includes('Authorization: Bearer [REDACTED]'), 'bearer disamarkan: ' + out)
})

test('scrubber membuang nilai APIKeys tiruan', () => {
  const prev = global.APIKeys
  global.APIKeys = { xteam: 'KUNCI-RAHASIA-123', zeks: 'kunci-lain-456' }
  try {
    const out = scrubText('pakai KUNCI-RAHASIA-123 dan kunci-lain-456 di sini')
    assertGone(out, 'KUNCI-RAHASIA-123', 'APIKeys xteam')
    assertGone(out, 'kunci-lain-456', 'APIKeys zeks')
  } finally {
    if (prev === undefined) delete global.APIKeys
    else global.APIKeys = prev
  }
})

test('scrubber menyamarkan path absolut home menjadi <HOME>', () => {
  const out = scrubText('at ' + PATH_ROOT + ' dan ' + PATH_HOME + ' dan ' + PATH_WIN)
  assertGone(out, '/root/', 'path /root')
  assertGone(out, '/home/hatch', 'path /home')
  assertGone(out, 'Budi', 'nama user Windows')
  assert.ok(out.includes('<HOME>/wabot/handler.js'), 'path root disamarkan: ' + out)
  assert.ok(out.includes('<HOME>/.ssh/id_ed25519'), 'path home disamarkan: ' + out)
  assert.ok(out.includes('<HOME>\\file.js'), 'path Windows disamarkan: ' + out)
})

test('scrubber membersihkan stack trace realistis seutuhnya', () => {
  const stack = [
    'Error: gagal kirim ke ' + JID_USER,
    '    at Object.handler (' + PATH_ROOT + ':10:5)',
    '    at kirim (' + PATH_HOME + ')',
    '    at auth Authorization: Bearer ' + TOKEN_SK,
    '    nomor ' + PHONE + ' grup ' + JID_GROUP,
  ].join('\n')
  const out = scrubText(stack)
  for (const s of [PHONE, JID_USER, JID_GROUP, TOKEN_SK, PATH_ROOT, PATH_HOME, 's.whatsapp.net']) {
    assertGone(out, s, 'stack')
  }
  // Struktur stack (nama file relatif, baris) tetap terbaca.
  assert.ok(out.includes('handler.js'), 'nama file relatif tetap ada: ' + out)
})

test('scrubber tidak pernah throw dan idempotent', () => {
  for (const weird of [null, undefined, 123, {}, [], '', '   ']) {
    assert.equal(typeof scrubText(weird), 'string', 'bukan string: ' + String(weird))
  }
  const sample = 'telp ' + PHONE + ' jid ' + JID_USER + ' key ' + TOKEN_SK + ' path ' + PATH_ROOT + ' api_key=abc123'
  const once = scrubText(sample)
  assert.equal(scrubText(once), once, 'tidak idempotent: ' + once)
  const long = 'x'.repeat(100000) + PHONE
  assert.ok(!scrubText(long).includes(PHONE))
})

test('scrubReport menyamarkan semua string di objek, tanpa throw', () => {
  const report = {
    schema: 'bugreport/v1',
    plugin: 'sticker',
    error: { message: 'gagal untuk ' + PHONE, stack: 'at ' + PATH_ROOT + '\nkey ' + TOKEN_SK },
    nested: [{ jid: JID_GROUP }],
  }
  const out = scrubReport(report)
  assert.equal(out.schema, 'bugreport/v1')
  assertGone(JSON.stringify(out), PHONE, 'scrubReport nomor')
  assertGone(JSON.stringify(out), TOKEN_SK, 'scrubReport token')
  assertGone(JSON.stringify(out), PATH_ROOT, 'scrubReport path')
  assertGone(JSON.stringify(out), '120363012345678', 'scrubReport JID grup')
  assert.equal(typeof scrubReport(null), 'object')
  assert.equal(typeof scrubReport('teks ' + PHONE), 'string')
  assert.ok(!scrubReport('teks ' + PHONE).includes(PHONE))
  const circ = { a: 'x' }
  circ.self = circ
  assert.doesNotThrow(() => scrubReport(circ))
})
