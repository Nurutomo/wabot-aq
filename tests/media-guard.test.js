const test = require('node:test')
const assert = require('node:assert/strict')
const { validateDownloadUrl, validateResponseHeaders, isBlockedIp } = require('../lib/media-guard')

// Resolver palsu: hostname -> IP (tanpa DNS nyata).
const fakeResolve = (map) => async (host) => {
  if (host in map) return map[host]
  throw new Error('ENOTFOUND ' + host)
}
const publicResolve = fakeResolve({ 'example.com': '93.184.216.34', 'cdn.example.org': '203.0.113.10' })

test('URL publik lolos', async () => {
  const r = await validateDownloadUrl('https://example.com/foto.jpg', { resolve: publicResolve })
  assert.equal(r.ok, true)
  assert.equal(r.ip, '93.184.216.34')
})

test('tiap rentang privat/loopback ditolak (IP literal)', async () => {
  for (const bad of [
    'http://127.0.0.1/admin', 'http://127.5.6.7/x',
    'http://10.0.0.5/x', 'http://10.255.255.255/x',
    'http://172.16.0.1/x', 'http://172.31.255.255/x',
    'http://192.168.1.1/x', 'http://192.168.0.100:3001/x',
    'http://0.0.0.0/x', 'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/x', 'http://[fe80::1]/x', 'http://[fd00::1]/x',
    'http://[::ffff:127.0.0.1]/x',
  ]) {
    const r = await validateDownloadUrl(bad, { resolve: publicResolve })
    assert.equal(r.ok, false, bad + ' harus ditolak')
  }
})

test('batas 172.16/12 tepat: 172.15.x.x lolos, 172.32.x.x lolos', async () => {
  assert.equal((await validateDownloadUrl('http://172.15.0.1/x', { resolve: publicResolve })).ok, true)
  assert.equal((await validateDownloadUrl('http://172.32.0.1/x', { resolve: publicResolve })).ok, true)
})

test('localhost ditolak (nama + subdomain)', async () => {
  assert.equal((await validateDownloadUrl('http://localhost:3001/x', { resolve: publicResolve })).ok, false)
  assert.equal((await validateDownloadUrl('http://api.localhost/x', { resolve: publicResolve })).ok, false)
})

test('hostname yang resolve ke IP privat ditolak; resolve gagal -> tolak', async () => {
  const r1 = await validateDownloadUrl('https://internal.example.com/x', {
    resolve: fakeResolve({ 'internal.example.com': '192.168.5.5' }),
  })
  assert.equal(r1.ok, false)
  const r2 = await validateDownloadUrl('https://tidak-ada.example.com/x', { resolve: publicResolve })
  assert.equal(r2.ok, false)
  assert.match(r2.reason, /fail-closed/)
})

test('metadata cloud 169.254.169.254 ditolak walau lewat hostname', async () => {
  const r = await validateDownloadUrl('http://metadata.google.internal/latest', {
    resolve: fakeResolve({ 'metadata.google.internal': '169.254.169.254' }),
  })
  assert.equal(r.ok, false)
})

test('skema non-http/https ditolak; URL rusak ditolak', async () => {
  assert.equal((await validateDownloadUrl('ftp://example.com/x', { resolve: publicResolve })).ok, false)
  assert.equal((await validateDownloadUrl('file:///etc/passwd', { resolve: publicResolve })).ok, false)
  assert.equal((await validateDownloadUrl('javascript:alert(1)', { resolve: publicResolve })).ok, false)
  assert.equal((await validateDownloadUrl('bukan url', { resolve: publicResolve })).ok, false)
})

test('tipe terlarang ditolak dari ekstensi; tipe izin lolos', async () => {
  assert.equal((await validateDownloadUrl('https://example.com/foto.jpg', { resolve: publicResolve })).ok, true)
  assert.equal((await validateDownloadUrl('https://example.com/video.mp4', { resolve: publicResolve })).ok, true)
  assert.equal((await validateDownloadUrl('https://example.com/dok.pdf', { resolve: publicResolve })).ok, true)
  assert.equal((await validateDownloadUrl('https://example.com/lagu.mp3', { resolve: publicResolve })).ok, true)
  const bad = await validateDownloadUrl('https://example.com/app.exe', { resolve: publicResolve })
  assert.equal(bad.ok, true, 'ekstensi tak dikenal tidak diblokir di sini (diputuskan header)')
  // Tipe dari header: exe ditolak, html ditolak (bukan media).
  assert.equal(validateResponseHeaders({ contentType: 'application/x-msdownload' }).ok, false)
  assert.equal(validateResponseHeaders({ contentType: 'text/html' }).ok, false)
  assert.equal(validateResponseHeaders({ contentType: 'image/png' }).ok, true)
  assert.equal(validateResponseHeaders({ contentType: 'application/pdf' }).ok, true)
  assert.equal(validateResponseHeaders({ contentType: 'video/mp4; charset=binary' }).ok, true)
})

test('ukuran berlebih ditolak (header), ukuran pas lolos', async () => {
  assert.equal(validateResponseHeaders({ contentLength: 50 * 1024 * 1024 + 1 }).ok, false)
  assert.equal(validateResponseHeaders({ contentLength: 50 * 1024 * 1024 }).ok, true)
  assert.equal(validateResponseHeaders({ contentLength: 1024 }).ok, true)
  const r = await validateDownloadUrl('https://example.com/foto.jpg', {
    resolve: publicResolve,
    headers: { contentLength: 60 * 1024 * 1024, contentType: 'image/jpeg' },
  })
  assert.equal(r.ok, false)
  assert.match(r.reason, /melebihi batas/)
  const r2 = await validateDownloadUrl('https://example.com/foto.jpg', {
    resolve: publicResolve,
    headers: { contentLength: 1024, contentType: 'text/html' },
  })
  assert.equal(r2.ok, false)
})

test('isBlockedIp: publik lolos, privat kena', () => {
  assert.equal(isBlockedIp('8.8.8.8'), false)
  assert.equal(isBlockedIp('93.184.216.34'), false)
  assert.equal(isBlockedIp('127.0.0.1'), true)
  assert.equal(isBlockedIp('::1'), true)
  assert.equal(isBlockedIp('8.8.4.4'), false)
})
