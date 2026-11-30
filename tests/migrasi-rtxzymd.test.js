// tests/migrasi-rtxzymd.test.js — migrasi RTXZY-MD (batch 23 file).
// 23 file ESM dari plugins-foreign/RTXZY-MD/plugins/ -> plugins/<kategori>/ (CJS).
// 21 file pindah utuh; 2 DIGABUNG ke plugin lokal yang fungsinya sama persis
// (aturan gabung user 2026-11-30): tools-cekidch.js -> tools/stalkch.js,
// tools-cekresolusi.js -> tools/cekpixel.js (lihat header kedua file itu).
// Per file: require OK, handler berupa fungsi, command + tags/help sama seperti
// sumber (untuk file gabung: semua perintah dari kedua versi dipertahankan).
// + tes perilaku mock untuk file yang bisa diuji tanpa jaringan / WA live.
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// [relatif thd plugins/, tags sumber, punya command, punya before, punya help]
const FILES = [
  ['internet/_catatan.js', ['internet'], true, false, true],
  ['internet/_catatan-view.js', ['internet'], true, false, true],
  ['internet/_catatan-del.js', ['internet'], true, false, true],
  ['database/cmd-link.js', ['database'], true, false, true],
  ['tools/internet-translate.js', ['tools'], true, false, true],
  ['main/main-checkexp.js', ['main'], true, false, true],
  ['main/main-sewabot.js', ['main'], true, false, true],
  ['xp/owner-addxp.js', ['xp'], true, false, true],
  ['rpg/rpg-coinflip.js', ['rpg'], true, false, true],
  ['rpg/rpg-dailymisi.js', ['rpg'], true, false, true],
  ['sticker/sticker-smeme.js', ['sticker'], true, false, true],
  ['tools/tools-base64.js', ['tools'], true, false, true],
  ['tools/tools-editmsg.js', ['tools'], true, false, true],
  ['tools/tools-enc.js', ['tools'], true, false, true],
  ['tools/tools-mycontact.js', ['tools'], true, false, true],
  ['tools/tools-npm.js', ['tools'], true, false, true],
  ['tools/tools-react.js', ['tools'], true, false, true],
  ['tools/tools-resize.js', ['tools'], true, false, true],
  ['tools/tools-say.js', ['tools'], true, false, true],
  ['tools/tools-toptv.js', ['tools'], true, false, true],
  ['tools/tools-wastalk.js', ['tools'], true, false, true],
  // File gabung (lokal + foreign): tags/help/command diperiksa sama seperti di atas.
  ['tools/stalkch.js', ['tools'], true, false, true],
  ['tools/cekpixel.js', ['tools'], true, false, true],
]

for (const [rel, tags, hasCommand, hasBefore, hasHelp] of FILES) {
  test(`rtxzymd ${rel}: require + metadata`, () => {
    const handler = require(path.join(__dirname, '..', 'plugins', ...rel.split('/')))
    assert.equal(typeof handler, 'function', `${rel} bukan fungsi`)
    if (hasCommand) {
      assert.ok(handler.command !== undefined && handler.command !== null, `${rel} tanpa command`)
      const c = handler.command
      assert.ok(
        typeof c === 'string' || c instanceof RegExp || Array.isArray(c),
        `${rel} command bertipe aneh: ${typeof c}`
      )
    }
    if (hasBefore) assert.equal(typeof handler.before, 'function', `${rel} tanpa before`)
    assert.deepEqual(handler.tags || [], tags, `${rel} tags berubah`)
    if (hasHelp) {
      assert.ok(handler.help !== undefined && handler.help !== null, `${rel} tanpa help`)
    } else {
      assert.ok(handler.help === undefined || handler.help === '' || (Array.isArray(handler.help) && handler.help.length === 0), `${rel} help muncul padahal sumber kosong`)
    }
  })

  test(`rtxzymd ${rel}: hasil konversi CJS`, () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'plugins', ...rel.split('/')), 'utf8')
    assert.doesNotMatch(src, /^import /m, `${rel} masih ada import ESM`)
    assert.doesNotMatch(src, /export default handler/, `${rel} masih ada export default`)
    assert.doesNotMatch(src, /import\.meta/, `${rel} masih ada import.meta`)
    assert.match(src, /module\.exports = handler/, `${rel} tanpa module.exports`)
  })
}

test('rtxzymd: 23 file sudah pindah, tidak ada sisa .js aktif di plugins-foreign/RTXZY-MD/', () => {
  const foreign = path.join(__dirname, '..', 'plugins-foreign', 'RTXZY-MD', 'plugins')
  const sisa = fs.existsSync(foreign)
    ? fs.readdirSync(foreign).filter((f) => f.endsWith('.js') && !f.includes('.bak.'))
    : []
  assert.deepEqual(sisa, [])
  let hitung = 0
  for (const [rel] of FILES) {
    assert.equal(fs.existsSync(path.join(__dirname, '..', 'plugins', ...rel.split('/'))), true, `${rel} tidak ada di plugins/`)
    hitung++
  }
  assert.equal(hitung, 23)
})

test('rtxzymd gabung stalkch: perintah lokal + foreign dipertahankan', () => {
  const handler = require('../plugins/tools/stalkch')
  for (const cmd of ['stalkch', 'stlk', 'cekidch', 'ckdc']) {
    assert.ok(handler.command.test(cmd), `stalkch tidak cocok dengan ${cmd}`)
  }
  assert.ok(!handler.command.test('stalkchx'), 'stalkch cocok dengan perintah lain')
  assert.equal(handler.limit, true, 'stalkch gabung kehilangan limit dari cekidch')
})

test('rtxzymd gabung cekpixel: perintah lokal + foreign dipertahankan', () => {
  const handler = require('../plugins/tools/cekpixel')
  const cmds = Array.isArray(handler.command) ? handler.command : [handler.command]
  for (const cmd of ['cekpixel', 'pixel', 'ckpx', 'cekreso', 'cekresolution', 'ckrs', 'ceo']) {
    assert.ok(cmds.includes(cmd), `cekpixel kehilangan perintah ${cmd}`)
  }
})

// --- Perilaku mock (tanpa jaringan / WA live) ------------------------------
function mockDb(users = {}, sticker = {}) {
  const prev = global.db
  global.db = { data: { users, sticker } }
  return () => { global.db = prev }
}

test('buatcatatan: buat lalu tolak judul duplikat', async () => {
  const handler = require('../plugins/internet/_catatan')
  const restore = mockDb({ '6281@s.whatsapp.net': { catatan: [] } })
  try {
    const replies = []
    const m = { sender: '6281@s.whatsapp.net', reply: (t) => { replies.push(t) } }
    await handler(m, { text: 'Belanja|Beli telur', usedPrefix: '.', command: 'buatcatatan' })
    assert.match(replies[0], /Catatan berhasil dibuat/)
    assert.equal(global.db.data.users['6281@s.whatsapp.net'].catatan.length, 1)
    await handler(m, { text: 'Belanja|Beli susu', usedPrefix: '.', command: 'buatcatatan' })
    assert.match(replies[1], /Judul tidak tersedia/)
    assert.equal(global.db.data.users['6281@s.whatsapp.net'].catatan.length, 1)
  } finally { restore() }
})

test('lihatcatatan: daftar lalu isi nomor 1', async () => {
  const handler = require('../plugins/internet/_catatan-view')
  const restore = mockDb({ '6281@s.whatsapp.net': { catatan: [{ title: 'Belanja', isi: 'Beli telur' }] } })
  try {
    const replies = []
    const m = { sender: '6281@s.whatsapp.net', reply: (t) => { replies.push(t) } }
    await handler(m, { text: '', usedPrefix: '.', command: 'lihatcatatan' })
    assert.match(replies[0], /Belanja/)
    await handler(m, { text: '1', usedPrefix: '.', command: 'lihatcatatan' })
    assert.equal(replies[1], 'Beli telur')
  } finally { restore() }
})

test('hapuscatatan: hapus nomor 1', async () => {
  const handler = require('../plugins/internet/_catatan-del')
  const restore = mockDb({ '6281@s.whatsapp.net': { catatan: [{ title: 'A', isi: 'a' }, { title: 'B', isi: 'b' }] } })
  try {
    const replies = []
    const m = { sender: '6281@s.whatsapp.net', reply: (t) => { replies.push(t) } }
    await handler(m, { text: '1', usedPrefix: '.', command: 'hapuscatatan' })
    assert.match(replies[0], /Berhasil menghapus catatan/)
    assert.deepEqual(global.db.data.users['6281@s.whatsapp.net'].catatan, [{ title: 'B', isi: 'b' }])
  } finally { restore() }
})

test('say: teruskan teks lewat conn.reply', async () => {
  const handler = require('../plugins/tools/tools-say')
  const got = []
  const conn = { reply: (chat, text) => { got.push([chat, text]) } }
  const m = { chat: '123@g.us' }
  await handler(m, { conn, text: 'halo dunia', usedPrefix: '.', command: 'say' })
  assert.deepEqual(got, [['123@g.us', 'halo dunia']])
})

test('base64: encrypt lalu decrypt pulih', async () => {
  const handler = require('../plugins/tools/tools-base64')
  const replies = []
  const m = { quoted: null, reply: (t) => { replies.push(t) } }
  await handler(m, { command: 'encrypt', text: 'hello' })
  assert.equal(replies[0], 'aGVsbG8=')
  await handler(m, { command: 'decrypt', text: 'aGVsbG8=' })
  assert.equal(replies[1], 'hello')
})

test('enc: obfuscate kode tanpa jaringan', async () => {
  const handler = require('../plugins/tools/tools-enc')
  const got = []
  const conn = { reply: (chat, text) => { got.push(text) } }
  const m = { chat: '123@g.us' }
  await handler(m, { conn, text: 'const a = 1' })
  assert.equal(got.length, 1)
  assert.equal(typeof got[0], 'string')
  assert.ok(got[0].length > 0 && got[0] !== 'const a = 1', 'hasil obfuscate kosong/sama dengan input')
})

test('sewabot: arahkan ke nomor owner', async () => {
  const handler = require('../plugins/main/main-sewabot')
  const prevOwner = global.owner
  global.owner = ['6281234567890']
  try {
    const replies = []
    const m = { reply: (t) => { replies.push(t) } }
    await handler(m, { conn: {}, command: 'sewabot' })
    assert.match(replies[0], /Sewa Bot/)
    assert.match(replies[0], /wa\.me\/6281234567890/)
  } finally { global.owner = prevOwner }
})

test('mycontact: kirim vCard diri sendiri', async () => {
  const handler = require('../plugins/tools/tools-mycontact')
  const got = []
  const conn = { sendMessage: async (chat, msg) => { got.push([chat, msg]) } }
  const m = { sender: '6281234567890@s.whatsapp.net', pushName: 'Budi', chat: '123@g.us' }
  await handler(m, { conn, text: '' })
  assert.equal(got.length, 1)
  const vcard = got[0][1].contacts.contacts[0].vcard
  assert.match(vcard, /6281234567890/)
  assert.match(vcard, /Budi/)
})

test('react: kirim reaksi ke pesan yang di-reply', async () => {
  const handler = require('../plugins/tools/tools-react')
  const got = []
  const conn = { sendMessage: async (chat, msg, opts) => { got.push([chat, msg, opts]) } }
  const m = {
    chat: '123@g.us',
    quoted: { sender: '628333@s.whatsapp.net' },
    msg: { contextInfo: { stanzaId: 'ABC123' } },
  }
  await handler(m, { conn, text: '🗿', usedPrefix: '.' })
  assert.equal(got.length, 1)
  assert.equal(got[0][1].react.text, '🗿')
  assert.equal(got[0][1].react.key.id, 'ABC123')
  assert.equal(got[0][1].react.key.remoteJid, '123@g.us')
})

test('editmsg: edit pesan bot sendiri via sock', async () => {
  const handler = require('../plugins/tools/tools-editmsg')
  const got = []
  const conn = {
    user: { jid: '6281234567890@s.whatsapp.net' },
    sock: { sendMessage: async (chat, msg) => { got.push([chat, msg]) } },
  }
  const m = {
    chat: '123@g.us',
    quoted: {},
    msg: { contextInfo: { stanzaId: 'MID1', participant: '6281234567890@s.whatsapp.net' } },
  }
  await handler(m, { conn, text: 'teks baru', usedPrefix: '.', command: 'edit' })
  assert.equal(got.length, 1)
  assert.equal(got[0][1].text, 'teks baru')
  assert.deepEqual(got[0][1].edit, { remoteJid: '123@g.us', id: 'MID1', fromMe: true })
})

test('addxp: tambah exp ke user yang ditandai', async () => {
  const handler = require('../plugins/xp/owner-addxp')
  const restore = mockDb({ '628222@s.whatsapp.net': { exp: 5 } })
  try {
    const replies = []
    const conn = {
      chatRead: () => {},
      sendMessage: async () => {},
      reply: (chat, text, _m, opts) => { replies.push([text, opts]) },
    }
    const m = { chat: '123@g.us', key: {}, mentionedJid: ['628222@s.whatsapp.net'] }
    await handler(m, { conn, text: '@628222 10' })
    assert.equal(global.db.data.users['628222@s.whatsapp.net'].exp, 15)
    assert.match(replies[0][0], /Berhasil menambahkan 10exp/)
    assert.deepEqual(replies[0][1].mentions, ['628222@s.whatsapp.net'])
  } finally { restore() }
})

test('linkcmd: hubungkan stiker ke perintah yang sudah ada', async () => {
  const handler = require('../plugins/database/cmd-link')
  const restore = mockDb({}, {
    deadbeef: { text: '.afk', mentionedJid: [], creator: '628111@s.whatsapp.net', locked: false },
  })
  try {
    const replies = []
    const m = {
      quoted: { msg: { fileSha256: Buffer.from('aabbccdd', 'hex') } },
      reply: (t) => { replies.push(t) },
    }
    await handler(m, { conn: {}, text: '.afk', usedPrefix: '.', command: 'linkcmd' })
    assert.match(replies[0], /sekarang terhubung ke perintah \*\.afk\*/)
    const hash = Buffer.from('aabbccdd', 'hex').toString('hex')
    assert.equal(global.db.data.sticker[hash].text, '.afk')
  } finally { restore() }
})

test('toptv: relay video sebagai ptvMessage', async () => {
  const handler = require('../plugins/tools/tools-toptv')
  const got = []
  const conn = { sock: { relayMessage: async (chat, data) => { got.push([chat, data]) } } }
  const m = { chat: '123@g.us', message: { videoMessage: { caption: 'v' } } }
  await handler(m, { conn, command: 'toptv', usedPrefix: '.' })
  assert.equal(got.length, 1)
  assert.deepEqual(got[0][1], { ptvMessage: { caption: 'v' } })
})

test('wastalk: info akun dari mock sock', async () => {
  const handler = require('../plugins/tools/tools-wastalk')
  const got = []
  const raw = {
    onWhatsApp: async () => [{ exists: true }],
    profilePictureUrl: async () => 'https://example.com/pic.jpg',
    fetchStatus: async () => ({ status: 'halo', setAt: new Date('2026-01-01T00:00:00Z') }),
    getBusinessProfile: async () => null,
    sendMessage: async (chat, msg, opts) => { got.push([chat, msg, opts]) },
  }
  const conn = { sock: raw, getName: async () => 'Test Name' }
  const m = { chat: '123@g.us', quoted: null, mentionedJid: [] }
  await handler(m, { conn, text: '6281234567890', usedPrefix: '.', command: 'wastalk' })
  assert.equal(got.length, 1)
  assert.match(got[0][1].caption, /WHATSAPP/)
  assert.match(got[0][1].caption, /INDONESIA/)
  assert.match(got[0][1].caption, /Test Name/)
  assert.deepEqual(got[0][1].mentions, ['6281234567890@s.whatsapp.net'])
})

test('dailymisi: hadiah masuk + cooldown 24 jam diset', async () => {
  const handler = require('../plugins/rpg/rpg-dailymisi')
  const restore = mockDb({ '6281@s.whatsapp.net': { money: 1000, exp: 100, limit: 10 } })
  try {
    const replies = []
    const m = { sender: '6281@s.whatsapp.net', reply: (t) => { replies.push(t) } }
    const before = Date.now()
    await handler(m, { conn: {} })
    const user = global.db.data.users['6281@s.whatsapp.net']
    assert.ok(user.money > 1000 && user.money <= 9000, 'money di luar rentang 3000-8000')
    assert.ok(user.exp > 100 && user.exp <= 1600, 'exp di luar rentang 500-1500')
    assert.ok(user.limit > 10 && user.limit <= 17, 'limit di luar rentang 3-7')
    assert.ok(user.kerjalima >= before + 86400000 - 5000, 'cooldown 24 jam tidak diset')
    assert.match(replies[1], /Mengerjakan Misi Hari Ini/)
  } finally { restore() }
})
