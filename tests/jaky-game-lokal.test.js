/**
 * Tes mock keputusan premium Jaky (2026-11-30) bagian A: game versi lokal.
 *
 * - Bank soal lokal di lib/api/data/games.js minimal 30 soal per game,
 *   tebakgambar 30 soal, tebaklagu 30 kata kunci (tanpa salinan API Jaky).
 * - Route lokal /game/* + /api/kuis/tebakgambar menjawab bentuk yang
 *   diharapkan plugin (dicek lewat createApp di port ephemeral, tanpa
 *   jaringan luar — /game/tebaklagu sengaja TIDAK dipanggil di sini karena
 *   route-nya mencari lagu di SoundCloud).
 * - Ketujuh plugin game require OK, regex command cocok, dan sumbernya
 *   tidak lagi mengarah ke host Jaky (xteam/zahir di config.js adalah
 *   alias API lokal 127.0.0.1, route lokal terdaftar sebelum jaky).
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

const banks = require('../lib/api/data/games')
const tebakgambar = require('../lib/api/data/tebakgambar')
const { QUERIES } = require('../lib/api/data/tebaklagu')
const { cleanTitle } = require('../lib/api/routes/tebaklagu')
const { createApp } = require('../lib/api/server')

const GAME_PLUGINS = [
  ['asahotak', ['asahotak', 'asa']],
  ['family100', ['family100', 'fam']],
  ['siapakahaku', ['siapakahaku', 'si', 'sia']],
  ['tebakkata', ['tebakkata', 'tta']],
  ['tebakgambar', ['tebakgambar', 'tar']],
  ['tebaklagu', ['tebaklagu', 'teu']],
  ['guessimage', ['guessimage', 'gue']],
]

test('bank asahotak/tebakkata/siapakahaku minimal 30 soal, soal + jawaban unik', () => {
  for (const name of ['asahotak', 'tebakkata', 'siapakahaku']) {
    const bank = banks[name]
    assert.ok(Array.isArray(bank), `${name} harus array`)
    assert.ok(bank.length >= 30, `${name} hanya ${bank.length} soal (< 30)`)
    for (const [soal, jawaban] of bank) {
      assert.equal(typeof soal, 'string', `${name}: soal harus string`)
      assert.equal(typeof jawaban, 'string', `${name}: jawaban harus string`)
      assert.ok(soal.trim().length > 0 && jawaban.trim().length > 0, `${name}: soal/jawaban kosong`)
    }
    assert.equal(new Set(bank.map(([s]) => s)).size, bank.length, `${name}: ada soal duplikat`)
    assert.equal(new Set(bank.map(([, j]) => j)).size, bank.length, `${name}: ada jawaban duplikat`)
    const q = banks.question(bank)
    assert.equal(typeof q.soal, 'string')
    assert.equal(typeof q.jawaban, 'string')
  }
})

test('bank family100 minimal 30 soal, tiap soal 6 jawaban huruf kecil', () => {
  const seen = new Set()
  for (let i = 0; i < 500; i++) {
    const item = banks.family()
    assert.equal(typeof item.soal, 'string')
    assert.ok(Array.isArray(item.jawaban) && item.jawaban.length === 6, 'family100: jawaban harus 6')
    for (const j of item.jawaban) assert.equal(j, j.toLowerCase(), `family100: jawaban harus huruf kecil (${j})`)
    seen.add(item.soal)
  }
  assert.ok(seen.size >= 30, `family100 hanya ${seen.size} soal unik terlihat (< 30)`)
})

test('bank tebakgambar 30 soal + tebaklagu 30 kata kunci', () => {
  assert.equal(tebakgambar.bank.length, 30)
  for (const item of tebakgambar.bank) {
    assert.ok(/^https?:\/\//.test(item.img), 'tebakgambar: img harus URL')
    assert.ok(item.jawaban && item.deskripsi, 'tebakgambar: jawaban/deskripsi wajib ada')
  }
  assert.equal(QUERIES.length, 30)
  assert.equal(new Set(QUERIES).size, QUERIES.length, 'tebaklagu: ada query duplikat')
})

test('tebaklagu cleanTitle: buang (Full Album) + akhiran .mp3', () => {
  assert.equal(cleanTitle('Wali - Cari Jodoh (Full Album).mp3', 'JaVaFai', 'Wali Cari Jodoh'), 'Cari Jodoh')
  assert.equal(cleanTitle('Lagu Keren.mp3', 'uploader'), 'Lagu Keren')
  assert.equal(cleanTitle('Coldplay - Yellow (Official Video)', 'Coldplay'), 'Yellow')
})

test('route lokal /game/* + /api/kuis/tebakgambar menjawab bentuk plugin', async () => {
  const app = createApp()
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    for (const u of ['/game/asahotak', '/game/tebakkata', '/game/siapakahaku']) {
      const res = await fetch(`${base}${u}`)
      assert.equal(res.status, 200, u)
      const json = await res.json()
      assert.equal(json.status, true, u)
      assert.equal(typeof json.result.soal, 'string', u)
      assert.equal(typeof json.result.jawaban, 'string', u)
    }
    const fam = await (await fetch(`${base}/game/family100`)).json()
    assert.equal(fam.status, true)
    assert.equal(typeof fam.soal, 'string')
    assert.ok(Array.isArray(fam.jawaban) && fam.jawaban.length === 6)
    const tg = await (await fetch(`${base}/api/kuis/tebakgambar`)).json()
    assert.equal(tg.status, true)
    assert.ok(/^https?:\/\//.test(tg.result.images), 'tebakgambar: images harus URL')
    assert.equal(typeof tg.result.jawaban, 'string')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('ketujuh plugin game require OK + command cocok + tanpa host Jaky', () => {
  for (const [name, samples] of GAME_PLUGINS) {
    const file = path.join(__dirname, '..', 'plugins', 'game', `${name}.js`)
    const handler = require(file)
    assert.equal(typeof handler, 'function', `${name}: handler harus function`)
    assert.ok(handler.command instanceof RegExp, `${name}: command harus regex`)
    for (const sample of samples) {
      assert.ok(handler.command.test(sample), `${name}: command tidak cocok '${sample}'`)
    }
    assert.ok(Array.isArray(handler.tags) && handler.tags.includes('game'), `${name}: tags harus game`)
    assert.ok(handler.help && handler.help.length > 0, `${name}: help kosong`)
    const src = fs.readFileSync(file, 'utf8')
      // Komentar dokumentasi migrasi boleh menyebut nama lama; yang
      // dilarang adalah kode yang benar-benar memanggil host Jaky.
      .replace(/\/\/.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
    assert.ok(!/jaky\.dev/i.test(src), `${name}: masih menyebut jaky.dev`)
    assert.ok(!/xteam\.xyz/i.test(src), `${name}: masih menyebut xteam.xyz (upstream mati)`)
    assert.ok(!/api\.jaky/i.test(src), `${name}: masih menyebut api.jaky`)
  }
  // guessimage: bank cadangan inline 30 soal bila API lokal gagal.
  const guessSrc = fs.readFileSync(path.join(__dirname, '..', 'plugins', 'game', 'guessimage.js'), 'utf8')
  assert.ok(/FALLBACK_BANK/.test(guessSrc), 'guessimage: bank cadangan hilang')
})
