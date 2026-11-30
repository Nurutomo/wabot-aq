const test = require('node:test')
const assert = require('node:assert/strict')
const {
  compareVersions,
  checkForUpdate,
  formatUpdateNotice,
  startUpdateCheck,
  DEFAULT_REPO,
  DEFAULT_INTERVAL_MS,
} = require('../lib/update-check')

// ---------- compareVersions ----------

test('compareVersions: sama -> 0, toleran awalan v', () => {
  assert.equal(compareVersions('2.7.0', '2.7.0'), 0)
  assert.equal(compareVersions('v2.7.0', '2.7.0'), 0)
  assert.equal(compareVersions('2.7.0', 'v2.7.0'), 0)
  assert.equal(compareVersions('v2.7.0', 'v2.7.0'), 0)
})

test('compareVersions: major/minor/patch', () => {
  assert.equal(compareVersions('2.7.0', '2.8.0'), -1)
  assert.equal(compareVersions('2.8.0', '2.7.0'), 1)
  assert.equal(compareVersions('2.7.1', '2.7.0'), 1)
  assert.equal(compareVersions('2.7.0', '2.7.1'), -1)
  assert.equal(compareVersions('3.0.0', '2.9.9'), 1)
  assert.equal(compareVersions('2.7', '2.7.0'), 0) // segmen hilang = 0
  assert.equal(compareVersions('2.10.0', '2.9.0'), 1) // numerik, bukan leksikal
})

test('compareVersions: prerelease lebih kecil dari rilis', () => {
  assert.equal(compareVersions('2.7.0-alpha', '2.7.0'), -1)
  assert.equal(compareVersions('2.7.0', '2.7.0-alpha'), 1)
  assert.equal(compareVersions('2.7.0-alpha', '2.7.0-beta'), -1)
  assert.equal(compareVersions('2.7.0-alpha.1', '2.7.0-alpha.2'), -1)
  assert.equal(compareVersions('2.7.0-alpha', '2.7.0-alpha'), 0)
  assert.equal(compareVersions('v2.8.0-rc.1', '2.8.0'), -1)
})

// ---------- formatUpdateNotice ----------

test('formatUpdateNotice: string PERSIS', () => {
  assert.equal(
    formatUpdateNotice('2.7.0', '2.8.0'),
    'Versi kamu 2.7.0, terbaru 2.8.0. Update dulu sebelum lapor.'
  )
  assert.equal(
    formatUpdateNotice('1.0.0', '1.0.1'),
    'Versi kamu 1.0.0, terbaru 1.0.1. Update dulu sebelum lapor.'
  )
})

// ---------- checkForUpdate (fetch stub, tanpa jaringan) ----------

function stubFetch(tagName, opts) {
  const calls = []
  const fn = async (url, init) => {
    calls.push({ url, init })
    return {
      ok: true,
      status: 200,
      json: async () => ({ tag_name: tagName }),
    }
  }
  fn.calls = calls
  return fn
}

test('checkForUpdate: outdated kalau latest lebih baru', async () => {
  const fetch = stubFetch('v2.8.0')
  const res = await checkForUpdate({ fetch, currentVersion: '2.7.0' })
  assert.equal(res.current, '2.7.0')
  assert.equal(res.latest, '2.8.0') // awalan v dibuang
  assert.equal(res.outdated, true)
  assert.equal(typeof res.checkedAt, 'string')
  assert.equal(res.error, undefined)
  // Hanya GET ke GitHub, tanpa auth, tanpa body.
  assert.equal(fetch.calls.length, 1)
  assert.equal(fetch.calls[0].url, 'https://api.github.com/repos/Azaelve/wabot-aq/releases/latest')
  assert.equal(fetch.calls[0].init.headers.Authorization, undefined)
  assert.equal(fetch.calls[0].init.method, undefined) // default GET
  assert.equal(fetch.calls[0].init.body, undefined)
})

test('checkForUpdate: tidak outdated kalau versi sama / lebih baru', async () => {
  const same = await checkForUpdate({ fetch: stubFetch('v2.7.0'), currentVersion: '2.7.0' })
  assert.equal(same.outdated, false)
  assert.equal(same.latest, '2.7.0')
  const newer = await checkForUpdate({ fetch: stubFetch('v2.7.0'), currentVersion: '2.8.0' })
  assert.equal(newer.outdated, false)
})

test('checkForUpdate: repo kustom dipakai di URL', async () => {
  const fetch = stubFetch('v1.0.0')
  await checkForUpdate({ fetch, currentVersion: '0.9.0', repo: 'Nurutomo/wabot-aq' })
  assert.equal(fetch.calls[0].url, 'https://api.github.com/repos/Nurutomo/wabot-aq/releases/latest')
})

test('checkForUpdate: fetch reject -> { error }, tidak throw', async () => {
  const res = await checkForUpdate({
    fetch: async () => { throw new Error('jaringan mati') },
    currentVersion: '2.7.0',
  })
  assert.equal(typeof res.error, 'string')
  assert.match(res.error, /jaringan mati/)
  assert.equal(res.outdated, undefined)
})

test('checkForUpdate: status HTTP gagal -> { error }', async () => {
  const res = await checkForUpdate({
    fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    currentVersion: '2.7.0',
  })
  assert.match(res.error, /404/)
})

test('checkForUpdate: respons tanpa tag_name -> { error }', async () => {
  const res = await checkForUpdate({
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    currentVersion: '2.7.0',
  })
  assert.equal(typeof res.error, 'string')
})

test('checkForUpdate: fetch tidak tersedia -> { error }', async () => {
  const realFetch = globalThis.fetch
  try {
    globalThis.fetch = undefined
    const res = await checkForUpdate({ fetch: undefined, currentVersion: '2.7.0' })
    assert.equal(typeof res.error, 'string')
  } finally {
    globalThis.fetch = realFetch
  }
})

test('checkForUpdate: timeout -> { error } dalam waktu wajar', async () => {
  // Stub yang tidak pernah resolve dan mengabaikan signal.
  const hangingFetch = () => new Promise(() => {})
  const start = Date.now()
  const res = await checkForUpdate({ fetch: hangingFetch, currentVersion: '2.7.0', timeoutMs: 50 })
  const elapsed = Date.now() - start
  assert.equal(typeof res.error, 'string')
  assert.match(res.error, /timeout/)
  assert.ok(elapsed < 2000, 'timeout harus kembali < 2 detik, nyatanya ' + elapsed + ' ms')
})

// ---------- startUpdateCheck ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

test('startUpdateCheck: panggil onOutdated sekali saat start kalau outdated', async () => {
  const seen = []
  const stop = startUpdateCheck({
    fetch: stubFetch('v2.8.0'),
    currentVersion: '2.7.0',
    intervalMs: 60 * 60 * 1000, // interval panjang: hanya panggilan awal yang terhitung
    onOutdated: (r) => seen.push(r),
  })
  try {
    await sleep(50)
    assert.equal(seen.length, 1)
    assert.equal(seen[0].current, '2.7.0')
    assert.equal(seen[0].latest, '2.8.0')
    assert.equal(seen[0].outdated, true)
  } finally {
    stop()
  }
})

test('startUpdateCheck: onOutdated TIDAK dipanggil kalau tidak outdated / gagal', async () => {
  let calls = 0
  const stop1 = startUpdateCheck({
    fetch: stubFetch('v2.7.0'),
    currentVersion: '2.7.0',
    intervalMs: 60 * 60 * 1000,
    onOutdated: () => { calls++ },
  })
  await sleep(50)
  stop1()
  assert.equal(calls, 0)

  // Fetch gagal: tidak throw, tidak panggil callback.
  const stop2 = startUpdateCheck({
    fetch: async () => { throw new Error('offline') },
    currentVersion: '2.7.0',
    intervalMs: 60 * 60 * 1000,
    onOutdated: () => { calls++ },
  })
  await sleep(50)
  stop2()
  assert.equal(calls, 0)
})

test('startUpdateCheck: interval berjalan berkala, stop() menghentikannya', async () => {
  let calls = 0
  const stop = startUpdateCheck({
    fetch: stubFetch('v9.9.9'),
    currentVersion: '2.7.0',
    intervalMs: 25,
    onOutdated: () => { calls++ },
  })
  await sleep(90) // panggilan awal + beberapa interval
  assert.ok(calls >= 2, 'interval harus memanggil >1x, nyatanya ' + calls)
  const frozen = calls
  stop()
  await sleep(80)
  assert.equal(calls, frozen, 'setelah stop() tidak boleh ada panggilan lagi')
})

test('startUpdateCheck: default repo + interval 24 jam', () => {
  assert.equal(DEFAULT_REPO, 'Azaelve/wabot-aq')
  assert.equal(DEFAULT_INTERVAL_MS, 24 * 60 * 60 * 1000)
  // stop() harus fungsi dan tidak throw walau langsung dipanggil.
  const stop = startUpdateCheck({
    fetch: stubFetch('v2.7.0'),
    currentVersion: '2.7.0',
    onOutdated: () => {},
  })
  assert.equal(typeof stop, 'function')
  stop()
})
