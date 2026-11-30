const test = require('node:test')
const assert = require('node:assert/strict')
const { buildStartupMessage } = require('../lib/startup-report')
const { formatUpdateNotice } = require('../lib/update-check')

function baseOpts(extra) {
  return Object.assign({
    system: {
      ram: { usedMB: 100, totalMB: 4000, usedPercent: 3 },
      storage: { usedGB: 5, totalGB: 20, usedPercent: 25 },
      cpu: { model: 'Test CPU', cores: 2, load1: 0.5 },
      region: 'Jakarta, Indonesia',
      timezone: 'Asia/Jakarta',
      utcOffset: 'UTC+7',
    },
    summary: { work: 3, needFix: [], needMaintenance: [] },
    workPlugins: ['menu', 'ping', 'sticker'],
    deadApis: [],
  }, extra || {})
}

const UPDATE_LINE = '⬆️ *Versi baru tersedia* — Versi kamu 2.7.0, terbaru 2.8.0. Update dulu sebelum lapor.'

test('tanpa updateNotice: pesan TIDAK berubah (tidak ada seksi versi)', () => {
  const msg = buildStartupMessage(baseOpts())
  assert.equal(msg.includes('Versi baru tersedia'), false)
  assert.equal(msg.includes('Versi kamu'), false)
  // Pesan tetap berisi seksi normal.
  assert.ok(msg.includes('Bot WhatsApp sudah online!'))
  assert.ok(msg.includes('Plugin (fitur bot)'))
  assert.ok(msg.includes('Layanan luar (API) yang mati'))
})

test('updateNotice.outdated=false: pesan identik dengan baseline', () => {
  const baseline = buildStartupMessage(baseOpts())
  const msg = buildStartupMessage(baseOpts({
    updateNotice: { current: '2.7.0', latest: '2.7.0', outdated: false, checkedAt: '2026-11-30T00:00:00.000Z' },
  }))
  assert.equal(msg, baseline)
})

test('updateNotice.outdated=true: seksi peringatan tampil dengan format PERSIS', () => {
  const msg = buildStartupMessage(baseOpts({
    updateNotice: { current: '2.7.0', latest: '2.8.0', outdated: true, checkedAt: '2026-11-30T00:00:00.000Z' },
  }))
  assert.ok(msg.includes(UPDATE_LINE), 'baris peringatan harus persis:\n' + msg)
  // Isi baris memakai helper formatUpdateNotice yang sama.
  assert.ok(msg.includes(formatUpdateNotice('2.7.0', '2.8.0')))
})

test('seksi versi ada setelah seksi plugin, sebelum layanan luar', () => {
  const msg = buildStartupMessage(baseOpts({
    updateNotice: { current: '2.7.0', latest: '2.8.0', outdated: true, checkedAt: '2026-11-30T00:00:00.000Z' },
  }))
  const pluginIdx = msg.indexOf('Plugin (fitur bot)')
  const updateIdx = msg.indexOf('Versi baru tersedia')
  const apiIdx = msg.indexOf('Layanan luar (API) yang mati')
  assert.ok(pluginIdx !== -1 && updateIdx !== -1 && apiIdx !== -1)
  assert.ok(pluginIdx < updateIdx, 'seksi versi harus setelah seksi plugin')
  assert.ok(updateIdx < apiIdx, 'seksi versi harus sebelum layanan luar')
})

test('outdated=true tapi current/latest kosong: tidak tampil (jangan rusak pesan)', () => {
  const baseline = buildStartupMessage(baseOpts())
  for (const bad of [
    { current: '', latest: '2.8.0', outdated: true },
    { current: '2.7.0', latest: '', outdated: true },
    { outdated: true },
    null,
    undefined,
  ]) {
    const msg = buildStartupMessage(baseOpts({ updateNotice: bad }))
    assert.equal(msg, baseline, 'updateNotice ' + JSON.stringify(bad) + ' harus tidak mengubah pesan')
  }
})

test('seksi versi hanya muncul 1x walau dipanggil berulang', () => {
  const msg = buildStartupMessage(baseOpts({
    updateNotice: { current: '2.7.0', latest: '2.8.0', outdated: true, checkedAt: '2026-11-30T00:00:00.000Z' },
  }))
  assert.equal(msg.split('Versi baru tersedia').length - 1, 1)
})
