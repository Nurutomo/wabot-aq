// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-misc.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-misc.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-misc.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: chord (cari chord lagu + transpose), ecocalendar
// (kalender hari lingkungan), expandurl (urai URL pendek), horor (cerita horor),
// komedi (lawakan). Progresi chord ditulis dari pengetahuan umum tentang
// lagu-lagu populer (tanpa menyalin lirik sumber); lirik tidak disertakan.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const CHORD_RE = /\b(C#|D#|F#|G#|A#|C|D|E|F|G|A|B|Db|Eb|Gb|Ab|Bb)(m|maj7|m7|7|sus4|dim|add9)?\b/g
function transposeLine(line, n) {
  if (!n) return line
  return line.replace(CHORD_RE, (full, root, suffix) => {
    const flatMap = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' }
    const r = flatMap[root] || root
    const idx = SHARP.indexOf(r)
    if (idx === -1) return full
    return SHARP[(idx + n + 12 * 10) % 12] + (suffix || '')
  })
}
const CHORDS = [
  { title: 'Laskar Pelangi', artist: 'Nidji', key: 'C', prog: ['C  G  Am  Em', 'F  C  Dm  G', '[Reff] F  G  Em  Am', 'Dm  G  C'] },
  { title: 'Kupu-Kupu', artist: 'Tiara Andini (pop)', key: 'G', prog: ['G  D  Em  C', 'G  D  C  D', '[Reff] C  D  G  Em', 'Am  D  G'] },
  { title: 'Separuh Aku', artist: 'Noah', key: 'Am', prog: ['Am  F  C  G', 'Am  F  G', '[Reff] F  G  Em  Am', 'Dm  E  Am'] },
  { title: 'Hati-Hati di Jalan', artist: 'Tulus', key: 'C', prog: ['C  Em  Am  G', 'F  Em  Dm  G', '[Reff] F  G  C  Am', 'Dm  G  C'] },
  { title: 'Tak Segampang Itu', artist: 'Anggi Marito', key: 'D', prog: ['D  A  Bm  G', 'D  A  G', '[Reff] G  A  F#m  Bm', 'Em  A  D'] },
  { title: 'Melukis Senja', artist: 'Budi Doremi', key: 'G', prog: ['G  Em  C  D', 'G  Em  Am  D', '[Reff] C  D  G  Em', 'Am  D  G'] }
]
const ECO_DAYS = [
  { date: '02-02', name: 'Hari Lahan Basah Sedunia' }, { date: '03-03', name: 'Hari Hidupan Liar Sedunia' },
  { date: '03-21', name: 'Hari Hutan Sedunia' }, { date: '03-22', name: 'Hari Air Sedunia' },
  { date: '04-22', name: 'Hari Bumi' }, { date: '05-22', name: 'Hari Keanekaragaman Hayati' },
  { date: '06-05', name: 'Hari Lingkungan Hidup Sedunia' }, { date: '06-08', name: 'Hari Laut Sedunia' },
  { date: '06-17', name: 'Hari Penanggulangan Degradasi Lahan' }, { date: '07-29', name: 'Hari Harimau Sedunia' },
  { date: '09-16', name: 'Hari Perlindungan Lapisan Ozon' }, { date: '09-21', name: 'Hari Nol Emisi' },
  { date: '10-04', name: 'Hari Hewan Sedunia' }, { date: '12-05', name: 'Hari Tanah Sedunia' },
  { date: '12-11', name: 'Hari Gunung Sedunia' }
]
const HOROR = [
  'Malam itu Rian pulang lewat jalan pintas kuburan. Di tengah jalan, ia mendengar langkah kaki mengikutinya — tapi saat menoleh, tidak ada siapa-siapa. Sesampainya di rumah, ia menemukan jejak kaki basah berhenti tepat di depan kamarnya... dan pintunya terbuka sedikit.',
  'Sari membeli cermin antik di pasar loak. Sejak itu, setiap malam jam 3, bayangannya di cermin bergerak setengah detik lebih lambat darinya. Semalam, bayangan itu tersenyum — padahal Sari tidak sedang tersenyum.',
  'Di asrama lama, kamar 13 dikunci sejak 1998. Suatu malam, Doni mendengar ketukan dari dalam kamar itu: tiga kali, pelan. Ia menempelkan telinga ke pintu dan mendengar suara yang sangat familiar — suaranya sendiri, berbisik: "Buka pintunya."',
  'Nenek selalu berpesan: jangan menjawab kalau ada yang memanggil namamu dari sumur tua. Malam itu, Andi mendengarnya. Suara itu persis suara ibunya. Ibunya sedang tidur di kamar sebelah — dan Andi bisa mendengar ibunya mendengkur.',
  'Lift gedung itu macet di lantai 4 setiap Jumat malam. Satpam baru, Budi, memutuskan naik tangga. Di lantai 4, ia bertemu seorang wanita berbaju putih yang menanyakan arah ke lantai 13. Gedung itu hanya punya 8 lantai.'
]
const JOKES = [
  'Kenapa programmer tidak suka alam? Karena di sana banyak bug. 🐛',
  'Apa bedanya kamu sama WiFi? WiFi kalau jauh sinyalnya hilang, kamu kalau jauh malah makin dirindukan. 😌',
  'Kenapa ayam menyeberang jalan? Karena dia tidak mau ditanya kenapa terus. 🐔',
  'Guru: "Sebutkan 3 hewan yang hidup di air!" Murid: "Ikan, udang, dan... kapal selam, Bu." 🐟',
  'Kenapa kucing tidak pernah menang lomba lari? Karena dia selalu "paws" di tengah jalan. 🐱',
  'Apa kata jam dinding ke jam tangan? "Kamu kecil tapi sibuk, aku besar tapi cuma nempel di tembok." 🕐',
  'Kenapa buku matematika sedih? Karena dia punya terlalu banyak masalah. 📖',
  'Saya tanya ke tukang parkir: "Bang, ini tempat parkir?" Dia jawab: "Bukan, ini tempat saya berdiri." 🅿️',
  'Kenapa internet lambat? Karena dia lelah membawa semua beban curhatanmu. 🌐',
  'Apa bedanya ujian dan mantan? Ujian bisa diulang, mantan... jangan diulang. 😂'
]

const COMMANDS = ['chord', 'ecocalendar', 'expandurl', 'horor', 'komedi']
const config = { name: 'chord', alias: [...COMMANDS.slice(1), 'ec', 'expa'], category: 'fun', description: 'Chord lagu, kalender lingkungan, urai URL, cerita horor & komedi', usage: 'chord <judul> [transpose] · ecocalendar · expandurl <url> · horor · komedi' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ec': 'ecocalendar', 'expa': 'expandurl' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()

  if (cmd === 'chord') {
    const tMatch = text.match(/([+-]?\d+)\s*$/)
    let transpose = 0
    let query = text
    if (tMatch && text.split(/\s+/).length > 1) {
      transpose = parseInt(tMatch[1], 10)
      query = text.slice(0, tMatch.index).trim()
    }
    if (!query) {
      await m.reply(`🎸 *CHORD*\n\nCara: ${p}chord <judul lagu> [transpose]\nContoh: ${p}chord Laskar Pelangi\nContoh: ${p}chord Separuh Aku +2\n\nLagu tersedia: ${CHORDS.map((c) => c.title).join(', ')}\n\n_(Lirik tidak disertakan; hanya progresi chord.)_`)
      return
    }
    const found = CHORDS.find((c) => c.title.toLowerCase().includes(query.toLowerCase()) || query.toLowerCase().includes(c.title.toLowerCase().split(' ')[0]))
    if (!found) {
      await m.reply(`🎸 *CHORD*\n\nLagu "${query}" belum ada di database.\n\nLagu tersedia: ${CHORDS.map((c) => c.title).join(', ')}`)
      return
    }
    const lines = found.prog.map((l) => transposeLine(l, transpose)).join('\n')
    const newKey = transpose ? SHARP[(SHARP.indexOf(found.key) + transpose + 120) % 12] : found.key
    await m.reply(`🎸 *CHORD — ${found.title}*\nArtis: ${found.artist}\nKunci: ${found.key}${transpose ? ` → ${newKey} (transpose ${transpose > 0 ? '+' : ''}${transpose})` : ''}\n\n${lines}\n\n_Transpose: ${p}chord ${found.title} <angka, mis. +2 atau -1>_`)
    return
  }

  if (cmd === 'ecocalendar') {
    const now = new Date(Date.now() + 7 * 3600 * 1000)
    const mmdd = `${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`
    const today = ECO_DAYS.find((d) => d.date === mmdd)
    const sorted = [...ECO_DAYS].sort((a, b) => a.date.localeCompare(b.date))
    const upcoming = sorted.filter((d) => d.date > mmdd).slice(0, 5)
    const nextList = upcoming.length ? upcoming : sorted.slice(0, 5)
    await m.reply(`🌍 *ECO CALENDAR*\n\n${today ? `🎉 Hari ini: *${today.name}*!` : 'Tidak ada hari lingkungan hari ini.'}\n\nBerikutnya:\n${nextList.map((d) => `• ${d.date.slice(3)}/${d.date.slice(0, 2)} — ${d.name}`).join('\n')}\n\n_Semua hari lingkungan:\n${sorted.map((d) => `${d.date.slice(3)}/${d.date.slice(0, 2)} ${d.name}`).join(' · ')}_`)
    return
  }

  if (cmd === 'expandurl') {
    if (!text || !/^https?:\/\//i.test(text)) {
      await m.reply(`🔗 *EXPAND URL*\n\nCara: ${p}expandurl <url pendek>\nContoh: ${p}expandurl https://bit.ly/xxx`)
      return
    }
    try {
      let url = text
      const chain = [url]
      for (let i = 0; i < 10; i++) {
        const c = new AbortController()
        const t = setTimeout(() => c.abort(), 12000)
        const res = await fetch(url, { method: 'HEAD', redirect: 'manual', signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; wabot/1.0)' } })
        clearTimeout(t)
        const loc = res.headers.get('location')
        if (res.status >= 300 && res.status < 400 && loc) {
          url = new URL(loc, url).toString()
          chain.push(url)
        } else break
      }
      const c2 = new AbortController()
      const t2 = setTimeout(() => c2.abort(), 12000)
      const final = await fetch(url, { method: 'HEAD', signal: c2.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; wabot/1.0)' } })
      clearTimeout(t2)
      await m.reply(`🔗 *EXPAND URL*\n\nAsal: ${chain[0]}\n${chain.length > 1 ? `Rantai redirect (${chain.length - 1}x):\n${chain.slice(1, -1).map((u) => '→ ' + u).join('\n')}\n` : ''}Tujuan akhir: ${url}\nStatus: ${final.status} · Tipe: ${final.headers.get('content-type') || '-'}`)
    } catch (e) { await m.reply(`❌ Gagal mengurai URL: ${e?.message || e}`) }
    return
  }

  if (cmd === 'horor') {
    await m.reply(`👻 *HOROR*\n\n${pick(HOROR)}\n\n_Ketik ${p}horor lagi untuk cerita lain. Jangan baca sendirian tengah malam._`)
    return
  }

  if (cmd === 'komedi') {
    await m.reply(`😂 *KOMEDI*\n\n${pick(JOKES)}\n\n_Ketik ${p}komedi lagi untuk lawakan lain._`)
    return
  }

  await m.reply(`🎲 *MISC*\n\n${p}chord <judul> [transpose] — chord lagu\n${p}ecocalendar — kalender hari lingkungan\n${p}expandurl <url> — urai URL pendek\n${p}horor — cerita horor\n${p}komedi — lawakan`)
}

handler.command = [...COMMANDS, "ec", "expa"]
handler.help = ['chord <judul> [transpose]', 'ecocalendar', 'expandurl <url>', 'horor', 'komedi']
handler.tags = ['fun']

module.exports = handler