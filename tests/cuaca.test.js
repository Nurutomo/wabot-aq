// tests/cuaca.test.js — plugin .cuaca (Fase 2).
// Semua HTTP di-mock (fetch palsu); tidak ada panggilan jaringan.
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')

// global.API seperti main.js: provider 'local' -> API lokal.
global.API = (name, path = '/', query = {}) => {
  const base = name === 'local' ? 'http://127.0.0.1:3001' : name
  const qs = query && Object.keys(query).length
    ? '?' + new URLSearchParams(query).toString()
    : ''
  return base + path + qs
}

// Envelope asli /internet/cuaca?city=Jakarta (30 Nov 2026, dipangkas:
// 1 prakiraan saja, bentuk field dipertahankan).
const ENVELOPE_JAKARTA = {
  status: true,
  result: {
    location: { city: 'Kebonsirih', region: 'Jakarta Raya', country: 'Indonesia', latitude: '-6.185', longitude: '106.827', population: '0' },
    current: {
      temperatureC: '30', temperatureF: '86', feelsLikeC: '35', feelsLikeF: '95',
      condition: 'Patchy rain nearby', humidity: '70%', windSpeedKmh: '8 km/h',
      windDirection: 'E', uvIndex: '9', visibilityKm: '10 km',
      pressureHpa: '1014 hPa', cloudCover: '75%',
    },
    forecasts: [{
      date: '2026-11-30', maxTempC: '32', minTempC: '25', avgTempC: '28',
      sunHour: '5.0', uvIndex: '12',
      astronomy: { sunrise: '05:28 AM', sunset: '05:55 PM', moonrise: '11:32 PM', moonset: '10:55 AM', moonPhase: 'Waning Gibbous' },
    }],
    chartImageUrl: 'https://wttr.in/Jakarta.png',
    source: 'wttr.in',
  },
}

function fakeFetch(envelope, { ok = true, urls = null } = {}) {
  return async (url) => {
    if (urls) urls.push(url)
    return {
      ok,
      json: async () => envelope,
    }
  }
}

const handler = require('../plugins/tools/cuaca')
const { fetchCuaca, formatCuaca } = handler

/* ================================================================
 *  formatCuaca — hanya field yang ada yang ditampilkan
 * ================================================================ */

test('formatCuaca menampilkan data Jakarta dengan rapi', () => {
  const out = formatCuaca(ENVELOPE_JAKARTA.result)
  assert.match(out, /Kebonsirih/)
  assert.match(out, /Jakarta Raya/)
  assert.match(out, /Indonesia/)
  assert.match(out, /30°C/)
  assert.match(out, /terasa 35°C/)
  assert.match(out, /Patchy rain nearby/)
  assert.match(out, /70%/)
  assert.match(out, /8 km\/h/)
  assert.match(out, /2026-11-30/)
  assert.match(out, /25–32°C/)
  assert.match(out, /wttr\.in/)
})

test('formatCuaca tidak menampilkan field yang tidak ada', () => {
  const out = formatCuaca({
    location: { city: 'Bandung' },
    current: { temperatureC: '24', condition: 'Cerah' },
  })
  assert.match(out, /Bandung/)
  assert.match(out, /24°C/)
  assert.match(out, /Cerah/)
  assert.doesNotMatch(out, /Kelembapan/)
  assert.doesNotMatch(out, /Angin/)
  assert.doesNotMatch(out, /Prakiraan/)
  assert.doesNotMatch(out, /Sumber/)
})

test('formatCuaca tahan terhadap result kosong', () => {
  const out = formatCuaca({})
  assert.match(out, /Cuaca/)
  assert.doesNotMatch(out, /undefined/)
})

/* ================================================================
 *  fetchCuaca — envelope {status, result}
 * ================================================================ */

test('fetchCuaca mengembalikan result dan memanggil /internet/cuaca', async () => {
  const urls = []
  const result = await fetchCuaca('Jakarta', fakeFetch(ENVELOPE_JAKARTA, { urls }))
  assert.equal(result.location.city, 'Kebonsirih')
  assert.equal(urls.length, 1)
  assert.match(urls[0], /\/internet\/cuaca/)
  assert.match(urls[0], /city=Jakarta/)
})

test('fetchCuaca menolak kota yang tidak ditemukan (status false)', async () => {
  await assert.rejects(
    () => fetchCuaca('KotaTidakAda', fakeFetch({ status: false, msg: 'not found' })),
    /Tidak bisa mengambil cuaca untuk \*KotaTidakAda\*/
  )
})

test('fetchCuaca menolak result kosong', async () => {
  await assert.rejects(
    () => fetchCuaca('Jakarta', fakeFetch({ status: true })),
    /Tidak bisa mengambil cuaca/
  )
})

test('fetchCuaca memberi pesan jelas saat jaringan gagal', async () => {
  const failing = async () => { throw new Error('ECONNREFUSED') }
  await assert.rejects(
    () => fetchCuaca('Jakarta', failing),
    /Gagal mengambil cuaca/
  )
})

test('fetchCuaca memberi pesan jelas saat respons bukan JSON', async () => {
  const badJson = async () => ({ ok: true, json: async () => { throw new Error('bad json') } })
  await assert.rejects(
    () => fetchCuaca('Jakarta', badJson),
    /Gagal mengambil cuaca/
  )
})

/* ================================================================
 *  Handler — end-to-end dengan node-fetch di-mock
 * ================================================================ */

function loadHandlerWithFetch(fake) {
  const fetchPath = require.resolve('node-fetch')
  const orig = require.cache[fetchPath]
  require.cache[fetchPath] = { id: fetchPath, filename: fetchPath, loaded: true, exports: fake }
  delete require.cache[require.resolve('../plugins/tools/cuaca')]
  const h = require('../plugins/tools/cuaca')
  if (orig) require.cache[fetchPath] = orig
  else delete require.cache[fetchPath]
  return h
}

function fakeMessage(text) {
  const replies = []
  const m = {
    reply: (msg) => { replies.push(msg); return msg },
    chat: '1@s.whatsapp.net',
    sender: '6281234567890@s.whatsapp.net',
  }
  return { m, replies }
}

test('handler .cuaca membalas cuaca kota yang diminta', async () => {
  const urls = []
  const h = loadHandlerWithFetch(fakeFetch(ENVELOPE_JAKARTA, { urls }))
  const { m, replies } = fakeMessage()
  await h(m, { conn: {}, text: 'Jakarta', usedPrefix: '.', command: 'cuaca' })
  assert.equal(replies.length, 1)
  assert.match(replies[0], /Kebonsirih/)
  assert.match(replies[0], /30°C/)
  assert.match(urls[0], /city=Jakarta/)
})

test('handler menolak kota kosong dengan contoh pakai', async () => {
  const h = loadHandlerWithFetch(fakeFetch(ENVELOPE_JAKARTA))
  const { m } = fakeMessage()
  await assert.rejects(
    () => h(m, { conn: {}, text: '', usedPrefix: '.', command: 'cuaca' }),
    /Jakarta/
  )
  await assert.rejects(
    () => h(m, { conn: {}, text: '   ', usedPrefix: '.', command: 'cuaca' }),
    /Mau cek cuaca kota apa/
  )
})

test('handler membalas pesan jelas saat API gagal', async () => {
  const failing = async () => { throw new Error('ECONNREFUSED') }
  const h = loadHandlerWithFetch(failing)
  const { m } = fakeMessage()
  await assert.rejects(
    () => h(m, { conn: {}, text: 'Jakarta', usedPrefix: '.', command: 'cuaca' }),
    /Gagal mengambil cuaca/
  )
})

test('handler membalas pesan jelas saat kota tidak ditemukan', async () => {
  const h = loadHandlerWithFetch(fakeFetch({ status: false, msg: 'not found' }))
  const { m } = fakeMessage()
  await assert.rejects(
    () => h(m, { conn: {}, text: 'KotaTidakAda', usedPrefix: '.', command: 'cuaca' }),
    /Tidak bisa mengambil cuaca untuk \*KotaTidakAda\*/
  )
})

/* ================================================================
 *  Metadata plugin
 * ================================================================ */

test('metadata .cuaca: tags internet, limit, alias cuaca/weather', () => {
  assert.deepEqual(handler.tags, ['internet'])
  assert.equal(handler.limit, true)
  assert.ok(handler.command.test('cuaca'))
  assert.ok(handler.command.test('weather'))
  assert.ok(handler.command.test('CUACA'))
  assert.equal(handler.command.test('cuacaa'), false)
  assert.match(handler.help[0], /cuaca <kota>/)
})
