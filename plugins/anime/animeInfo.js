// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-animeInfo.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-animeInfo.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-animeInfo.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: klaster anime Rara-AI — info anime/manga (mal, carianime,
// animechar, animegenre, animemanga, animerec, animestudio, animetop),
// daftar buatan (animemoments, animevillain, otakudict), animepowerlevel,
// quotesanime, animecouple, nonton/streamanime, animenotify.
// Implementasi ditulis dari nol:
//  - Info anime/manga/karakter/genre/studio/rekomendasi/top/jadwal: AniList
//    GraphQL (graphql.anilist.co, tanpa key). api.jikan.moe & mal-scraper
//    TIDAK dipakai — Jikan tidak bisa dijangkau dari VPS (gagal DNS/timeout).
//  - Momen/villain/istilah: daftar ditulis SENDIRI dari pengetahuan umum
//    (bukan salinan daftar proprietary Rara-AI).
//  - Quotes: katanime.vercel.app (publik) + daftar kutipan sendiri sbg fallback;
//    animechan.xyz tidak bisa dijangkau dari VPS (timeout).
//  - Couple: konachan.com rating:safe (api.andaraz.com butuh key — tidak dipakai).
//  - Nonton: info AniList + tautan streaming legal (externalLinks).
// Langganan jadwal anime mengikuti pola rara-toolsA-cryptoalert.js (in-memory).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const ANILIST = 'https://graphql.anilist.co'

const config = {
  name: 'myanimelist',
  alias: ['mal', 'malsuite', 'carianim', 'carianime', 'animechar', 'animecouple', 'animegenre', 'animemanga', 'animemoments', 'animepowerlevel', 'animerec', 'animestudio', 'animetop', 'animevillain', 'otakudict', 'quotesanime', 'anime2', 'nonton', 'nontonanime', 'streamanime', 'animenotify', 'aninotify', 'mya', 'mals', 'crnm', 'cae', 'nmc', 'nmcp', 'nmg', 'nmm', 'nmmm', 'nmp', 'nmr', 'nmst', 'nmtp', 'nmvl', 'otak', 'qts', 'non', 'strm', 'nmnt', 'anin'],
  category: 'anime',
  description: 'Info anime/manga (AniList), momen & villain, kamus otaku, quotes, jadwal tayang',
  usage: '.myanimelist <judul> | .carianime <judul> | .animetop | .animegenre <genre> | .animemoments [no] | .animepowerlevel <nama> | .otakudict <istilah> | .animenotify [on|off]'
}

// Daftar momen epik (ditulis sendiri, pengetahuan umum).
const MOMENTS = [
  { no: 1, anime: 'Naruto Shippuden', momen: 'Naruto vs Pain', ket: 'Naruto pulang dari latihan Sage Mode dan melawan Pain sendirian demi Konoha.' },
  { no: 2, anime: 'One Piece', momen: 'Luffy memukul Celestial Dragon', ket: 'Luffy meninju Charloss tanpa ragu — sesuatu yang tak berani dilakukan siapa pun selama 800 tahun.' },
  { no: 3, anime: 'One Piece', momen: 'Kematian Ace di Marineford', ket: 'Ace melindungi Luffy dari magma Akainu dan pergi sambil tersenyum.' },
  { no: 4, anime: 'Attack on Titan', momen: 'Rumbling dimulai', ket: 'Eren mengaktifkan Founding Titan dan membangunkan ribuan Colossal Titan di dalam dinding.' },
  { no: 5, anime: 'Demon Slayer', momen: 'Tanjiro vs Rui', ket: 'Hinokami Kagura pertama Tanjiro melawan Lower Moon 5 — animasi ufotable yang meledak.' },
  { no: 6, anime: 'Demon Slayer: Mugen Train', momen: 'Rengoku vs Akaza', ket: 'Rengoku bertarung sampai akhir demi penumpang — "Set your heart ablaze!"' },
  { no: 7, anime: 'Jujutsu Kaisen', momen: 'Gojo vs Sukuna', ket: 'Duel Domain Expansion yang paling dinanti: Unlimited Void melawan Malevolent Shrine.' },
  { no: 8, anime: 'Death Note', momen: 'Kematian L', ket: 'Light memanipulasi Rem untuk membunuh L — konfrontasi terbesar berakhir.' },
  { no: 9, anime: 'Hunter x Hunter', momen: 'Gon vs Pitou', ket: 'Gon mengorbankan segalanya dan berubah menjadi Adult Gon demi membalas Kite.' },
  { no: 10, anime: 'Dragon Ball Z', momen: 'Gohan SSJ2 vs Cell', ket: 'Gohan pecah amarah dan mencapai Super Saiyan 2 untuk pertama kalinya.' }
]
// Daftar villain (ditulis sendiri, pengetahuan umum).
const VILLAINS = [
  { no: 1, nama: 'Johan Liebert', anime: 'Monster', ket: 'Tanpa kekuatan super — hanya kata-kata dan manipulasi psikologis, ia menghancurkan hidup orang.' },
  { no: 2, nama: 'Meruem', anime: 'Hunter x Hunter', ket: 'Raja Semut Chimera yang berubah dari monster menjadi sosok yang mempertanyakan makna hidup.' },
  { no: 3, nama: 'Light Yagami (Kira)', anime: 'Death Note', ket: 'Siswa jenius yang ingin jadi "Tuhan dunia baru" dengan Death Note — penonton sempat mendukungnya.' },
  { no: 4, nama: 'Madara Uchiha', anime: 'Naruto Shippuden', ket: 'Legenda yang memulai perang dunia ninja demi perdamaian lewat ilusi Infinite Tsukuyomi.' },
  { no: 5, nama: 'Aizen Sousuke', anime: 'Bleach', ket: 'Kapten yang memanipulasi Soul Society selama berabad-abad dengan rencana berlapis.' },
  { no: 6, nama: 'Muzan Kibutsuji', anime: 'Demon Slayer', ket: 'Raja iblis yang hidup abadi karena takut mati — murni jahat dan tanpa penyesalan.' },
  { no: 7, nama: 'Sukuna Ryomen', anime: 'Jujutsu Kaisen', ket: 'Raja Kutukan era Heian: kekacauan murni yang tak bisa ditebus.' },
  { no: 8, nama: 'Dio Brando', anime: 'JoJo\'s Bizarre Adventure', ket: 'Vampir abadi yang meneror keluarga Joestar lintas generasi.' },
  { no: 9, nama: 'Griffith (Femto)', anime: 'Berserk', ket: 'Mengorbankan sahabat-sahabatnya demi ambisi — pengkhianatan paling menyakitkan.' },
  { no: 10, nama: 'All For One', anime: 'My Hero Academia', ket: 'Penjahat abadi yang mencuri Quirk dan memanipulasi sejarah dari balik layar.' }
]
// Kamus otaku (ditulis sendiri, istilah umum).
const DICT = [
  { istilah: 'Otaku', arti: 'Sebutan untuk penggemar berat anime/manga (di Jepang bisa bernada negatif, di luar Jepang netral).' },
  { istilah: 'Waifu', arti: 'Karakter anime perempuan favorit yang dianggap seperti "istri" oleh penggemarnya.' },
  { istilah: 'Husbando', arti: 'Versi laki-laki dari waifu — karakter anime pria favorit.' },
  { istilah: 'Tsundere', arti: 'Karakter yang awalnya dingin/galak tapi sebenarnya peduli dan mudah malu.' },
  { istilah: 'Yandere', arti: 'Karakter yang cintanya obsesif dan bisa berbahaya.' },
  { istilah: 'Shounen', arti: 'Genre anime/manga untuk remaja laki-laki: aksi, persahabatan, tekad (mis. Naruto, One Piece).' },
  { istilah: 'Shoujo', arti: 'Genre untuk remaja perempuan: romansa dan drama (mis. Fruits Basket).' },
  { istilah: 'Seinen', arti: 'Genre untuk pria dewasa: tema lebih gelap dan kompleks (mis. Berserk, Monster).' },
  { istilah: 'Isekai', arti: 'Genre "dunia lain" — tokoh utama pindah/terlahir kembali di dunia fantasi.' },
  { istilah: 'Filler', arti: 'Episode anime yang tidak ada di manga, dibuat agar anime tidak mengejar manga.' },
  { istilah: 'Canon', arti: 'Cerita yang resmi bagian dari jalan cerita utama (kebalikan filler).' },
  { istilah: 'Senpai', arti: 'Sebutan hormat untuk senior (kakak kelas/rekan lebih senior).' },
  { istilah: 'Kawaii', arti: 'Lucu / imut — kata sifat paling ikonik dari budaya pop Jepang.' },
  { istilah: 'Chibi', arti: 'Versi mini imut dari karakter (kepala besar, badan kecil).' }
]
const FALLBACK_QUOTES = [
  { q: 'Orang yang tidak bisa menghargai pengorbanan orang lain tidak pantas disebut pahlawan.', a: 'Naruto Uzumaki', anime: 'Naruto' },
  { q: 'Kau boleh menyerah pada apa pun — tapi jangan pernah menyerah pada dirimu sendiri.', a: 'Luffy', anime: 'One Piece' },
  { q: 'Hidup ini bukan tentang menang atau kalah. Ini tentang bagaimana kamu bertarung.', a: 'Eren Yeager', anime: 'Attack on Titan' },
  { q: 'Jika kau tidak mencoba, kau sudah kalah sebelum bertarung.', a: 'Tanjiro Kamado', anime: 'Demon Slayer' },
  { q: 'Kekuatan sejati bukan soal seberapa keras kau memukul, tapi seberapa kuat kau bangkit.', a: 'All Might', anime: 'My Hero Academia' },
  { q: 'Dunia ini kejam, tapi juga sangat indah.', a: 'Mikasa Ackerman', anime: 'Attack on Titan' },
  { q: 'Mimpi yang tidak dikejar hanyalah angan-angan.', a: 'Goku', anime: 'Dragon Ball' },
  { q: 'Air mata adalah bukti bahwa hati masih hidup.', a: 'Violet Evergarden', anime: 'Violet Evergarden' }
]

const animeSubs = [] // { chat, lastKey }
let animeTimer = null
let lastSock = null

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200) return r.data
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
async function gql(query, variables = {}) {
  const r = await axios.post(ANILIST, { query, variables }, { timeout: 30000, headers: { 'User-Agent': UA, 'Content-Type': 'application/json' }, validateStatus: () => true })
  if (r.status !== 200) throw new Error('AniList HTTP ' + r.status)
  if (r.data?.errors?.length) throw new Error('AniList: ' + String(r.data.errors[0].message || 'error').slice(0, 120))
  return r.data?.data
}
const short = (s, n = 250) => { const t = String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t }
const mediaLine = (a) => {
  const title = a.title?.english || a.title?.romaji || '?'
  return `• *${title}* (${a.startDate?.year || '?'}) — ⭐ ${a.averageScore ? (a.averageScore / 10).toFixed(1) : '?'}/10\n  ${short(a.description || '', 220)}\n  Episode: ${a.episodes ?? '?'} • ${(a.genres || []).slice(0, 4).join(', ')}`
}
async function searchMedia(q, type = 'ANIME', perPage = 5, _retried = false) {
  const d = await gql('query ($s: String, $t: MediaType, $n: Int) { Page(page: 1, perPage: $n) { media(search: $s, type: $t) { id title { romaji english } startDate { year } episodes averageScore genres description externalLinks { site url type } } } }', { s: q, t: type, n: perPage })
  const list = d?.Page?.media || []
  // AniList tidak cocok dengan bentuk jamak ("tokyo ghouls" -> kosong):
  // coba sekali lagi tanpa 's' di akhir sebelum menyerah.
  if (!list.length && !_retried && /s$/i.test(q) && q.length > 3) {
    return searchMedia(q.slice(0, -1), type, perPage, true)
  }
  return list
}
async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000, maxContentLength: 10 * 1024 * 1024, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status !== 200) throw new Error('unduh media HTTP ' + r.status)
  const buf = Buffer.from(r.data || [])
  if (buf.length < 500) throw new Error('file media kosong/tidak valid')
  return buf
}

function powerLevel(name) {
  let h = 7
  for (const ch of String(name)) { h = (h * 31 + ch.codePointAt(0)) >>> 0 }
  const power = 100 + (h % 99900)
  const rank = power < 1000 ? 'Kelas E — Warga biasa' : power < 5000 ? 'Kelas D — Genin' : power < 15000 ? 'Kelas C — Chunin' : power < 30000 ? 'Kelas B — Jonin' : power < 60000 ? 'Kelas A — Kage' : power < 90000 ? 'Kelas S — Legenda' : 'Kelas SS — Dewa Anime'
  return `⚡ *Anime Power Level*\n\n${name}\nPower: ${power.toLocaleString('id-ID')}\nRank: ${rank}\n\n(Cek seru-seruan — dihitung dari namamu.)`
}

async function todaySchedule() {
  const now = Math.floor(Date.now() / 1000)
  const start = now - (now % 86400)
  const end = start + 86400
  const d = await gql('query ($from: Int, $to: Int) { Page(page: 1, perPage: 15) { airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) { airingAt episode media { title { romaji english } } } } }', { from: start, to: end })
  return d?.Page?.airingSchedules || []
}
function scheduleText(list) {
  if (!list.length) return '📺 Tidak ada episode anime yang tayang hari ini (zona waktu server).'
  const lines = list.map((s) => {
    const t = new Date(s.airingAt * 1000)
    const hh = String(t.getUTCHours()).padStart(2, '0') + ':' + String(t.getUTCMinutes()).padStart(2, '0')
    const title = s.media?.title?.english || s.media?.title?.romaji || '?'
    return `• ${hh} UTC — *${title}* (Ep. ${s.episode})`
  })
  return `📺 *Jadwal Tayang Anime Hari Ini (UTC)*\n\n${lines.join('\n')}\n\nSumber: AniList`
}
function startAnimeTimer() {
  if (animeTimer) return
  animeTimer = setInterval(async () => {
    if (!animeSubs.length || !lastSock) return
    try {
      const list = await todaySchedule()
      const key = list.map((s) => `${s.media?.title?.romaji}:${s.episode}`).join('|')
      for (const s of animeSubs) {
        if (s.lastKey && s.lastKey !== key) {
          try { await lastSock.sendMessage(s.chat, { text: `🔔 *Update Jadwal Anime*\n\n${scheduleText(list)}` }) } catch {}
        }
        s.lastKey = key
      }
    } catch {}
  }, 6 * 60 * 60 * 1000)
  animeTimer.unref?.()
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'anin': 'aninotify', 'cae': 'carianime', 'crnm': 'carianim', 'mals': 'malsuite', 'mya': 'myanimelist', 'nmc': 'animechar', 'nmcp': 'animecouple', 'nmg': 'animegenre', 'nmm': 'animemanga', 'nmmm': 'animemoments', 'nmnt': 'animenotify', 'nmp': 'animepowerlevel', 'nmr': 'animerec', 'nmst': 'animestudio', 'nmtp': 'animetop', 'nmvl': 'animevillain', 'non': 'nontonanime', 'otak': 'otakudict', 'qts': 'quotesanime', 'strm': 'streamanime' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (sock) lastSock = sock
  try {
    if (['mal', 'malsuite', 'myanimelist', 'carianim', 'carianime'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}myanimelist naruto`)
      const items = await searchMedia(text, 'ANIME', 3)
      if (!items.length) return m.reply(`Anime "${text}" tidak ditemukan di AniList.`)
      return m.reply(`🎌 *Anime: ${text} (AniList)*\n\n${items.map(mediaLine).join('\n\n')}`)
    }
    if (command === 'animechar') {
      if (!text) return m.reply(`Contoh: ${p}animechar naruto`)
      const d = await gql('query ($s: String) { Page(page: 1, perPage: 5) { characters(search: $s) { id name { full native } image { large } media(perPage: 1) { nodes { title { romaji } } } } } }', { s: text })
      const chars = d?.Page?.characters || []
      if (!chars.length) return m.reply(`Karakter "${text}" tidak ditemukan.`)
      const lines = chars.map((c) => `• *${c.name?.full || '?'}*${c.name?.native ? ` (${c.name.native})` : ''}\n  Dari: ${c.media?.nodes?.[0]?.title?.romaji || '?'}`)
      return m.reply(`👤 *Karakter Anime: ${text}*\n\n${lines.join('\n\n')}`)
    }
    if (command === 'animecouple') {
      const tags = ['couple', 'holding_hands']
      for (const tag of tags) {
        try {
          const d = await getJson(`https://konachan.com/post.json?tags=rating:safe+${encodeURIComponent(tag)}&limit=20`, 2)
          const list = (Array.isArray(d) ? d : []).filter((x) => x?.file_url)
          if (list.length) {
            const pick = list[Math.floor(Math.random() * list.length)]
            const caption = `💕 *Anime Couple*\n\nTag: ${tag} • rating: safe\nSumber: konachan.com`
            if (sock && typeof sock.sendMessage === 'function') {
              try {
                const buf = await fetchBuffer(pick.file_url)
                await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m })
                return
              } catch {}
            }
            return m.reply(caption + `\n${pick.file_url}`)
          }
        } catch {}
      }
      return m.reply('Gambar couple tidak ditemukan saat ini, coba lagi nanti.')
    }
    if (command === 'animegenre') {
      if (!text) {
        const d = await gql('query { GenreCollection }')
        const genres = d?.GenreCollection || []
        return m.reply(`🎭 *Genre Anime*\n\n${genres.join(', ')}\n\nPakai: ${p}animegenre <genre> (contoh: ${p}animegenre Action)`)
      }
      const d = await gql('query ($g: [String]) { Page(page: 1, perPage: 5) { media(genre_in: $g, type: ANIME, sort: SCORE_DESC) { title { romaji english } startDate { year } averageScore genres description episodes } } }', { g: [text] })
      const items = d?.Page?.media || []
      if (!items.length) return m.reply(`Genre "${text}" tidak ditemukan. Coba ${p}animegenre untuk daftar genre.`)
      return m.reply(`🎭 *Anime Genre: ${text}*\n\n${items.map(mediaLine).join('\n\n')}`)
    }
    if (command === 'animemanga') {
      if (!text) return m.reply(`Contoh: ${p}animemanga one piece`)
      const items = await searchMedia(text, 'MANGA', 3)
      if (!items.length) return m.reply(`Manga "${text}" tidak ditemukan di AniList.`)
      return m.reply(`📚 *Manga: ${text} (AniList)*\n\n${items.map(mediaLine).join('\n\n')}`)
    }
    if (command === 'animemoments') {
      const n = parseInt(text, 10)
      if (n) {
        const it = MOMENTS.find((x) => x.no === n)
        if (!it) return m.reply(`Momen nomor ${n} tidak ada (1–${MOMENTS.length}).`)
        return m.reply(`🎬 *Momen #${it.no}: ${it.momen}*\nAnime: ${it.anime}\n\n${it.ket}`)
      }
      return m.reply(`🎬 *Momen Anime Paling Epik*\n\n${MOMENTS.map((x) => `${x.no}. ${x.momen} — ${x.anime}`).join('\n')}\n\nPakai: ${p}animemoments <nomor> untuk detail.`)
    }
    if (command === 'animepowerlevel') {
      if (!text) return m.reply(`Contoh: ${p}animepowerlevel Naruto`)
      return m.reply(powerLevel(text))
    }
    if (command === 'animerec') {
      if (!text) return m.reply(`Contoh: ${p}animerec naruto`)
      const d = await gql('query ($s: String) { Page(page: 1, perPage: 1) { media(search: $s, type: ANIME) { title { romaji english } recommendations(perPage: 5, sort: RATING_DESC) { nodes { rating mediaRecommendation { title { romaji english } averageScore genres } } } } } }', { s: text })
      const media = (d?.Page?.media || [])[0]
      const recs = media?.recommendations?.nodes || []
      if (!media || !recs.length) return m.reply(`Rekomendasi untuk "${text}" tidak ditemukan.`)
      const title = media.title?.english || media.title?.romaji
      const lines = recs.map((r, i) => {
        const t = r.mediaRecommendation?.title?.english || r.mediaRecommendation?.title?.romaji || '?'
        return `${i + 1}. *${t}* — ⭐ ${r.mediaRecommendation?.averageScore ? (r.mediaRecommendation.averageScore / 10).toFixed(1) : '?'}/10 (${r.rating || 0} rekomendasi)`
      })
      return m.reply(`💡 *Kalau suka ${title}, coba:*\n\n${lines.join('\n')}`)
    }
    if (command === 'animestudio') {
      if (!text) return m.reply(`Contoh: ${p}animestudio ufotable`)
      const d = await gql('query ($s: String) { Page(page: 1, perPage: 3) { studios(search: $s) { id name isAnimationStudio media(perPage: 3, sort: SCORE_DESC) { nodes { title { romaji english } averageScore } } } } }', { s: text })
      const studios = d?.Page?.studios || []
      if (!studios.length) return m.reply(`Studio "${text}" tidak ditemukan.`)
      const lines = studios.map((s) => {
        const works = (s.media?.nodes || []).map((w) => `  • ${w.title?.english || w.title?.romaji} (${w.averageScore ? (w.averageScore / 10).toFixed(1) : '?'}/10)`).join('\n')
        return `• *${s.name}*${s.isAnimationStudio ? ' (studio animasi)' : ''}\n${works || '  (tidak ada karya terdaftar)'}`
      })
      return m.reply(`🏢 *Studio Anime: ${text}*\n\n${lines.join('\n\n')}`)
    }
    if (command === 'animetop') {
      const d = await gql('query { Page(page: 1, perPage: 10) { media(type: ANIME, sort: SCORE_DESC) { title { romaji english } startDate { year } averageScore genres description episodes } } }')
      const items = d?.Page?.media || []
      if (!items.length) return m.reply('Top anime tidak tersedia saat ini.')
      return m.reply(`🏆 *Top Anime (AniList)*\n\n${items.map((a, i) => `${i + 1}. ${mediaLine(a)}`).join('\n\n')}`)
    }
    if (command === 'animevillain') {
      const n = parseInt(text, 10)
      if (n) {
        const it = VILLAINS.find((x) => x.no === n)
        if (!it) return m.reply(`Villain nomor ${n} tidak ada (1–${VILLAINS.length}).`)
        return m.reply(`😈 *Villain #${it.no}: ${it.nama}*\nAnime: ${it.anime}\n\n${it.ket}`)
      }
      return m.reply(`😈 *Villain Anime Terbaik*\n\n${VILLAINS.map((x) => `${x.no}. ${x.nama} — ${x.anime}`).join('\n')}\n\nPakai: ${p}animevillain <nomor> untuk detail.`)
    }
    if (command === 'otakudict') {
      const q = text.toLowerCase().trim()
      if (!q) return m.reply(`📖 *Kamus Otaku*\n\n${DICT.map((x) => `• ${x.istilah}`).join('\n')}\n\nPakai: ${p}otakudict <istilah>`)
      const hit = DICT.find((x) => x.istilah.toLowerCase() === q || x.istilah.toLowerCase().includes(q))
      if (!hit) return m.reply(`Istilah "${text}" belum ada di kamus.`)
      return m.reply(`📖 *${hit.istilah}*\n\n${hit.arti}`)
    }
    if (command === 'quotesanime') {
      const words = ['cinta', 'hidup', 'mimpi', 'teman', 'kuat', 'semangat']
      const kata = text.trim() || words[Math.floor(Math.random() * words.length)]
      try {
        const d = await getJson(`https://katanime.vercel.app/api/carikata?kata=${encodeURIComponent(kata)}&page=1`, 2)
        const list = d?.result || []
        if (list.length) {
          const pick = list[Math.floor(Math.random() * list.length)]
          return m.reply(`💬 *Quotes Anime*\n\n"${pick.indo || pick.english}"\n— ${pick.character || '?'} (${pick.anime || '?'})`)
        }
      } catch {}
      const pick = FALLBACK_QUOTES[Math.floor(Math.random() * FALLBACK_QUOTES.length)]
      return m.reply(`💬 *Quotes Anime*\n\n"${pick.q}"\n— ${pick.a} (${pick.anime})`)
    }
    if (['anime2', 'nonton', 'nontonanime', 'streamanime'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}nonton naruto`)
      const items = await searchMedia(text, 'ANIME', 3)
      if (!items.length) return m.reply(`Anime "${text}" tidak ditemukan di AniList.`)
      const lines = items.map((a) => {
        const streams = (a.externalLinks || []).filter((l) => l.type === 'STREAMING')
        const title = a.title?.english || a.title?.romaji || '?'
        return `• *${title}* (${a.startDate?.year || '?'}) — ⭐ ${a.averageScore ? (a.averageScore / 10).toFixed(1) : '?'}/10\n  ${short(a.description || '', 200)}\n  ${streams.length ? 'Tonton legal di:\n' + streams.slice(0, 4).map((l) => `  • ${l.site}: ${l.url}`).join('\n') : 'Info: https://anilist.co/anime/' + a.id}`
      })
      return m.reply(`📺 *Nonton Anime: ${text}*\n\n${lines.join('\n\n')}\n\n(Gunakan layanan streaming legal di atas — bot tidak menyediakan tautan bajakan.)`)
    }
    if (['animenotify', 'aninotify'].includes(command)) {
      const arg = text.toLowerCase()
      if (arg === 'on') {
        if (!animeSubs.find((s) => s.chat === m.chat)) {
          const list = await todaySchedule()
          animeSubs.push({ chat: m.chat, lastKey: list.map((s) => `${s.media?.title?.romaji}:${s.episode}`).join('|') })
        }
        startAnimeTimer()
        return m.reply('🔔 Notifikasi jadwal anime aktif (dicek tiap 6 jam; hilang bila bot restart).\nMatikan: .animenotify off')
      }
      if (arg === 'off' || arg === 'stop') {
        for (let i = animeSubs.length - 1; i >= 0; i--) if (animeSubs[i].chat === m.chat) animeSubs.splice(i, 1)
        return m.reply('Notifikasi jadwal anime dimatikan untuk chat ini.')
      }
      const list = await todaySchedule()
      return m.reply(scheduleText(list))
    }
    return m.reply(`Contoh: ${p}myanimelist naruto | ${p}animetop | ${p}animemoments | ${p}otakudict`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['myanimelist <judul>', 'carianime <judul>', 'animetop', 'animegenre <genre>', 'animemoments [no]', 'animepowerlevel <nama>', 'otakudict <istilah>', 'nonton <judul>', 'animenotify [on|off]']
handler.tags = ['anime']

module.exports = handler