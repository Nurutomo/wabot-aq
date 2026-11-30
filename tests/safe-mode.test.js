const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { readSafeMode, enterSafeMode, exitSafeMode, isDangerousPlugin, shouldBlockInSafeMode, safeModeMessage } = require('../lib/safe-mode')

function tmpRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'safemode-'))
}

test('mode aman mati kalau tidak ada penanda', () => {
  const root = tmpRoot()
  assert.deepEqual(readSafeMode({ rootDir: root }), { active: false, reason: '', at: null })
  fs.rmSync(root, { recursive: true, force: true })
})

test('enter/exit menulis dan menghapus penanda berisi alasan + waktu', () => {
  const root = tmpRoot()
  const now = () => 1796000000000
  assert.equal(enterSafeMode({ rootDir: root, reason: 'hash plugin beda', now }), true)
  const state = readSafeMode({ rootDir: root })
  assert.equal(state.active, true)
  assert.equal(state.reason, 'hash plugin beda')
  assert.equal(state.at, new Date(1796000000000).toISOString())
  const raw = fs.readFileSync(path.join(root, 'tmp', 'safe-mode.json'), 'utf8')
  assert.match(raw, /hash plugin beda/)
  assert.equal(exitSafeMode({ rootDir: root }), true)
  assert.equal(readSafeMode({ rootDir: root }).active, false)
  assert.equal(fs.existsSync(path.join(root, 'tmp', 'safe-mode.json')), false)
  fs.rmSync(root, { recursive: true, force: true })
})

test('penanda rusak -> dianggap tidak aktif (tidak throw)', () => {
  const root = tmpRoot()
  fs.mkdirSync(path.join(root, 'tmp'), { recursive: true })
  fs.writeFileSync(path.join(root, 'tmp', 'safe-mode.json'), '{bukan json')
  assert.equal(readSafeMode({ rootDir: root }).active, false)
  fs.rmSync(root, { recursive: true, force: true })
})

test('shouldBlockInSafeMode: blokir plugin owner/exec, biarkan plugin biasa', () => {
  const on = { active: true, reason: 'x', at: null }
  const off = { active: false, reason: '', at: null }
  assert.equal(shouldBlockInSafeMode('owner/restart.js', { owner: true }, on), true)
  assert.equal(shouldBlockInSafeMode('owner/update2.js', { rowner: true }, on), true)
  assert.equal(shouldBlockInSafeMode('owner/restart.js', { owner: true }, off), false)
  assert.equal(shouldBlockInSafeMode('rpg/adventure.js', {}, on), false)
  assert.equal(shouldBlockInSafeMode('downloader/tiktok.js', { limit: true }, on), false)
  // Jalur keluar owner: plugin .safemode sendiri tidak diblokir.
  assert.equal(shouldBlockInSafeMode('owner/safemode.js', { owner: true }, on), false)
})

test('isDangerousPlugin hanya owner/rowner', () => {
  assert.equal(isDangerousPlugin({ owner: true }), true)
  assert.equal(isDangerousPlugin({ rowner: true }), true)
  assert.equal(isDangerousPlugin({ admin: true }), false)
  assert.equal(isDangerousPlugin(null), false)
})

test('safeModeMessage menyebut alasan', () => {
  assert.match(safeModeMessage('hash plugin beda'), /hash plugin beda/)
  assert.match(safeModeMessage('hash plugin beda'), /\.safemode/)
})
