const test = require('node:test')
const assert = require('node:assert/strict')
const { parseDirectPage, extractPlayAddr, parseTikTokUrl, TIKWM_ATTEMPTS, TIKWM_TIMEOUT_MS, TIKLO_TIMEOUT_MS, DIRECT_TIMEOUT_MS } = require('../lib/api/scrapers/tiktok')
const { parseFacebookUrl, extractPlayableUrl, extractMeta } = require('../lib/api/scrapers/facebook')
const { parseTwitterUrl, normalizeTweet, bestMp4 } = require('../lib/api/scrapers/twitter')
const { parseLineUrl, parseLinePage } = require('../lib/api/scrapers/linesticker')
const tebakgambar = require('../lib/api/data/tebakgambar')
const { QUERIES } = require('../lib/api/data/tebaklagu')
const { cleanTitle } = require('../lib/api/routes/tebaklagu')
const { emojiToCodepoints, twemojiUrl, TYPES } = require('../lib/api/routes/emojitopng')
const { computeJodoh } = require('../lib/api/routes/primbonjodoh')
const { renderTahta } = require('../lib/api/routes/tahta')
const { renderNulis } = require('../lib/api/routes/magernulis')
const { createApp } = require('../lib/api/server')

/* ---------- TikTok: timeout tegas + scrape langsung ---------- */

test('tiktok: timeout per sumber tegas (tidak lagi 25 detik x retry)', () => {
  assert.equal(TIKWM_ATTEMPTS, 2)
  assert.equal(TIKWM_TIMEOUT_MS, 8000)
  assert.equal(TIKLO_TIMEOUT_MS, 8000)
  assert.equal(DIRECT_TIMEOUT_MS, 12000)
  // Total terburuk 2*8 + 8 + 12 = 36 detik, bukan 90+ detik.
  assert.ok(2 * TIKWM_TIMEOUT_MS + TIKLO_TIMEOUT_MS + DIRECT_TIMEOUT_MS <= 40000)
})

const TT_HTML = (item) => `<html><head></head><body><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { 'webapp.video-detail': { itemInfo: { itemStruct: item } } } })}</script></body></html>`

test('tiktok parseDirectPage: video dari JSON __UNIVERSAL_DATA__', () => {
  const out = parseDirectPage(TT_HTML({
    id: '7106594312292453675',
    desc: 'how many frogs?',
    author: { uniqueId: 'tiktok', nickname: 'TikTok' },
    video: { playAddr: 'https://v16.tiktok.com/video.mp4', cover: 'https://cdn/cover.jpg', duration: 24 },
  }))
  assert.equal(out.type, 'video')
  assert.equal(out.id, '7106594312292453675')
  assert.equal(out.video, 'https://v16.tiktok.com/video.mp4')
  assert.equal(out.author, 'TikTok')
  assert.equal(out.duration, 24)
  assert.equal(out.cover, 'https://cdn/cover.jpg')
})

test('tiktok parseDirectPage: postingan foto dari imagePost', () => {
  const out = parseDirectPage(TT_HTML({
    id: '123',
    desc: 'foto',
    author: { uniqueId: 'user1' },
    video: {},
    imagePost: { images: [
      { imageURL: { urlList: ['https://cdn/1.jpg', 'https://cdn/1b.jpg'] } },
      { imageURL: { urlList: ['https://cdn/2.jpg'] } },
    ] },
  }))
  assert.equal(out.type, 'photos')
  assert.deepEqual(out.images, ['https://cdn/1.jpg', 'https://cdn/2.jpg'])
  assert.equal(out.cover, 'https://cdn/1.jpg')
})

test('tiktok parseDirectPage: fallback regex playAddr + null bila kosong', () => {
  assert.equal(extractPlayAddr('"playAddr":"https:\\/\\/v16.tiktok.com\\/x.mp4"'), 'https://v16.tiktok.com/x.mp4')
  const out = parseDirectPage('<html><body>"playAddr":"https:\\/\\/v16.tiktok.com\\/x.mp4","uniqueId":"u1"</body></html>')
  assert.equal(out.type, 'video')
  assert.equal(out.video, 'https://v16.tiktok.com/x.mp4')
  assert.equal(parseDirectPage('<html><body>tidak ada data</body></html>'), null)
  assert.equal(parseDirectPage(''), null)
})

test('tiktok parseTikTokUrl tetap menerima bentuk umum', () => {
  assert.equal(parseTikTokUrl('https://www.tiktok.com/@tiktok/video/7106594312292453675'), 'https://www.tiktok.com/@tiktok/video/7106594312292453675')
  assert.throws(() => parseTikTokUrl('https://example.com/x'), /tidak valid/)
})

/* ---------- Facebook ---------- */

test('facebook: parse + extract playable_url (SD/HD) + meta', () => {
  assert.equal(parseFacebookUrl('https://www.facebook.com/NASA/videos/10155497958441772/'), 'https://www.facebook.com/NASA/videos/10155497958441772/')
  assert.equal(parseFacebookUrl('https://fb.watch/abc123/'), 'https://fb.watch/abc123/')
  assert.throws(() => parseFacebookUrl('https://www.youtube.com/watch?v=x'), /tidak valid/)
  const html = '{"playable_url":"https:\\/\\/video.xx.fbcdn.net\\/v\\/sd.mp4","playable_url_quality_hd":"https:\\/\\/video.xx.fbcdn.net\\/v\\/hd.mp4"}<meta property="og:title" content="Video NASA"><meta property="og:description" content="Deskripsi video">'
  const urls = extractPlayableUrl(html)
  assert.equal(urls.sd, 'https://video.xx.fbcdn.net/v/sd.mp4')
  assert.equal(urls.hd, 'https://video.xx.fbcdn.net/v/hd.mp4')
  assert.deepEqual(extractPlayableUrl('<html>login page, no video</html>'), { sd: '', hd: '' })
  const meta = extractMeta(html)
  assert.equal(meta.title, 'Video NASA')
  assert.equal(meta.description, 'Deskripsi video')
})

/* ---------- Twitter/X ---------- */

test('twitter: parse + normalize fxtwitter (mp4 bitrate tertinggi, foto)', () => {
  assert.deepEqual(parseTwitterUrl('https://x.com/NASA/status/2043428406407123203'), { user: 'NASA', id: '2043428406407123203', url: 'https://x.com/NASA/status/2043428406407123203' })
  assert.equal(parseTwitterUrl('https://twitter.com/a/status/1').url, 'https://x.com/a/status/1')
  assert.throws(() => parseTwitterUrl('https://x.com/NASA'), /tidak valid/)
  assert.equal(bestMp4([
    { container: 'mp4', bitrate: 256000, url: 'https://cdn/low.mp4' },
    { container: 'm3u8', url: 'https://cdn/x.m3u8' },
    { container: 'mp4', bitrate: 2176000, url: 'https://cdn/high.mp4' },
  ]), 'https://cdn/high.mp4')
  const out = normalizeTweet({
    code: 200,
    tweet: {
      id: '1', text: 'Halo', created_at: 'Sun Nov 30 2026',
      author: { name: 'NASA', screen_name: 'NASA', url: 'https://x.com/NASA' },
      media: { all: [
        { type: 'video', url: 'https://cdn/v.mp4', thumbnail_url: 'https://cdn/t.jpg', duration: 10, formats: [{ container: 'mp4', bitrate: 100, url: 'https://cdn/v.mp4' }] },
        { type: 'photo', url: 'https://cdn/p.jpg' },
      ] },
    },
  })
  assert.equal(out.author, 'NASA')
  assert.equal(out.media.length, 2)
  assert.equal(out.media[0].type, 'video')
  assert.equal(out.media[1].type, 'photo')
  assert.equal(normalizeTweet({}), null)
  assert.equal(normalizeTweet({ code: 404 }), null)
})

/* ---------- LINE sticker ---------- */

test('linesticker: parse URL + halaman produk', () => {
  assert.deepEqual(parseLineUrl('https://store.line.me/stickershop/product/8149770'), { id: '8149770', url: 'https://store.line.me/stickershop/product/8149770' })
  assert.throws(() => parseLineUrl('https://store.line.me/stickershop/product/abc'), /tidak valid/)
  const html = '<title>Menhera-kun.4 animation – LINE stickers | LINE STORE</title>'
    + '<li data-preview=\'{ &quot;type&quot; : &quot;animation&quot;, &quot;id&quot; : &quot;8149770&quot;, &quot;staticUrl&quot; : &quot;https://stickershop.line-scdn.net/stickershop/v1/product/8149770/LINEStorePC/main.png?v=1&quot; }\'>'
    + '<li class="mdCMN09Li FnStickerPreviewItem animation-sticker" data-preview=\'{ &quot;type&quot; : &quot;animation&quot;, &quot;id&quot; : &quot;1&quot;, &quot;staticUrl&quot; : &quot;https://stickershop.line-scdn.net/stickershop/v1/sticker/1/iPhone/sticker@2x.png?v=1&quot; }\'>'
    + '<li data-preview=\'{ &quot;type&quot; : &quot;static&quot;, &quot;id&quot; : &quot;2&quot;, &quot;staticUrl&quot; : &quot;https://stickershop.line-scdn.net/stickershop/v1/sticker/2/iPhone/sticker@2x.png?v=1&quot; }\'>'
  const out = parseLinePage(html)
  assert.equal(out.title, 'Menhera-kun.4 animation')
  assert.equal(out.animated, true)
  assert.equal(out.stickers.length, 2)
  assert.ok(out.stickers[0].includes('sticker/1/'))
  assert.ok(out.stickers.every((u) => u.includes('/sticker/')), 'sampul paket (main.png) harus dibuang')
  assert.equal(parseLinePage('<html><title>Kosong</title></html>'), null)
})

/* ---------- Tebak gambar / tebak lagu ---------- */

test('tebakgambar: bank 30 soal lengkap', () => {
  assert.equal(tebakgambar.bank.length, 30)
  for (const item of tebakgambar.bank) {
    assert.ok(/^https:\/\//.test(item.img), item.img)
    assert.ok(item.jawaban.length >= 3)
    assert.ok(item.deskripsi.length > 0)
  }
  const item = tebakgambar.pick()
  assert.ok(item.img && item.jawaban && item.deskripsi)
})

test('tebaklagu: bank query + cleanTitle', () => {
  assert.ok(QUERIES.length >= 20)
  assert.equal(cleanTitle('Coldplay - Yellow (Official Video)', 'Coldplay'), 'Yellow')
  assert.equal(cleanTitle('Yellow (Official Music Video)', 'Coldplay'), 'Yellow')
  assert.equal(cleanTitle('Semua Tentang Kita (Lyrics)', 'Peterpan'), 'Semua Tentang Kita')
  assert.equal(cleanTitle('Judul Lagu - Official Audio', 'Artis'), 'Judul Lagu')
  assert.equal(cleanTitle('Yellow', 'Coldplay'), 'Yellow')
  assert.equal(cleanTitle('DEWA 19 - Kangen', 'Yuli@N', 'Dewa 19 Kangen'), 'Kangen')
  assert.equal(cleanTitle('Peterpan - Semua Tentang Kita', 'x', 'Peterpan Semua Tentang Kita'), 'Semua Tentang Kita')
})

/* ---------- Emoji, primbon, canvas ---------- */

test('emojitopng: codepoint Twemoji', () => {
  assert.equal(emojiToCodepoints('😎'), '1f60e')
  assert.equal(emojiToCodepoints('❤️'), '2764')
  assert.equal(emojiToCodepoints('👍🏽'), '1f44d-1f3fd')
  assert.equal(twemojiUrl('😎'), 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f60e.png')
  assert.ok(TYPES.includes('whatsapp'))
  assert.equal(TYPES.length, 17)
})

test('primbonjodoh: deterministik, skor 0-100, field lengkap', () => {
  const a = computeJodoh('Arif', 'Dinda')
  const b = computeJodoh('Arif', 'Dinda')
  assert.deepEqual(a, b)
  assert.ok(a.skor >= 0 && a.skor <= 100)
  assert.equal(a.nama1, 'Arif')
  assert.equal(a.nama2, 'Dinda')
  assert.ok(a.thumb.startsWith('https://picsum.photos/seed/'))
  assert.ok(a.positif.length > 20 && a.negatif.length > 20)
  assert.notEqual(computeJodoh('Arif', 'Dinda').skor, computeJodoh('Budi', 'Sari').skor)
})

test('canvas lokal: tahta + magernulis menghasilkan PNG valid', () => {
  const tahta = renderTahta('Harta Tahta')
  assert.equal(tahta[0], 0x89)
  assert.equal(tahta[1], 0x50) // 'P'
  assert.equal(tahta[2], 0x4e) // 'N'
  assert.equal(tahta[3], 0x47) // 'G'
  assert.ok(tahta.length > 1000)
  const nulis = renderNulis({ text: 'Selamat pagi dunia', nama: 'Udin', kelas: '1A' })
  assert.equal(nulis[0], 0x89)
  assert.ok(nulis.length > 1000)
})

/* ---------- Integrasi route lewat createApp (tanpa jaringan luar) ---------- */

test('route lokal fase 3 terdaftar dan menjawab', async () => {
  const app = createApp()
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    // tebakgambar
    let res = await fetch(`${base}/api/kuis/tebakgambar`)
    assert.equal(res.status, 200)
    let json = await res.json()
    assert.equal(json.status, true)
    assert.ok(json.result.images && json.result.jawaban && json.result.deskripsi)

    // unsplash
    res = await fetch(`${base}/api/unsplash?q=kucing`)
    assert.equal(res.status, 200)
    json = await res.json()
    assert.equal(json.status, true)
    assert.equal(json.result.length, 5)
    assert.ok(json.result[0].img_hd.includes('picsum.photos'))
    res = await fetch(`${base}/api/unsplash`)
    assert.equal(res.status, 400)

    // primbonjodoh
    res = await fetch(`${base}/api/primbonjodoh?nama1=Arif&nama2=Dinda`)
    assert.equal(res.status, 200)
    json = await res.json()
    assert.equal(json.result.nama1, 'Arif')
    assert.ok(json.result.thumb && json.result.positif && json.result.negatif)
    res = await fetch(`${base}/api/primbonjodoh?nama1=Arif`)
    assert.equal(res.status, 400)

    // tahta + magernulis mengembalikan PNG
    res = await fetch(`${base}/tahta?text=Harta%20Tahta`)
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type'), /image\/png/)
    assert.ok((await res.arrayBuffer()).byteLength > 1000)
    res = await fetch(`${base}/magernulis?text=halo&nama=Udin&kelas=1A`)
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type'), /image\/png/)
    assert.ok((await res.arrayBuffer()).byteLength > 1000)
    res = await fetch(`${base}/magernulis3?text=halo`)
    assert.equal(res.status, 200)

    // validasi parameter route downloader
    res = await fetch(`${base}/dl/fb?url=https://example.com/x`)
    assert.equal(res.status, 400)
    res = await fetch(`${base}/dl/twitter?url=https://example.com/x`)
    assert.equal(res.status, 400)
    res = await fetch(`${base}/sticker/stickerline?url=https://example.com/x`)
    assert.equal(res.status, 400)
    res = await fetch(`${base}/sticker/emojitopng`)
    assert.equal(res.status, 400)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
