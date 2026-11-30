// tests/migrasi-ryo.test.js — migrasi RYO-YAMADA-MD (batch 151 file).
// 142 file pindah utuh ESM -> CJS ke plugins/<kategori>/ (kategori sama seperti sumber;
// kategori baru: anime, audio, quotes, quran, sound, stalk, voice) + 5 lib scrape ke
// lib/api/scrapers/ (uguu, videy, sfile, youtube, pinterest). 2 file DIGABUNG ke plugin
// lokal yang fungsinya sama (aturan gabung user 2026-11-30): rpg/ceklevel.js -> xp/ceklevel.js
// (alias ceklvl), tools/toptv.js -> tools/tools-toptv.js (alias tovideonote/topvn/tovi).
// 2 lib RYO TIDAK dipindah: lib/core/sticker.js (shim ke lib/sticker.js lokal) dan
// lib/core/levelling.js (matematika sama dengan lib/levelling.js lokal) — import di
// plugin yang dipindah dipetakan ke lib lokal. Per file: require OK, handler berupa fungsi,
// command + tags/help sama seperti sumber (+ buah.js: tags/help ditambah, sumber tanpa keduanya).
// + tes perilaku mock untuk file yang bisa diuji tanpa jaringan / WA live.
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// [relatif thd plugins/, tags sumber, punya command, punya help]
const FILES = [
  ['ai/algolia.js', ['ai'], true, true],
  ['ai/clara.js', ['ai'], true, true],
  ['ai/feelbetter.js', ['ai'], true, true],
  ['ai/text2img.js', ['ai'], true, true],
  ['anime/anilist.js', ['anime'], true, true],
  ['anime/animequotes.js', ['anime'], true, true],
  ['anime/bluearchive.js', ['anime', 'random'], true, true],
  ['anime/komiku.js', ['anime'], true, true],
  ['anime/pap.js', ['anime'], true, true],
  ['anime/random.js', ['anime'], true, true],
  ['anime/story-anime.js', ['anime'], true, true],
  ['anime/yande.js', ['anime'], true, true],
  ['audio/effect.js', ['audio'], true, true],
  ['audio/zeta.js', ['audio'], true, true],
  ['downloader/aio2.js', ['downloader'], true, true],
  ['downloader/capcut.js', ['downloader'], true, true],
  ['downloader/pindl.js', ['downloader'], true, true],
  ['downloader/sfile.js', ['downloader'], true, true],
  ['downloader/videy.js', ['downloader'], true, true],
  ['downloader/ytmp3v3.js', ['downloader'], true, true],
  ['downloader/ytmp4.js', ['downloader'], true, true],
  ['downloader/ytmp4v3.js', ['downloader'], true, true],
  ['fun/benarkah.js', ['fun'], true, true],
  ['fun/cekfemboy.js', ['fun'], true, true],
  ['fun/cekjomok.js', ['fun'], true, true],
  ['fun/cekmemek.js', ['fun'], true, true],
  ['fun/cektt.js', ['fun'], true, true],
  ['fun/dimanakah.js', ['fun'], true, true],
  ['fun/funcek.js', ['fun'], true, true],
  ['fun/kematian.js', ['fun'], true, true],
  ['fun/kerangajaib.js', ['fun'], true, true],
  ['fun/lupakan.js', ['fun'], true, true],
  ['fun/moveon.js', ['fun'], true, true],
  ['fun/seberapagila.js', ['fun'], true, true],
  ['fun/sipaling2.js', ['fun'], true, true],
  ['fun/suratcinta.js', ['fun'], true, true],
  ['fun/tafsirmimpi.js', ['fun'], true, true],
  ['fun/tebakumur.js', ['fun'], true, true],
  ['fun/tool-morse.js', ['fun', 'tools'], true, true],
  ['game/perangsarung.js', ['game'], true, true],
  ['game/truthordare.js', ['game'], true, true],
  ['group/opentime.js', ['group'], true, true],
  ['group/pinpesan.js', ['group'], true, true],
  ['group/setintro.js', ['group'], true, true],
  ['group/tagadmin.js', ['group'], true, true],
  ['info/bmkggempa.js', ['info'], true, true],
  ['info/rpg-misi.js', ['info'], true, true],
  ['info/tqto.js', ['info'], true, true],
  ['internet/github-trend.js', ['internet'], true, true],
  ['internet/roblox.js', ['internet'], true, true],
  ['internet/telegramch.js', ['internet'], true, true],
  ['internet/uhdpaper.js', ['internet'], true, true],
  ['internet/wallsearch.js', ['internet'], true, true],
  ['internet/wordltime.js', ['internet'], true, true],
  ['maker/afinitasml.js', ['maker'], true, true],
  ['maker/bratspongebob.js', ['maker', 'sticker'], true, true],
  ['maker/derydnta.js', ['maker'], true, true],
  ['maker/ephoto.js', ['maker'], true, true],
  ['maker/fakedev.js', ['maker'], true, true],
  ['maker/fakediscoard.js', ['maker'], true, true],
  ['maker/fakeff.js', ['maker'], true, true],
  ['maker/fakeml.js', ['maker'], true, true],
  ['maker/ffduo.js', ['maker'], true, true],
  ['maker/iqcpink.js', ['maker'], true, true],
  ['maker/mlduo.js', ['maker'], true, true],
  ['maker/sertifikatcinta.js', ['maker', 'fun'], true, true],
  ['maker/sertifikatlemot.js', ['maker'], true, true],
  ['maker/spotifycard.js', ['maker'], true, true],
  ['maker/sticker-brat2.js', ['maker'], true, true],
  ['maker/ttdm.js', ['maker'], true, true],
  ['maker/ttqc.js', ['maker'], true, true],
  ['owner/addlimit.js', ['owner'], true, true],
  ['owner/banchat2.js', ['owner'], true, true],
  ['owner/cariplugin.js', ['owner'], true, true],
  ['owner/leavegc.js', ['owner'], true, true],
  ['owner/listpc.js', ['owner'], true, true],
  ['owner/pluginbaru.js', ['owner'], true, true],
  ['owner/setppbot.js', ['owner'], true, true],
  ['owner/tagall.js', ['owner'], true, true],
  ['owner/unbanchat2.js', ['owner'], true, true],
  ['quotes/bacot.js', ['quotes'], true, true],
  ['quotes/islam.js', ['quotes'], true, true],
  ['quotes/pantun2.js', ['quotes'], true, true],
  ['quran/ayat-kursi.js', ['quran'], true, true],
  ['quran/islam-kisahnabi.js', ['quran'], true, true],
  ['random/memespongbob.js', ['random'], true, true],
  ['random/stiker-nekopack.js', ['random'], true, true],
  ['rpg/airdrop.js', ['rpg'], true, true],
  ['rpg/akuntt.js', ['rpg'], true, true],
  ['rpg/berkebun.js', ['rpg'], true, true],
  ['rpg/bossbattle.js', ['rpg'], true, true],
  ['rpg/buah.js', ['rpg'], true, true],
  ['rpg/cafe.js', ['rpg'], true, true],
  ['rpg/createakunyt.js', ['rpg'], true, true],
  ['rpg/creatett.js', ['rpg'], true, true],
  ['rpg/freelimit.js', ['rpg'], true, true],
  ['rpg/jual.js', ['rpg'], true, true],
  ['rpg/livett.js', ['rpg'], true, true],
  ['rpg/marketplace.js', ['rpg'], true, true],
  ['rpg/minecraftbattle.js', ['rpg'], true, true],
  ['rpg/pointxp.js', ['rpg'], true, true],
  ['rpg/resetbansos.js', ['rpg'], true, true],
  ['rpg/roket.js', ['rpg'], true, true],
  ['rpg/survival.js', ['rpg', 'game'], true, true],
  ['rpg/taxy.js', ['rpg'], true, true],
  ['rpg/upgrade.js', ['rpg'], true, true],
  ['search/amfinder.js', ['search', 'downloader'], true, true],
  ['search/npmjs.js', ['search'], true, true],
  ['search/pinterest2.js', ['search'], true, true],
  ['search/soundmeme.js', ['search', 'fun'], true, true],
  ['search/yts.js', ['search'], true, true],
  ['sound/mangkane.js', ['sound'], true, true],
  ['stalk/cekdmganda.js', ['stalk'], true, true],
  ['stalk/github.js', ['tools'], true, true],
  ['stalk/threadsstalk.js', ['stalk'], true, true],
  ['sticker/brathd.js', ['sticker'], true, true],
  ['sticker/bratimg.js', ['sticker'], true, true],
  ['sticker/emojimix.js', ['sticker'], true, true],
  ['sticker/tiktoksticker.js', ['sticker', 'downloader'], true, true],
  ['tools/ascii.js', ['tools'], true, true],
  ['tools/breach.js', ['tools'], true, true],
  ['tools/catbox.js', ['tools'], true, true],
  ['tools/cekhost.js', ['tools'], true, true],
  ['tools/cekidch.js', ['tools'], true, true],
  ['tools/cekresi.js', ['tools'], true, true],
  ['tools/copynum.js', ['tools'], true, true],
  ['tools/ekspedisilist.js', ['tools'], true, true],
  ['tools/encode.js', ['tools'], true, true],
  ['tools/gh.js', ['tools'], true, true],
  ['tools/ip.js', ['tools'], true, true],
  ['tools/jadwaltv.js', ['tools'], true, true],
  ['tools/nik.js', ['tools'], true, true],
  ['tools/npmshield.js', ['tools'], true, true],
  ['tools/pymodules.js', ['tools'], true, true],
  ['tools/randomname.js', ['tools'], true, true],
  ['tools/searchgist.js', ['tools'], true, true],
  ['tools/toesm-tocjs.js', ['tools'], true, true],
  ['tools/tourl.js', ['tools'], true, true],
  ['tools/uguu.js', ['tools'], true, true],
  ['tools/upvidey.js', ['tools'], true, true],
  ['tools/vgist.js', ['tools'], true, true],
  ['voice/vn.js', ['voice'], true, true],
]

for (const [rel, tags, hasCommand, hasHelp] of FILES) {
  test(`ryo ${rel}: require + metadata`, () => {
    const handler = require(path.join(__dirname, '..', 'plugins', ...rel.split('/')))
    assert.equal(typeof handler, 'function', `${rel} bukan fungsi`)
    if (hasCommand) {
      assert.ok(handler.command !== undefined && handler.command !== null, `${rel} tanpa command`)
      const c = handler.command
      assert.ok(
        typeof c === 'string' || c instanceof RegExp || Array.isArray(c),
        `${rel} command bertipe aneh: ${typeof c}`
      )
    }
    assert.deepEqual(handler.tags || [], tags, `${rel} tags berubah`)
    if (hasHelp) {
      assert.ok(handler.help !== undefined && handler.help !== null, `${rel} tanpa help`)
    }
  })

  test(`ryo ${rel}: hasil konversi CJS`, () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'plugins', ...rel.split('/')), 'utf8')
    assert.doesNotMatch(src, /^import .* from /m, `${rel} masih ada import ESM`)
    assert.doesNotMatch(src, /export default handler/, `${rel} masih ada export default`)
    assert.doesNotMatch(src, /import\.meta/, `${rel} masih ada import.meta`)
    assert.match(src, /module\.exports = handler/, `${rel} tanpa module.exports`)
  })
}

test('ryo lib scrape: require + exports', () => {
  const uguu = require(path.join(__dirname, '..', 'lib', 'api', 'scrapers', 'uguu.js'))
  assert.equal(typeof uguu, 'function')
  assert.equal(typeof uguu.uguu, 'function')
  const videy = require(path.join(__dirname, '..', 'lib', 'api', 'scrapers', 'videy.js'))
  assert.equal(typeof videy, 'function')
  assert.equal(typeof videy.uploadVidey, 'function')
  const sfile = require(path.join(__dirname, '..', 'lib', 'api', 'scrapers', 'sfile.js'))
  assert.equal(typeof sfile.sfileSearch, 'function')
  assert.equal(typeof sfile.sfileDownload, 'function')
  const yt = require(path.join(__dirname, '..', 'lib', 'api', 'scrapers', 'youtube.js'))
  assert.equal(typeof yt, 'function')
  assert.equal(typeof yt.saveTube, 'function')
  assert.equal(typeof yt.getCdn, 'function')
  const pin = require(path.join(__dirname, '..', 'lib', 'api', 'scrapers', 'pinterest.js'))
  assert.equal(typeof pin.search, 'function')
  assert.equal(typeof pin.pinterestSearch, 'function')
  assert.equal(typeof pin.PinterestScraper, 'function')
})

test('ryo gabung: xp/ceklevel.js punya alias ceklvl', () => {
  const h = require(path.join(__dirname, '..', 'plugins', 'xp', 'ceklevel.js'))
  assert.match('ceklvl', h.command)
  assert.ok(h.help.includes('ceklvl'))
})

test('ryo gabung: tools/tools-toptv.js punya alias tovideonote/topvn/tovi', () => {
  const h = require(path.join(__dirname, '..', 'plugins', 'tools', 'tools-toptv.js'))
  assert.match('tovideonote', h.command)
  assert.match('topvn', h.command)
  assert.match('tovi', h.command)
})

test('ryo: tidak ada sisa .js aktif di plugins-foreign/RYO-YAMADA-MD/', () => {
  const base = path.join(__dirname, '..', 'plugins-foreign', 'RYO-YAMADA-MD')
  let sisa = []
  if (fs.existsSync(base)) {
    const walk = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name)
        if (e.isDirectory()) walk(p)
        else if (e.name.endsWith('.js') && !e.name.includes('.bak.')) sisa.push(path.relative(base, p))
      }
    }
    walk(base)
  }
  assert.deepEqual(sisa, [])
})

// ---- tes perilaku mock (tanpa jaringan / WA live) ----
function mockM(over = {}) {
  const replies = []
  const m = {
    sender: '6281234567890@s.whatsapp.net',
    chat: '6281234567890@s.whatsapp.net',
    key: { id: 'mock' },
    reply: async (...a) => { replies.push(a); return a[0] },
    ...over,
  }
  m._replies = replies
  return m
}

test('ryo perilaku: tool-morse demorse "•••• • •–•• •–•• –––" -> hello', async () => {
  const h = require(path.join(__dirname, '..', 'plugins', 'fun', 'tool-morse.js'))
  const m = mockM()
  await h(m, { text: '•••• • •–•• •–•• –––', command: 'demorse', usedPrefix: '.' })
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0][0]), /h e l l o/)
})

test('ryo perilaku: tools/encode "halo" -> aGFsbw==', async () => {
  const h = require(path.join(__dirname, '..', 'plugins', 'tools', 'encode.js'))
  const m = mockM()
  await h(m, { text: 'halo', args: ['halo'], command: 'encode' })
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0][0]), /aGFsbw==/)
})

test('ryo perilaku: tools/toesm-tocjs mengubah require -> import', async () => {
  const h = require(path.join(__dirname, '..', 'plugins', 'tools', 'toesm-tocjs.js'))
  const m = mockM({ quoted: { text: "const x = require('fs')" } })
  await h(m, { command: 'toesm' })
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0][0]), /import x from "fs"/)
})

test('ryo perilaku: rpg/buah.js membalas gudang buah', async () => {
  global.db = { data: { users: { '6281234567890@s.whatsapp.net': { pisang: 5, anggur: 0, mangga: 2, jeruk: 0, apel: 1 } } } }
  const h = require(path.join(__dirname, '..', 'plugins', 'rpg', 'buah.js'))
  const m = mockM()
  await h(m, { conn: {} })
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0][0]), /Pisang/)
})

test('ryo perilaku: xp/ceklevel.js gabung menjawab .ceklvl', async () => {
  global.db = { data: { users: { '6281234567890@s.whatsapp.net': { exp: 100, level: 5, name: 'Tes' } } } }
  global.multiplier = 1
  const h = require(path.join(__dirname, '..', 'plugins', 'xp', 'ceklevel.js'))
  assert.match('ceklvl', h.command)
  const m = mockM()
  await h(m, { usedPrefix: '.' })
  assert.equal(m._replies.length, 1)
  assert.match(String(m._replies[0][0]), /Lv\.5/)
})
