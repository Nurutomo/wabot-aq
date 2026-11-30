/**
 * Tes adapter plugin asing (lib/plugin-compat.js).
 * Semua tes memakai folder sementara + require palsu/asli — tidak ada
 * koneksi WhatsApp dan tidak menyentuh folder plugin bot yang sebenarnya.
 *
 * Catatan manifest (item 2, 2026-11-30): loadForeignPlugins kini memakai
 * allowlist manifest bawaan (lib/plugin-compat-manifest.js) — kunci dummy
 * di folder sementara TIDAK ada di manifest itu, jadi tiap tes di bawah
 * mengoper `manifest` eksplisit berisi kunci-kunci fixture-nya. Tes untuk
 * gerbang manifest itu sendiri ada di tests/plugin-compat-manifest.test.js.
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const {
  SHIMS,
  commandKeys,
  hasGlobalHook,
  findConflicts,
  normalizeRichbotModule,
  loadForeignPlugins,
} = require('../lib/plugin-compat')
const { normalizePlugin } = require('../lib/plugin-loader')

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-compat-'))
}

function write(dir, relative, content) {
  const target = path.join(dir, relative)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, content)
  return target
}

test('SHIMS mendokumentasikan setiap specifier asing', () => {
  for (const key of ['zapo-js', '../lib/simple.js', '../lib/uploadImage.js', '../lib/uploadFile.js', '../lib/canvasApi.js']) {
    assert.ok(SHIMS[key], 'shim ' + key + ' harus ada di registry')
    assert.ok(SHIMS[key].target, 'shim ' + key + ' harus punya target')
    assert.ok(SHIMS[key].status, 'shim ' + key + ' harus punya status')
  }
})

test('commandKeys menyamakan string, array, dan regex', () => {
  assert.deepEqual(commandKeys({ command: 'apakah' }), ['s:apakah'])
  assert.deepEqual(commandKeys({ command: ['Alay', 'CASE'] }), ['s:alay', 's:case'])
  assert.deepEqual(commandKeys({ command: /^apakah$/i }), ['re:^apakah$/i', 's:apakah'])
  assert.deepEqual(commandKeys({ command: /^pick/i }), ['re:^pick/i'])
  assert.deepEqual(commandKeys({}), [])
  assert.deepEqual(commandKeys(null), [])
  assert.deepEqual(commandKeys({ command: undefined }), [])
})

test('findConflicts menangkap bentrok string-vs-regex', () => {
  const lama = {
    'random/apakah.js': Object.assign(() => {}, { command: /^apakah$/i }),
    'game/suit.js': Object.assign(() => {}, { command: ['suit'] }),
  }
  const bentrok = Object.assign(() => {}, { command: 'apakah' })
  const aman = Object.assign(() => {}, { command: /^kapankah$/i })
  assert.equal(findConflicts(bentrok, lama).length, 1)
  assert.equal(findConflicts(bentrok, lama)[0].plugin, 'random/apakah.js')
  assert.deepEqual(findConflicts(aman, lama), [])
})

test('hasGlobalHook mengenali all/before', () => {
  assert.equal(hasGlobalHook({ all: () => {} }), true)
  assert.equal(hasGlobalHook({ before: () => {} }), true)
  assert.equal(hasGlobalHook({ command: 'x' }), false)
  assert.equal(hasGlobalHook(null), false)
})

test('normalizePlugin membuka default ESM dan membiarkan CJS', () => {
  const esm = { __esModule: true, default: Object.assign(() => {}, { command: 'x' }) }
  assert.equal(normalizePlugin(esm), esm.default)
  const cjs = Object.assign(() => {}, { command: 'x' })
  assert.equal(normalizePlugin(cjs), cjs)
  assert.equal(normalizePlugin(null), null)
})

test('normalizeRichbotModule mengadaptasi config+handler ke kontrak WABot', async () => {
  let received
  const plugin = normalizeRichbotModule({
    config: { name: 'contoh', alias: ['cth'], category: 'fun', usage: '.contoh', isOwner: true },
    handler: async (m, ctx) => { received = { text: m.text, body: m.body, prefix: m.prefix, args: m.args, sock: ctx.sock, command: ctx.command } },
  })
  assert.equal(typeof plugin, 'function')
  assert.deepEqual(plugin.command, ['contoh', 'cth'])
  assert.equal(plugin.owner, true)
  await plugin({ text: '.contoh halo', body: '.contoh halo', reply() {} }, { text: 'halo', usedPrefix: '.', args: ['halo'], command: 'contoh', conn: { marker: true } })
  assert.deepEqual(received, { text: 'halo', body: '.contoh halo', prefix: '.', args: ['halo'], sock: { marker: true }, command: 'contoh' })
  assert.equal(normalizeRichbotModule({ handler() {} }).handler !== undefined, true)
})

test('loadForeignPlugins mengabaikan folder infrastruktur lib/ dan node_modules/', () => {
  const dir = tempDir()
  write(dir, 'package.json', JSON.stringify({ type: 'module' }) + '\n')
  write(dir, 'lib/uploadImage.js', 'export default async () => "https://x"\n')
  write(dir, 'node_modules/zapo-js/index.js', 'export const proto = {}\n')
  write(dir, 'rtxzy/kapankah.js', 'let h = async () => {}\nh.command = /^kapankah$/i\nexport default h\n')
  const { loaded, skipped } = loadForeignPlugins(dir, {}, { logger: { warn: () => {} }, manifest: ['rtxzy/kapankah.js'] })
  assert.deepEqual(Object.keys(loaded), ['rtxzy/kapankah.js'])
  assert.deepEqual(skipped, [])
})

test('loadForeignPlugins memuat CJS asing tanpa bentrok', () => {
  const dir = tempDir()
  write(dir, 'rtxzy/kapankah.js', 'module.exports = Object.assign(async () => {}, { command: /^kapankah$/i })\n')
  const lama = { 'random/apakah.js': Object.assign(() => {}, { command: /^apakah$/i }) }
  const { loaded, skipped } = loadForeignPlugins(dir, lama, { logger: { warn: () => {} }, manifest: ['rtxzy/kapankah.js'] })
  assert.deepEqual(Object.keys(loaded), ['rtxzy/kapankah.js'])
  assert.deepEqual(skipped, [])
})

test('loadForeignPlugins melewati plugin yang bentrok dan mempertahankan yang lama', () => {
  const dir = tempDir()
  write(dir, 'rtxzy/apakah.js', 'module.exports = Object.assign(async () => {}, { command: /^apakah$/i })\n')
  const lama = { 'random/apakah.js': Object.assign(() => {}, { command: /^apakah$/i }) }
  const dilewati = []
  const { loaded, skipped } = loadForeignPlugins(dir, lama, { onSkip: info => dilewati.push(info), manifest: ['rtxzy/apakah.js'] })
  assert.deepEqual(Object.keys(loaded), [])
  assert.equal(skipped.length, 1)
  assert.match(skipped[0].reason, /bentrok/)
  assert.match(skipped[0].reason, /random\/apakah\.js/)
  assert.deepEqual(dilewati, skipped)
  // plugin lama tidak berubah
  assert.equal(lama['random/apakah.js'].command.test('apakah'), true)
})

test('loadForeignPlugins melewati hook global dan hasil bukan fungsi', () => {
  const dir = tempDir()
  write(dir, 'a.js', 'module.exports = Object.assign(async () => {}, { command: "a", all: async () => {} })\n')
  write(dir, 'b.js', 'module.exports = { command: "b" }\n')
  write(dir, 'c.js', 'module.exports = Object.assign(async () => {}, { command: "c" })\n')
  const { loaded, skipped } = loadForeignPlugins(dir, {}, { logger: { warn: () => {} }, manifest: ['a.js', 'b.js', 'c.js'] })
  assert.deepEqual(Object.keys(loaded), ['c.js'])
  assert.deepEqual(skipped.map(s => s.key), ['a.js', 'b.js'])
  assert.match(skipped[0].reason, /hook global/)
  assert.match(skipped[1].reason, /bukan fungsi/)
})

test('loadForeignPlugins memuat plugin ESM .js dalam folder type:module', () => {
  const dir = tempDir()
  write(dir, 'package.json', JSON.stringify({ type: 'module' }) + '\n')
  write(dir, 'rtxzy/kapankah.js', 'let h = async () => {}\nh.command = /^kapankah$/i\nexport default h\n')
  const { loaded, skipped } = loadForeignPlugins(dir, {}, { logger: { warn: () => {} }, manifest: ['rtxzy/kapankah.js'] })
  assert.deepEqual(skipped, [])
  assert.equal(typeof loaded['rtxzy/kapankah.js'], 'function')
  assert.equal(loaded['rtxzy/kapankah.js'].command.test('kapankah'), true)
})

test('loadForeignPlugins mengubah modul Richbot config+handler menjadi handler WABot', async () => {
  const dir = tempDir()
  write(dir, 'package.json', JSON.stringify({ type: 'module' }) + '\n')
  write(dir, 'richbot-fun/contoh.js', `export const config = { name: 'contoh', alias: ['cth'], category: 'fun' }\nexport async function handler(m, ctx) { await m.reply(ctx.text) }\n`)
  const { loaded, skipped } = loadForeignPlugins(dir, {}, { logger: { warn: () => {} }, manifest: ['richbot-fun/contoh.js'] })
  assert.deepEqual(skipped, [])
  assert.equal(typeof loaded['richbot-fun/contoh.js'], 'function')
  assert.deepEqual(loaded['richbot-fun/contoh.js'].command, ['contoh', 'cth'])
  const replies = []
  await loaded['richbot-fun/contoh.js']({ text: '.contoh halo', body: '.contoh halo', reply: async x => replies.push(x) }, { text: 'halo', usedPrefix: '.', args: ['halo'], command: 'contoh' })
  assert.deepEqual(replies, ['halo'])
})

test('loadForeignPlugins mengembalikan kosong untuk folder yang tidak ada', () => {
  const { loaded, skipped } = loadForeignPlugins(path.join(tempDir(), 'tidak-ada'), {})
  assert.deepEqual(loaded, {})
  assert.deepEqual(skipped, [])
})

test('loadForeignPlugins melaporkan plugin yang gagal lewat onError', () => {
  const dir = tempDir()
  write(dir, 'baik.js', 'module.exports = Object.assign(async () => {}, { command: "baik" })\n')
  write(dir, 'rusak.js', 'throw new Error("rusak")\n')
  const gagal = []
  const { loaded } = loadForeignPlugins(dir, {}, {
    onError: (e, key) => gagal.push(key + ': ' + e.message),
    logger: { warn: () => {} },
    manifest: ['baik.js', 'rusak.js'],
  })
  assert.deepEqual(Object.keys(loaded), ['baik.js'])
  assert.deepEqual(gagal, ['rusak.js: rusak'])
})
