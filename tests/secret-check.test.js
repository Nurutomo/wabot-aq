const test = require('node:test')
const assert = require('node:assert/strict')
const { checkSecrets, maskNumber, findRealNumbers } = require('../lib/secret-check')

function setup({ config = null, env = null, tracked = [], gitignore = 'wa-auth/\n' } = {}) {
  const files = {}
  if (config !== null) files['config.js'] = config
  if (env !== null) files['.env'] = env
  return {
    rootDir: '/root',
    readFile: (abs) => {
      const rel = String(abs).replace(/^\/root\//, '')
      return rel in files ? files[rel] : null
    },
    isTracked: (rel) => tracked.includes(rel),
    readGitignore: () => gitignore,
  }
}

test('maskNumber hanya menampilkan 4 digit pertama', () => {
  assert.equal(maskNumber('6281234567890'), '6281…xxxx')
  assert.equal(maskNumber('6281234567890@s.whatsapp.net'), '6281…xxxx')
})

test('findRealNumbers mengabaikan placeholder dan contoh', () => {
  assert.deepEqual(findRealNumbers("global.owner = ['628xxxxxxxxxx']"), [])
  assert.deepEqual(findRealNumbers('contoh 6281234567890'), [])
  assert.deepEqual(findRealNumbers("global.owner = ['6285551234567']"), ['6285551234567'])
})

test('config berisi nomor asli + ter-track -> warning tersamar', () => {
  const { warnings } = checkSecrets(setup({
    config: "global.owner = ['6285551234567']",
    tracked: ['config.js'],
  }))
  assert.equal(warnings.length, 1)
  assert.equal(warnings[0].file, 'config.js')
  assert.match(warnings[0].masked, /6285…xxxx/)
  assert.equal(JSON.stringify(warnings).includes('6285551234567'), false)
})

test('config berisi placeholder -> tidak warning', () => {
  const { warnings } = checkSecrets(setup({
    config: "global.owner = ['628xxxxxxxxxx'] // isi nomor kamu",
    tracked: ['config.js'],
  }))
  assert.equal(warnings.length, 0)
})

test('config berisi nomor asli tapi TIDAK ter-track -> tidak warning', () => {
  const { warnings } = checkSecrets(setup({
    config: "global.owner = ['6285551234567']",
    tracked: [],
  }))
  assert.equal(warnings.length, 0)
})

test('wa-auth/ tidak di .gitignore -> warning', () => {
  const { warnings } = checkSecrets(setup({ gitignore: 'node_modules\n' }))
  assert.equal(warnings.length, 1)
  assert.equal(warnings[0].file, '.gitignore')
  assert.match(warnings[0].issue, /wa-auth/)
})

test('.env ter-track -> warning', () => {
  const { warnings } = checkSecrets(setup({
    env: 'KEY=abc\nPHONE=6285551234567\n',
    tracked: ['.env'],
  }))
  assert.equal(warnings.length, 1)
  assert.equal(warnings[0].file, '.env')
})

test('tidak ada file rahasia + gitignore benar -> bersih', () => {
  const { warnings } = checkSecrets(setup({}))
  assert.equal(warnings.length, 0)
})
