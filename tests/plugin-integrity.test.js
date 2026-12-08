const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const { parseManifest, sha256Hex, walkPluginFiles, loadManifest, verifyManifest } = require('../lib/plugin-integrity')

function memfs(files) {
  // fs minimal di memori: { 'plugins/a.js': Buffer, ... } + dir implisit.
  const data = new Map(Object.entries(files))
  const dirs = new Set([''])
  for (const k of data.keys()) {
    const parts = k.split('/')
    for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/'))
  }
  const readdirSync = (dir, opts) => {
    const rel = String(dir).replace(/^\/root\/?/, '').replace(/\\/g, '/')
    const out = []
    const seen = new Set()
    for (const d of dirs) {
      if (d.startsWith(rel ? rel + '/' : '') && d !== rel) {
        const rest = rel ? d.slice(rel.length + 1) : d
        if (rest && !rest.includes('/') && !seen.has(rest)) { seen.add(rest); out.push({ name: rest, isDirectory: () => true, isFile: () => false }) }
      }
    }
    for (const k of data.keys()) {
      const parent = k.includes('/') ? k.slice(0, k.lastIndexOf('/')) : ''
      if (parent === rel) {
        const name = k.slice(k.lastIndexOf('/') + 1)
        if (!seen.has(name)) { seen.add(name); out.push({ name, isDirectory: () => false, isFile: () => true }) }
      }
    }
    return out
  }
  return {
    existsSync: (p) => {
      const rel = String(p).replace(/^\/root\/?/, '').replace(/\\/g, '/')
      return data.has(rel) || dirs.has(rel)
    },
    readFileSync: (p) => {
      const rel = String(p).replace(/^\/root\/?/, '').replace(/\\/g, '/')
      if (!data.has(rel)) throw new Error('ENOENT ' + rel)
      return data.get(rel)
    },
    statSync: (p) => {
      const rel = String(p).replace(/^\/root\/?/, '').replace(/\\/g, '/')
      return { isFile: () => data.has(rel) }
    },
    readdirSync,
  }
}

const hashOf = (s) => crypto.createHash('sha256').update(s).digest('hex')

test('parseManifest mengurai format sha256sum dan mengabaikan baris rusak', () => {
  const m = parseManifest(hashOf('a') + '  plugins/a.js\nbaris-rusak\n' + hashOf('b') + '  plugins-foreign/x/y.js\n')
  assert.equal(m.size, 2)
  assert.equal(m.get('plugins/a.js'), hashOf('a'))
  assert.equal(m.get('plugins-foreign/x/y.js'), hashOf('b'))
})

test('verifyManifest: semua cocok -> ok', () => {
  const files = {
    'plugins/a.js': Buffer.from('isi a'),
    'plugins/sub/b.js': Buffer.from('isi b'),
    'plugins-foreign/x/y.js': Buffer.from('isi y'),
    'manifests/plugins.sha256': Buffer.from(
      hashOf('isi a') + '  plugins/a.js\n' + hashOf('isi b') + '  plugins/sub/b.js\n' + hashOf('isi y') + '  plugins-foreign/x/y.js\n'),
  }
  const r = verifyManifest({ rootDir: '/root', fs: memfs(files), crypto, allowlist: ['x/y.js'] })
  assert.equal(r.ok, true)
  assert.equal(r.checked, 3)
  assert.deepEqual(r.missing, [])
  assert.deepEqual(r.mismatched, [])
  assert.deepEqual(r.extra, [])
})

test('verifyManifest: manifest tidak ada -> manifest-missing, bukan throw', () => {
  const r = verifyManifest({ rootDir: '/root', fs: memfs({ 'plugins/a.js': Buffer.from('x') }), crypto, allowlist: [] })
  assert.equal(r.ok, false)
  assert.equal(r.reason, 'manifest-missing')
})

test('verifyManifest: hash beda -> mismatched + diblokir; file baru -> extra + diblokir; hilang -> missing', () => {
  const files = {
    'plugins/a.js': Buffer.from('isi BERUBAH'),
    'plugins/baru.js': Buffer.from('baru'),
    'manifests/plugins.sha256': Buffer.from(
      hashOf('isi a') + '  plugins/a.js\n' + hashOf('hilang') + '  plugins/hilang.js\n'),
  }
  const r = verifyManifest({ rootDir: '/root', fs: memfs(files), crypto, allowlist: [] })
  assert.equal(r.ok, false)
  assert.deepEqual(r.mismatched, ['plugins/a.js'])
  assert.deepEqual(r.missing, ['plugins/hilang.js'])
  assert.deepEqual(r.extra, ['plugins/baru.js'])
  assert.deepEqual(r.blockedLocal, ['a.js', 'baru.js', 'hilang.js'])
})

test('verifyManifest: plugin asing di luar allowlist tidak masuk cakupan', () => {
  const files = {
    'plugins-foreign/luar/z.js': Buffer.from('z'),
    'manifests/plugins.sha256': Buffer.from(''),
  }
  const r = verifyManifest({ rootDir: '/root', fs: memfs(files), crypto, allowlist: ['dalam/a.js'] })
  assert.equal(r.ok, true)
  assert.deepEqual(r.extra, [])
})

test('walkPluginFiles melewati dotfile dan non-js', () => {
  const files = {
    'plugins/a.js': Buffer.from(''),
    'plugins/b.mjs': Buffer.from(''),
    'plugins/c.bak.js': Buffer.from(''),
    'plugins/.hidden.js': Buffer.from(''),
    'plugins/sub/d.txt': Buffer.from(''),
  }
  // c.bak.js berakhiran .js -> masuk cakupan (seperti loader); .hidden dilewati.
  const keys = walkPluginFiles('/root/plugins', memfs(files))
  assert.deepEqual(keys, ['a.js', 'b.mjs', 'c.bak.js'])
})

test('loadManifest mengembalikan null kalau berkas tidak ada', () => {
  assert.equal(loadManifest({ manifestPath: '/root/manifests/plugins.sha256', fs: memfs({}) }), null)
})

test('gen-manifest end-to-end di repo nyata: hash cocok dengan sha256sum', () => {
  // Uji integrasi ringan: hash satu plugin nyata lewat lib == sha256sum sistem.
  const { execFileSync } = require('node:child_process')
  const target = path.join(__dirname, '..', 'lib', 'cooldown.js')
  const expected = execFileSync('sha256sum', [target]).toString().split(' ')[0]
  assert.equal(sha256Hex(fs.readFileSync(target), crypto), expected)
})
