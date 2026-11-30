// tests/ip.test.js — plugin .ip (upgrade 2026-11-30: terima URL/domain/IP).
// Semua DNS + HTTP di-mock; tidak ada panggilan jaringan.
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

const ip = require('../plugins/tools/ip.js')

// Envelope asli ip-api.com untuk 104.21.90.141 (30 Nov 2026, arxhi.bond).
const IP_API_ARXHI = {
  status: 'success',
  country: 'Canada', countryCode: 'CA',
  region: 'ON', regionName: 'Ontario',
  city: 'Toronto', zip: 'M5A',
  lat: 43.6532, lon: -79.3832,
  timezone: 'America/Toronto',
  isp: 'Cloudflare, Inc.', org: 'Cloudflare, Inc.',
  as: 'AS13335 Cloudflare, Inc.',
  query: '104.21.90.141',
}

// Output persis seperti screenshot user (https://arxhi.bond).
const EXPECTED_ARXHI = '```\n'
  + 'IP TRACK RESULT\n'
  + '\n'
  + 'IP        : 104.21.90.141\n'
  + 'Country   : Canada (CA)\n'
  + 'Region    : Ontario (ON)\n'
  + 'City      : Toronto\n'
  + 'ZIP       : M5A\n'
  + 'Timezone  : America/Toronto\n'
  + '\n'
  + 'ISP       : Cloudflare, Inc.\n'
  + 'Org       : Cloudflare, Inc.\n'
  + 'AS        : AS13335 Cloudflare, Inc.\n'
  + '\n'
  + 'Location\n'
  + 'Latitude  : 43.6532\n'
  + 'Longitude : -79.3832\n'
  + '```'

function fakeFetch(json, { ok = true } = {}) {
  return async (url) => ({
    ok,
    json: async () => json,
  })
}

function fakeDns(mapping) {
  return async (host) => {
    if (Object.prototype.hasOwnProperty.call(mapping, host)) return mapping[host]
    throw new Error('ENOTFOUND')
  }
}

function fakeM() {
  const replies = []
  return {
    replies,
    reply: (text) => { replies.push(text); return text },
  }
}

test('extractHost: URL lengkap -> hostname', () => {
  assert.equal(ip.extractHost('https://arxhi.bond'), 'arxhi.bond')
  assert.equal(ip.extractHost('http://arxhi.bond/path?q=1'), 'arxhi.bond')
  assert.equal(ip.extractHost('arxhi.bond:8080/x'), 'arxhi.bond')
  assert.equal(ip.extractHost('104.21.90.141'), '104.21.90.141')
  assert.equal(ip.extractHost('  arxhi.bond. '), 'arxhi.bond')
})

test('isPrivateIPv4: privat ditolak, publik lolos', () => {
  assert.equal(ip.isPrivateIPv4('192.168.1.1'), true)
  assert.equal(ip.isPrivateIPv4('10.0.0.5'), true)
  assert.equal(ip.isPrivateIPv4('172.16.0.1'), true)
  assert.equal(ip.isPrivateIPv4('127.0.0.1'), true)
  assert.equal(ip.isPrivateIPv4('104.21.90.141'), false)
  assert.equal(ip.isPrivateIPv4('1.1.1.1'), false)
})

test('formatIpTrack: output sama persis dengan screenshot', () => {
  const info = {
    ip: '104.21.90.141', country: 'Canada', countryCode: 'CA',
    regionName: 'Ontario', region: 'ON', city: 'Toronto', zip: 'M5A',
    timezone: 'America/Toronto', isp: 'Cloudflare, Inc.',
    org: 'Cloudflare, Inc.', as: 'AS13335 Cloudflare, Inc.',
    lat: 43.6532, lon: -79.3832,
  }
  assert.equal(ip.formatIpTrack(info), EXPECTED_ARXHI)
})

test('formatIpTrack: field kosong jadi "-"', () => {
  const out = ip.formatIpTrack({ ip: '1.2.3.4' })
  assert.match(out, /IP\s+: 1\.2\.3\.4/)
  assert.match(out, /Country\s+: -/)
  assert.match(out, /Latitude\s+: -/)
})

test('resolveTarget: IP mentah dipakai langsung tanpa DNS', async () => {
  let dnsCalled = false
  const dnsFn = async () => { dnsCalled = true; return '9.9.9.9' }
  assert.equal(await ip.resolveTarget('104.21.90.141', dnsFn), '104.21.90.141')
  assert.equal(dnsCalled, false)
})

test('resolveTarget: domain di-resolve, domain tidak dikenal dilempar', async () => {
  const dnsFn = fakeDns({ 'arxhi.bond': '104.21.90.141' })
  assert.equal(await ip.resolveTarget('arxhi.bond', dnsFn), '104.21.90.141')
  await assert.rejects(
    ip.resolveTarget('tidak-ada.invalid', dnsFn),
    /Tidak bisa menemukan \*tidak-ada\.invalid\*/
  )
})

test('fetchIpInfo: ip-api sukses', async () => {
  const info = await ip.fetchIpInfo('104.21.90.141', fakeFetch(IP_API_ARXHI))
  assert.equal(info.ip, '104.21.90.141')
  assert.equal(info.country, 'Canada')
  assert.equal(info.countryCode, 'CA')
  assert.equal(info.regionName, 'Ontario')
  assert.equal(info.lat, 43.6532)
})

test('fetchIpInfo: ip-api gagal -> fallback ipwho.is', async () => {
  const ipwho = {
    success: true, ip: '1.1.1.1', country: 'Australia', country_code: 'AU',
    region: 'Queensland', city: 'Brisbane', latitude: -27.47, longitude: 153.02,
    postal: '4000', connection: { asn: 13335, org: 'Cloudflare, Inc.', isp: 'Cloudflare, Inc.' },
    timezone: { id: 'Australia/Brisbane' },
  }
  let calls = 0
  const fetchFn = async (url) => {
    calls++
    if (url.includes('ip-api.com')) return { json: async () => ({ status: 'fail', message: 'reserved range' }) }
    return { json: async () => ipwho }
  }
  const info = await ip.fetchIpInfo('1.1.1.1', fetchFn)
  assert.equal(calls, 2)
  assert.equal(info.country, 'Australia')
  assert.equal(info.as, 'AS13335')
  assert.equal(info.timezone, 'Australia/Brisbane')
})

test('fetchIpInfo: kedua API gagal -> dilempar', async () => {
  const fetchFn = async () => { throw new Error('network down') }
  await assert.rejects(ip.fetchIpInfo('1.1.1.1', fetchFn), /Gagal mengambil info IP/)
})

test('handler: .ip https://arxhi.bond -> balasan sama persis screenshot', async () => {
  const origResolve = ip.resolveTarget
  const origFetch = ip.fetchIpInfo
  ip.resolveTarget = async () => '104.21.90.141'
  ip.fetchIpInfo = async () => ({
    ip: '104.21.90.141', country: 'Canada', countryCode: 'CA',
    regionName: 'Ontario', region: 'ON', city: 'Toronto', zip: 'M5A',
    timezone: 'America/Toronto', isp: 'Cloudflare, Inc.',
    org: 'Cloudflare, Inc.', as: 'AS13335 Cloudflare, Inc.',
    lat: 43.6532, lon: -79.3832,
  })
  try {
    const m = fakeM()
    await ip(m, { text: 'https://arxhi.bond', usedPrefix: '.', command: 'ip' })
    assert.equal(m.replies.length, 1)
    assert.equal(m.replies[0], EXPECTED_ARXHI)
  } finally {
    ip.resolveTarget = origResolve
    ip.fetchIpInfo = origFetch
  }
})

test('handler: tanpa input -> lempar cara pakai', async () => {
  const m = fakeM()
  await assert.rejects(ip(m, { text: '', usedPrefix: '.', command: 'ip' }), /Mau lacak IP apa/)
  assert.equal(m.replies.length, 0)
})

test('handler: IP privat -> dilempar, tidak ada reply', async () => {
  const origResolve = ip.resolveTarget
  ip.resolveTarget = async () => '192.168.1.1'
  try {
    const m = fakeM()
    await assert.rejects(ip(m, { text: '192.168.1.1', usedPrefix: '.', command: 'ip' }), /IP privat/)
    assert.equal(m.replies.length, 0)
  } finally {
    ip.resolveTarget = origResolve
  }
})

test('handler: metadata perintah', () => {
  assert.match(String(ip.command), /iptrack/)
  assert.equal(ip.limit, true)
  assert.equal(ip.tags[0], 'tools')
})
