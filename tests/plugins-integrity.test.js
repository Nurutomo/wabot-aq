const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

const AKAR = path.join(__dirname, '..')
const FOLDER_PLUGIN = path.join(AKAR, 'plugins')

function kumpulkanBerkas(dir, hasil = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const target = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      kumpulkanBerkas(target, hasil)
      continue
    }
    if (entry.isFile() && entry.name.endsWith('.js')) hasil.push(target)
  }
  return hasil
}

const berkasPlugin = kumpulkanBerkas(FOLDER_PLUGIN)

test('folder plugins bisa ditelusuri dan berisi seluruh plugin', () => {
  assert.ok(berkasPlugin.length > 200, 'berkas plugin ditemukan: ' + berkasPlugin.length)
})

test('setiap berkas plugin bisa di-require tanpa melempar error', () => {
  const gagal = []
  for (const berkas of berkasPlugin) {
    try {
      require(berkas)
    } catch (e) {
      gagal.push(path.relative(AKAR, berkas) + ' :: ' + String(e.message).split('\n')[0])
    }
  }
  assert.deepEqual(gagal, [], 'plugin gagal dimuat:\n' + gagal.join('\n'))
})

// Buang komentar supaya require yang hanya DISEBUT di dokumentasi
// (mis. "require('../../lib/utils') dihapus") tidak dihitung sebagai require asli.
function tanpaKomentar(isi) {
  return isi
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((baris) => baris.replace(/(^|[^:\\])\/\/.*$/, '$1'))
    .join('\n')
}

// Plugin hasil adaptasi richbot/xorizn memakai require virtual: engine
// (lib/rich-engine.js createRichRunner, shim createWorldHandler) menyelesaikan
// nama modul ke objek `libs` di berkas itu sendiri ('htmlcard', 'daily',
// 'cards/tetris', ...), jadi nama itu memang tidak ada di disk.
const MODUL_ENGINE = new Set(['htmlcard', 'dquote'])
function virtualDiselesaikan(isi, spec) {
  if (!/createRichRunner|createWorldHandler|localRequire/.test(isi)) return false
  const bersih = String(spec)
    .replace(/^(\.\.\/)+/, '')
    .replace(/^\.\//, '')
    .replace(/^lib\//, '')
  const dasar = bersih.split('/').pop().replace(/\.js$/, '')
  if (MODUL_ENGINE.has(dasar)) return true
  const kunci = [bersih, dasar].map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return kunci.some((k) => new RegExp("(?:['\"]" + k + "['\"]|(?<![\\w.$])" + k + ")\\s*:", 'm').test(isi))
}

test('setiap require relatif di plugins/ menunjuk berkas yang benar-benar ada', () => {
  const rusak = []
  let diperiksa = 0
  for (const berkas of berkasPlugin) {
    const isi = fs.readFileSync(berkas, 'utf8')
    const kode = tanpaKomentar(isi)
    for (const cocok of kode.matchAll(/require\(\s*['"](\.[^'"]*)['"]\s*\)/g)) {
      diperiksa++
      const tujuan = path.resolve(path.dirname(berkas), cocok[1])
      const ada = [
        tujuan,
        tujuan + '.js',
        path.join(tujuan, 'index.js'),
        path.join(tujuan, 'package.json'),
      ].some(kandidat => fs.existsSync(kandidat))
      if (ada) continue
      if (virtualDiselesaikan(isi, cocok[1])) continue
      // Fallback opsional yang sengaja ditulis di dalam try/catch satu baris.
      const baris = kode.slice(kode.lastIndexOf('\n', cocok.index) + 1, kode.indexOf('\n', cocok.index))
      if (/\btry\s*\{/.test(baris)) continue
      rusak.push(path.relative(AKAR, berkas) + " -> require('" + cocok[1] + "')")
    }
  }
  assert.ok(diperiksa > 100, 'require relatif yang diperiksa terlalu sedikit: ' + diperiksa)
  assert.deepEqual(rusak, [], 'require relatif rusak:\n' + rusak.join('\n'))
})
