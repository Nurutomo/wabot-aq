// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-maker.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-maker.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-maker.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi:
//  - fakethreads (fakethread/fakethreads/faketread): screenshot Threads palsu
//    dari username + teks (+ likes/replies). Backend Nexray keyless,
//    terverifikasi live dari VPS (HTTP 200 image/png).
//  - nulisv2 (tulis2): teks -> gambar tulisan tangan. Backend Nexray keyless,
//    terverifikasi live dari VPS (HTTP 200 image, ~1 MB).
//  - captionig: caption IG/medsos per mood — dataset ditulis SENDIRI di sini
//    (bukan menyalin daftar Rara).
//  - certmaker: sertifikat custom (nama|judul|pemberi|tanggal) digambar
//    dengan @napi-rs/canvas (sudah terpasang).
//  - lyricscard: kartu lirik estetik (lirik|judul|artis|bg) digambar canvas.
//  - profilecard: kartu profil (level/XP/rank) digambar canvas; stat dari
//    store lokal bot ini (daily), avatar inisial bila foto profil tak ada.
//  - quotechat (chatquote): chat lucu acak — dataset ditulis SENDIRI di sini.
const axios = require('axios')
const { createCanvas, loadImage } = require('@napi-rs/canvas')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

async function fetchBuf (url, timeout = 60000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status >= 400) throw new Error('HTTP ' + r.status)
  return Buffer.from(r.data)
}

function storeB2 () {
  if (!globalThis.__raraB2) globalThis.__raraB2 = { daily: new Map() }
  return globalThis.__raraB2
}

function wrapText (ctx, text, maxWidth) {
  const words = String(text).split(/\s+/)
  const lines = []
  let cur = ''
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w
    if (ctx.measureText(t).width > maxWidth && cur) { lines.push(cur); cur = w } else cur = t
  }
  if (cur) lines.push(cur)
  return lines
}

// --- dataset caption (tulisan sendiri) ---
const CAPTIONS = {
  senja: [
    'Senja hari ini warnanya beda, tapi rasanya tetap sama: tenang.',
    'Matahari pamit, langit gantian cerita.',
    'Kalau senja bisa ngomong, dia pasti bilang: santai dulu, besok lanjut lagi.',
    'Langit oranye, pikiran ikut adem.',
    'Senja itu jeda paling jujur di antara siang dan malam.',
    'Tidak semua yang berakhir itu menyedihkan. Lihat senja.'
  ],
  pagi: [
    'Pagi! Kopi sudah, semangat menyusul.',
    'Hari baru, kesempatan baru. Mulai dari yang kecil dulu.',
    'Bangun pagi itu setengah perjuangan. Setengahnya lagi: jangan buka kasur lagi.',
    'Matahari terbit, target ikut bangun.',
    'Pagi yang baik dimulai dari niat yang baik.',
    'Selamat pagi! Hari ini kita coba lagi, lebih rapi dari kemarin.'
  ],
  makan: [
    'Makan dulu, drama belakangan.',
    'Perut kenyang, hati senang, hidup tenang.',
    'Makanan enak itu tidak butuh alasan.',
    'Satu suapan, seribu cerita.',
    'Diet itu rencana. Makan enak itu realita.',
    'Jangan lupa makan. Badanmu sudah kerja keras hari ini.'
  ],
  jalan: [
    'Jalan-jalan dulu, pulang-pulang cerita.',
    'Kadang yang dicari bukan tujuan, tapi anginnya.',
    'Langkah kecil hari ini, kenangan besar nanti.',
    'Jalan yang bagus tidak selalu yang paling cepat.',
    'Pergi sebentar, pulang dengan kepala lebih ringan.',
    'Dunia luas, kaki masih kuat. Gas.'
  ],
  galau: [
    'Galau itu tamu. Datang, duduk sebentar, lalu pulang.',
    'Tidak apa-apa merasa sedih. Yang penting jangan menetap di sana.',
    'Hari ini berat, tapi kamu sudah pernah melewati hari berat sebelumnya.',
    'Galau boleh, menyerah jangan.',
    'Pelan-pelan saja. Tidak ada yang mengejar.',
    'Besok mungkin tidak langsung cerah, tapi pasti berbeda.'
  ],
  bahagia: [
    'Bahagia itu sederhana: bisa ketawa tanpa alasan jelas.',
    'Hari ini baik-baik saja, dan itu sudah cukup.',
    'Syukur kecil hari ini: masih bisa makan enak dan tidur nyenyak.',
    'Senyum dulu, masalah belakangan.',
    'Bahagia bukan menunggu momen besar, tapi merayakan yang kecil.',
    'Hari yang biasa saja bisa jadi hari yang baik.'
  ],
  lucu: [
    'Dompetku sedang diet, jadi jangan ajak jajan dulu.',
    'Aku bukan pemalas, aku sedang menghemat energi untuk masa depan.',
    'Rencana olahraga dimulai besok. Sudah tiga tahun begitu.',
    'Otakku bilang tidur, mataku bilang satu episode lagi.',
    'Saya orangnya sabar. Buktinya: masih sabar sampai sekarang.',
    'Kalau hidup memberi lemon, minta garam sekalian.'
  ]
}
const MOODS = Object.keys(CAPTIONS)

// --- dataset chat lucu (tulisan sendiri) ---
const FUNNY_CHATS = [
  'A: Kamu lagi ngapain? B: Lagi nungguin chat kamu. A: Terus? B: Ya udah, ini chatnya.',
  'A: Bro, pinjam seratus. B: Buat apa? A: Buat bayar utang ke kamu yang seratus kemarin.',
  'Ibu: Kenapa nilai matematikamu jelek? Anak: Soalnya soalnya susah, Bu. Ibu: ...',
  'A: Kamu kok diam aja? B: Lagi ngumpulin tenaga buat jawab. A: Jawab apa? B: Itu dia, belum tahu.',
  'Guru: Siapa yang bisa jawab? Murid: Saya, Pak! Guru: Bagus, jawabannya? Murid: Lupa, Pak.',
  'A: Hari ini aku produktif banget. B: Ngapain aja? A: Tidur siang dua kali.',
  'Pembeli: Bang, ini pedas? Penjual: Enggak. Pembeli: *makan* ... Penjual: Pedasnya nanti.',
  'A: Kamu kenapa senyum-senyum sendiri? B: Lagi ingat utangku lunas. A: Kapan? B: Di mimpi.',
  'A: Besok aku mulai diet. B: Katanya kemarin juga begitu. A: Besoknya kan belum datang.',
  'A: Ponselku hilang! B: Coba telepon. A: Pakai apa? B: ...iya juga ya.',
  'Dokter: Kamu harus banyak istirahat. Pasien: Istirahat dari apa, Dok? Dokter: Dari pura-pura sibuk.',
  'A: Kamu tahu enggak, aku semalam mimpi jadi kaya. B: Terus? A: Terus bangun.'
]

function rankOf (level) {
  if (level >= 50) return 'Mythic'
  if (level >= 35) return 'Legend'
  if (level >= 25) return 'Epic'
  if (level >= 15) return 'Gold'
  if (level >= 8) return 'Silver'
  return 'Bronze'
}

const config = {
  name: 'fakethreads',
  alias: ['fakethread', 'faketread', 'nulisv2', 'tulis2', 'captionig', 'certmaker', 'lyricscard', 'profilecard', 'quotechat', 'chatquote', 'fkth', 'fakd', 'fktr', 'nu', 'cap', 'cer', 'ly', 'prf', 'qt', 'chtq'],
  category: 'maker',
  description: 'Maker: fake Threads, nulis, caption, sertifikat, kartu lirik, kartu profil, chat lucu',
  usage: '.fakethreads <username> | <teks>'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'cap': 'captionig', 'cer': 'certmaker', 'chtq': 'chatquote', 'fakd': 'fakethread', 'fkth': 'fakethreads', 'fktr': 'faketread', 'ly': 'lyricscard', 'nu': 'nulisv2', 'prf': 'profilecard', 'qt': 'quotechat' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { text, command, usedPrefix } = ctx
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  const q = queryOf(m, text)

  try {
    if (cmd === 'fakethreads' || cmd === 'fakethread' || cmd === 'faketread') {
      if (!q) return m.reply(`🧵 *Fake Threads*\n\nFormat: ${prefix}fakethreads <username> | <teks> [| likes] [| replies]\nContoh: ${prefix}fakethreads budi | halo semua, lagi apa?`)
      const parts = q.split('|').map((s) => s.trim())
      const username = (parts[0] || '').replace(/^@/, '').replace(/\s+/g, '_')
      const txt = parts[1] || ''
      const likes = parseInt(parts[2] || '0', 10) || 0
      const replies = parseInt(parts[3] || '0', 10) || 0
      if (!username || !txt) return m.reply(`🧵 *Fake Threads*\n\nFormat: ${prefix}fakethreads <username> | <teks>\nContoh: ${prefix}fakethreads budi | halo semua`)
      const avatar = 'https://api.dicebear.com/9.x/avataaars/png?seed=' + encodeURIComponent(username)
      const u = 'https://api.nexray.eu.cc/maker/fakethreads?' + new URLSearchParams({ username, avatar, text: txt, likes: String(likes), replies: String(replies) })
      const buf = await fetchBuf(u, 90000)
      if (!sock) return m.reply('❌ Tidak bisa kirim gambar (sock tidak tersedia).')
      await sock.sendMessage(chatOf(m), { image: buf, caption: '🧵 Fake Threads: @' + username }, { quoted: m })
      return
    }

    if (cmd === 'nulisv2' || cmd === 'tulis2') {
      if (!q) return m.reply(`✍️ *Nulis v2*\n\nTulis teks yang mau dijadikan tulisan tangan.\nContoh: ${prefix}nulisv2 Halo dunia, aku sedang belajar`)
      const u = 'https://api.nexray.eu.cc/maker/nulis?' + new URLSearchParams({ text: q })
      const buf = await fetchBuf(u, 90000)
      if (!sock) return m.reply('❌ Tidak bisa kirim gambar (sock tidak tersedia).')
      await sock.sendMessage(chatOf(m), { image: buf, caption: '✍️ Nulis: "' + q.slice(0, 100) + '"' }, { quoted: m })
      return
    }

    if (cmd === 'captionig') {
      const input = (q || '').toLowerCase()
      if (!input) {
        const mood = MOODS[Math.floor(Math.random() * MOODS.length)]
        const cap = CAPTIONS[mood][Math.floor(Math.random() * CAPTIONS[mood].length)]
        return m.reply(`📸 *Caption Random*\nMood: ${mood}\n\n${cap}\n\nMood tersedia: ${MOODS.join(', ')}`)
      }
      const mood = MOODS.find((x) => x === input || x.includes(input))
      if (!mood) return m.reply('❌ Mood tidak ditemukan: ' + input + '\nTersedia: ' + MOODS.join(', '))
      const cap = CAPTIONS[mood][Math.floor(Math.random() * CAPTIONS[mood].length)]
      return m.reply(cap)
    }

    if (cmd === 'quotechat' || cmd === 'chatquote') {
      const c = FUNNY_CHATS[Math.floor(Math.random() * FUNNY_CHATS.length)]
      return m.reply('💬 *Chat Lucu*\n\n' + c)
    }

    if (cmd === 'certmaker') {
      if (!q) return m.reply(`🏆 *Cert Maker*\n\nFormat: ${prefix}certmaker <nama>|<judul>|<pemberi>|<tanggal>\nContoh: ${prefix}certmaker Budi Santoso|Siswa Terbaik|Kepala Sekolah|2026-08-18`)
      const parts = q.split('|').map((s) => s.trim())
      const name = parts[0] || 'Nama'
      const title = parts[1] || 'Penghargaan'
      const issuer = parts[2] || 'Pemberi'
      const date = parts[3] || new Date().toISOString().slice(0, 10)
      const W = 1200
      const H = 850
      const cv = createCanvas(W, H)
      const ctx = cv.getContext('2d')
      const grad = ctx.createLinearGradient(0, 0, W, H)
      grad.addColorStop(0, '#fdf6e3')
      grad.addColorStop(1, '#f5e6c8')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, W, H)
      ctx.strokeStyle = '#b8860b'
      ctx.lineWidth = 6
      ctx.strokeRect(24, 24, W - 48, H - 48)
      ctx.lineWidth = 2
      ctx.strokeRect(40, 40, W - 80, H - 80)
      ctx.fillStyle = '#8b6914'
      ctx.textAlign = 'center'
      ctx.font = 'bold 64px "DejaVu Serif", serif'
      ctx.fillText('SERTIFIKAT', W / 2, 150)
      ctx.font = '28px "DejaVu Serif", serif'
      ctx.fillStyle = '#555'
      ctx.fillText('Certificate of Achievement', W / 2, 195)
      ctx.fillStyle = '#333'
      ctx.font = '26px "DejaVu Sans", sans-serif'
      ctx.fillText('Diberikan kepada:', W / 2, 270)
      ctx.fillStyle = '#111'
      ctx.font = 'bold 56px "DejaVu Serif", serif'
      ctx.fillText(name.slice(0, 40), W / 2, 350)
      ctx.fillStyle = '#333'
      ctx.font = '30px "DejaVu Sans", sans-serif'
      const titleLines = wrapText(ctx, title, W - 240)
      titleLines.slice(0, 2).forEach((l, i) => ctx.fillText(l, W / 2, 430 + i * 40))
      ctx.font = '26px "DejaVu Sans", sans-serif'
      ctx.fillStyle = '#555'
      ctx.fillText('Tanggal: ' + date, W / 2, 540)
      ctx.textAlign = 'left'
      ctx.fillStyle = '#333'
      ctx.font = '28px "DejaVu Sans", sans-serif'
      ctx.fillText(issuer.slice(0, 30), 120, 680)
      ctx.font = '22px "DejaVu Sans", sans-serif'
      ctx.fillStyle = '#777'
      ctx.fillText('Pemberi Sertifikat', 120, 715)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#999'
      ctx.font = '22px "DejaVu Sans", sans-serif'
      ctx.fillText('wabot-aq', W / 2, H - 60)
      const png = Buffer.from(await cv.encode('png'))
      if (!sock) return m.reply('❌ Tidak bisa kirim gambar (sock tidak tersedia).')
      await sock.sendMessage(chatOf(m), { image: png, caption: '🏆 Sertifikat: ' + name }, { quoted: m })
      return
    }

    if (cmd === 'lyricscard') {
      if (!q) return m.reply(`🎵 *Lyrics Card*\n\nFormat: ${prefix}lyricscard <lirik>|<judul>|<artis>|<bg>\nBg: dark, sunset, ocean, forest, pink\nContoh: ${prefix}lyricscard jangan berhenti percaya|Don't Stop|Journey|sunset`)
      const parts = q.split('|').map((s) => s.trim())
      const lirik = parts[0] || ''
      const song = parts[1] || 'Tanpa Judul'
      const artist = parts[2] || 'Tanpa Artis'
      const bg = (parts[3] || 'dark').toLowerCase()
      const BGS = {
        dark: ['#141414', '#3a3a3a'],
        sunset: ['#ff7e5f', '#feb47b'],
        ocean: ['#0f2027', '#2c5364'],
        forest: ['#134e5e', '#71b280'],
        pink: ['#ff9a9e', '#fecfef']
      }
      const [c1, c2] = BGS[bg] || BGS.dark
      const S = 1080
      const cv = createCanvas(S, S)
      const ctx = cv.getContext('2d')
      const grad = ctx.createLinearGradient(0, 0, S, S)
      grad.addColorStop(0, c1)
      grad.addColorStop(1, c2)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, S, S)
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.font = 'bold 90px "DejaVu Serif", serif'
      ctx.fillText('~', S / 2, 120)
      ctx.font = '44px "DejaVu Sans", sans-serif'
      const lines = wrapText(ctx, lirik, S - 160)
      const lh = 62
      const startY = 260
      lines.slice(0, 10).forEach((l, i) => ctx.fillText(l, S / 2, startY + i * lh))
      ctx.font = 'bold 48px "DejaVu Sans", sans-serif'
      ctx.fillText(song.slice(0, 40), S / 2, S - 130)
      ctx.font = '36px "DejaVu Sans", sans-serif'
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.fillText(artist.slice(0, 40), S / 2, S - 80)
      const png = Buffer.from(await cv.encode('png'))
      if (!sock) return m.reply('❌ Tidak bisa kirim gambar (sock tidak tersedia).')
      await sock.sendMessage(chatOf(m), { image: png, caption: `🎵 ${song} — ${artist}` }, { quoted: m })
      return
    }

    // profilecard
    let target = m.sender || ''
    let name = 'Kamu'
    const tag = String(q || '').match(/@?(\d{8,16})/)
    if (tag) target = tag[1] + '@s.whatsapp.net'
    if (m.mentionedJid && m.mentionedJid[0]) target = m.mentionedJid[0]
    name = String(target.split('@')[0] || 'Kamu')
    if (m.pushName && target === m.sender) name = m.pushName
    const st = storeB2().daily.get(target) || { level: 1, exp: 0 }
    const level = st.level || 1
    const exp = st.exp || 0
    const expNeeded = 100 + level * 50
    const expProgress = Math.min(exp % expNeeded, expNeeded)
    const pct = Math.min((expProgress / expNeeded) * 100, 100)
    const rank = rankOf(level)
    const W = 1000
    const H = 420
    const cv = createCanvas(W, H)
    const ctx = cv.getContext('2d')
    const grad = ctx.createLinearGradient(0, 0, W, H)
    grad.addColorStop(0, '#1a1a2e')
    grad.addColorStop(1, '#16213e')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
    // avatar: lingkaran inisial (foto profil tidak tersedia di plugin ini)
    ctx.beginPath()
    ctx.arc(110, 110, 70, 0, Math.PI * 2)
    ctx.fillStyle = '#0f3460'
    ctx.fill()
    ctx.fillStyle = '#e94560'
    ctx.font = 'bold 64px "DejaVu Sans", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(name.charAt(0).toUpperCase(), 110, 112)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 44px "DejaVu Sans", sans-serif'
    ctx.fillText(name.slice(0, 20), 210, 80)
    ctx.font = '28px "DejaVu Sans", sans-serif'
    ctx.fillStyle = '#aaa'
    ctx.fillText('@' + target.split('@')[0], 210, 120)
    ctx.fillStyle = '#ffd700'
    ctx.font = 'bold 30px "DejaVu Sans", sans-serif'
    ctx.fillText('Rank: ' + rank, 210, 165)
    // XP bar
    ctx.fillStyle = '#333'
    ctx.fillRect(210, 210, 700, 26)
    ctx.fillStyle = '#64ffda'
    ctx.fillRect(210, 210, Math.round(700 * (pct / 100)), 26)
    ctx.fillStyle = '#fff'
    ctx.font = '24px "DejaVu Sans", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`LV ${level} — ${expProgress}/${expNeeded} XP (${Math.floor(pct)}%)`, 560, 262)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#aaa'
    ctx.font = '24px "DejaVu Sans", sans-serif'
    ctx.fillText('Level ' + level + '  •  Exp ' + exp + '  •  Rank ' + rank, 210, 330)
    const png = Buffer.from(await cv.encode('png'))
    if (!sock) return m.reply('❌ Tidak bisa kirim gambar (sock tidak tersedia).')
    await sock.sendMessage(chatOf(m), { image: png, caption: `🪪 Profile Card: ${name}` }, { quoted: m })
  } catch (e) {
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['fakethreads', 'fakethread', 'faketread', 'nulisv2', 'tulis2', 'captionig', 'certmaker', 'lyricscard', 'profilecard', 'quotechat', 'chatquote', 'cap', 'cer', 'chtq', 'fakd', 'fkth', 'fktr', 'ly', 'nu', 'prf', 'qt']
handler.help = ['fakethreads <username> | <teks>', 'nulisv2 <teks>', 'captionig [mood]', 'certmaker <nama>|<judul>|<pemberi>|<tanggal>', 'lyricscard <lirik>|<judul>|<artis>|<bg>', 'profilecard [@tag]', 'quotechat']
handler.tags = ['maker']

module.exports = handler