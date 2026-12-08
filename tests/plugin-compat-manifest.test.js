/**
 * Tes allowlist manifest plugin asing (lib/plugin-compat-manifest.js).
 * Semua tes memakai folder sementara + require asli — tidak ada koneksi
 * WhatsApp dan tidak menyentuh folder plugin bot yang sebenarnya.
 *
 * Yang diuji: loadForeignPlugins hanya memuat kunci yang ada di manifest;
 * kunci di luar manifest dilewati SEBELUM di-require (tidak dieksekusi),
 * dan manifest itu sendiri tidak mengandung nomor telepon.
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const {
  FOREIGN_PLUGIN_ALLOWLIST,
  isManifestAllowed,
  loadForeignPlugins,
} = require('../lib/plugin-compat')

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-compat-manifest-'))
}

function write(dir, relative, content) {
  const target = path.join(dir, relative)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, content)
  return target
}

const DUMMY_BOLEH = 'module.exports = Object.assign(async () => {}, { command: "boleh" })\n'
const DUMMY_TIDAK = 'module.exports = Object.assign(async () => {}, { command: "tidak" })\n'

test('manifest bawaan tidak kosong dan berisi plugin yang sedang jalan', () => {
  assert.ok(Array.isArray(FOREIGN_PLUGIN_ALLOWLIST), 'manifest harus array')
  assert.ok(FOREIGN_PLUGIN_ALLOWLIST.length > 1000, 'manifest harus berisi ribuan entri live, dapat ' + FOREIGN_PLUGIN_ALLOWLIST.length)
  // Penjawab game yang diizinkan hook-nya (GAME_HOOK_ALLOWLIST) harus ada.
  assert.ok(FOREIGN_PLUGIN_ALLOWLIST.includes('rtxzy/game-bomb_ans.js'), 'rtxzy/game-bomb_ans.js harus ada di manifest')
  assert.equal(isManifestAllowed('rtxzy/game-bomb_ans.js'), true)
  assert.equal(isManifestAllowed('tidak-ada-di-manifest.js'), false)
  assert.equal(isManifestAllowed(null), false)
  assert.equal(isManifestAllowed(undefined), false)
})

test('plugin di luar manifest TIDAK dimuat dan masuk skipped', () => {
  const dir = tempDir()
  write(dir, 'repo/boleh.js', DUMMY_BOLEH)
  write(dir, 'repo/tidak.js', DUMMY_TIDAK)
  const dilewati = []
  const { loaded, skipped } = loadForeignPlugins(dir, {}, {
    onSkip: info => dilewati.push(info),
    manifest: ['repo/boleh.js'],
  })
  assert.deepEqual(Object.keys(loaded), ['repo/boleh.js'])
  assert.equal(typeof loaded['repo/boleh.js'], 'function')
  assert.equal(skipped.length, 1)
  assert.equal(skipped[0].key, 'repo/tidak.js')
  assert.match(skipped[0].reason, /manifest/)
  assert.deepEqual(dilewati, skipped)
})

test('plugin di luar manifest TIDAK PERNAH di-require', () => {
  const dir = tempDir()
  write(dir, 'repo/boleh.js', DUMMY_BOLEH)
  // Berkas ini melempar bila di-require: gerbang manifest harus
  // menghentikannya SEBELUM require, jadi onError tidak boleh terpanggil.
  write(dir, 'repo/jangan.js', 'throw new Error("jangan di-require")\n')
  const gagal = []
  const { loaded, skipped } = loadForeignPlugins(dir, {}, {
    onError: (e, key) => gagal.push(key),
    logger: { warn: () => {} },
    manifest: ['repo/boleh.js'],
  })
  assert.deepEqual(Object.keys(loaded), ['repo/boleh.js'])
  assert.deepEqual(gagal, [])
  assert.deepEqual(skipped.map(s => s.key), ['repo/jangan.js'])
  assert.match(skipped[0].reason, /tidak ada di manifest allowlist/)
})

test('manifest bawaan dipakai bila opsi manifest tidak diberikan', () => {
  const dir = tempDir()
  write(dir, 'repo/dummy.js', DUMMY_BOLEH)
  const { loaded, skipped } = loadForeignPlugins(dir, {}, { logger: { warn: () => {} } })
  assert.deepEqual(Object.keys(loaded), [])
  assert.equal(skipped.length, 1)
  assert.equal(skipped[0].key, 'repo/dummy.js')
  assert.match(skipped[0].reason, /tidak ada di manifest allowlist/)
})

test('folder infrastruktur tetap diabaikan sebelum gerbang manifest', () => {
  const dir = tempDir()
  write(dir, 'package.json', JSON.stringify({ type: 'module' }) + '\n')
  write(dir, 'lib/shim.js', 'export default async () => "https://x"\n')
  // Folder type:module -> fixture plugin ditulis sebagai ESM.
  write(dir, 'repo/boleh.js', 'let h = async () => {}\nh.command = "boleh"\nexport default h\n')
  const { loaded, skipped } = loadForeignPlugins(dir, {}, {
    logger: { warn: () => {} },
    manifest: ['repo/boleh.js'],
  })
  assert.deepEqual(Object.keys(loaded), ['repo/boleh.js'])
  assert.equal(typeof loaded['repo/boleh.js'], 'function')
  // lib/ bukan plugin: tidak dimuat DAN tidak masuk skipped.
  assert.deepEqual(skipped, [])
})

test('manifest tidak berisi nomor telepon', () => {
  const pola = /62[0-9]{9,12}/
  for (const key of FOREIGN_PLUGIN_ALLOWLIST) {
    assert.doesNotMatch(key, pola, 'kunci manifest mengandung pola nomor telepon: ' + key)
  }
  const isiFile = fs.readFileSync(path.join(__dirname, '..', 'lib', 'plugin-compat-manifest.js'), 'utf8')
  assert.doesNotMatch(isiFile, pola, 'berkas manifest mengandung pola nomor telepon')
  const isiCompat = fs.readFileSync(path.join(__dirname, '..', 'lib', 'plugin-compat.js'), 'utf8')
  assert.doesNotMatch(isiCompat, pola, 'lib/plugin-compat.js mengandung pola nomor telepon')
})
