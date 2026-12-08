const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const { execFileSync } = require('node:child_process')

const hashOf = (s) => crypto.createHash('sha256').update(s).digest('hex')

test('gen-manifest menulis format sha256sum untuk plugin lokal (asing tak ada -> dilewati)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genmanifest-'))
  try {
    fs.mkdirSync(path.join(root, 'plugins', 'sub'), { recursive: true })
    fs.writeFileSync(path.join(root, 'plugins', 'a.js'), 'isi a')
    fs.writeFileSync(path.join(root, 'plugins', 'sub', 'b.js'), 'isi b')
    fs.writeFileSync(path.join(root, 'plugins', 'c.txt'), 'bukan plugin')
    const out = path.join(root, 'manifests', 'plugins.sha256')
    const stdout = execFileSync(process.execPath, [
      path.join(__dirname, '..', 'scripts', 'gen-manifest.js'),
      '--root', root, '--out', out,
    ]).toString()
    assert.match(stdout, /2 entri ditulis/)
    const lines = fs.readFileSync(out, 'utf8').trim().split('\n')
    assert.equal(lines.length, 2)
    assert.equal(lines[0], hashOf('isi a') + '  plugins/a.js')
    assert.equal(lines[1], hashOf('isi b') + '  plugins/sub/b.js')
    for (const line of lines) assert.match(line, /^[0-9a-f]{64}  \S+$/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('gen-manifest menolak root yang tidak ada (exit 1)', () => {
  assert.throws(() => {
    execFileSync(process.execPath, [
      path.join(__dirname, '..', 'scripts', 'gen-manifest.js'),
      '--root', '/tmp/tidak-ada-wabot-c-' + Date.now(),
    ], { stdio: 'pipe' })
  })
})
