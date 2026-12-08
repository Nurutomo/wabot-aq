const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { logOwnerCommand, maskJid } = require('../lib/audit-log')

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'audit-'))
}

function readLines(dir) {
  const file = path.join(dir, 'audit.jsonl')
  if (!fs.existsSync(file)) return []
  return fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))
}

test('maskJid menyamarkan nomor, mempertahankan akhiran', () => {
  assert.equal(maskJid('6281234567890@s.whatsapp.net'), '6281…xxxx@s.whatsapp.net')
  assert.equal(maskJid('6281234567890'), '6281…xxxx')
  assert.equal(maskJid('1234567890-1234567890@g.us'), '1234…xxxx@g.us')
  assert.equal(maskJid(''), '')
  assert.equal(maskJid(null), '')
})

test('logOwnerCommand menulis nama perintah + hasil, tanpa isi pesan', () => {
  const dir = tmpDir()
  const id = logOwnerCommand({
    time: 1796000000000,
    command: 'restart',
    senderJid: '6281234567890@s.whatsapp.net',
    chatId: '6281234567890@s.whatsapp.net',
    result: 'ok',
    dir,
  })
  assert.ok(id)
  const rows = readLines(dir)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].command, 'restart')
  assert.equal(rows[0].sender, '6281…xxxx@s.whatsapp.net')
  assert.equal(rows[0].chat, '6281…xxxx@s.whatsapp.net')
  assert.equal(rows[0].result, 'ok')
  // Tidak ada field teks/isi pesan sama sekali.
  assert.equal('text' in rows[0], false)
  assert.equal('message' in rows[0], false)
  assert.equal(JSON.stringify(rows[0]).includes('6281234567890'), false)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('logOwnerCommand mencatat gagal + alasan singkat', () => {
  const dir = tmpDir()
  logOwnerCommand({ command: 'delplugins', senderJid: '6281234567890@s.whatsapp.net', chatId: '123@g.us', result: 'gagal', reason: 'plugin tidak ditemukan', dir })
  const rows = readLines(dir)
  assert.equal(rows[0].result, 'gagal')
  assert.equal(rows[0].reason, 'plugin tidak ditemukan')
  fs.rmSync(dir, { recursive: true, force: true })
})

test('rotasi di 5 MB: file lama dipindah ke audit.1.jsonl', () => {
  const dir = tmpDir()
  const file = path.join(dir, 'audit.jsonl')
  // Tulis file > 5 MB dulu, lalu log satu entri -> harus terotasi.
  fs.writeFileSync(file, 'x'.repeat(5 * 1024 * 1024 + 10))
  logOwnerCommand({ command: 'safemode', senderJid: '6281234567890@s.whatsapp.net', chatId: '1@g.us', result: 'ok', dir })
  assert.equal(fs.existsSync(path.join(dir, 'audit.1.jsonl')), true)
  assert.ok(fs.statSync(path.join(dir, 'audit.1.jsonl')).size > 5 * 1024 * 1024)
  assert.equal(readLines(dir).length, 1)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('logOwnerCommand tidak pernah throw walau dir tidak bisa ditulis', () => {
  // Dir di bawah sebuah FILE (bukan folder) -> mkdir gagal ENOTDIR, cepat
  // dan deterministik di semua mesin (tanpa mengandalkan /proc).
  const dir = tmpDir()
  const blocker = path.join(dir, 'file-bukan-folder')
  fs.writeFileSync(blocker, 'x')
  assert.equal(logOwnerCommand({ command: 'x', dir: path.join(blocker, 'audit') }), null)
  fs.rmSync(dir, { recursive: true, force: true })
})
