// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-smarttext.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-smarttext.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-smarttext.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: chatsummary (rangkum chat via AI), cipher (sandi),
// debateclub (klub debat), detective (misteri detektif), drama (generator drama),
// fanfic (cerita fanfic via AI). AI memakai klien tanpa key milik bot
// (lib/unlimitedai.cjs) dengan fallback endpoint blackbox tanpa key.
let UnlimitedAI = null
try { UnlimitedAI = require('../../lib/unlimitedai.cjs').UnlimitedAI } catch {}

const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.smart = db.data.raraOtherFun.smart || {}
      return db.data.raraOtherFun.smart
    }
  } catch {}
  MEM.smart = MEM.smart || {}
  return MEM.smart
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchJson(url, { timeoutMs = 15000, retries = 1 } = {}) {
  let last = null
  for (let a = 0; a <= retries; a++) {
    try {
      const c = new AbortController()
      const t = setTimeout(() => c.abort(), timeoutMs)
      const res = await fetch(url, { signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; wabot/1.0)' } })
      clearTimeout(t)
      if (res.status === 429 || res.status === 402) { last = new Error('RATE_LIMIT'); await sleep(1500 * (a + 1)); continue }
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return await res.json()
    } catch (e) { last = e; await sleep(500 * (a + 1)) }
  }
  throw last || new Error('fetch gagal')
}

async function askAI(prompt) {
  if (UnlimitedAI) {
    try {
      const r = await UnlimitedAI(prompt)
      if (r && String(r).trim()) return String(r)
    } catch {}
  }
  const j = await fetchJson('https://apiii-xrina.my.id/ai/blackbox-ai?text=' + encodeURIComponent(prompt), { retries: 1 })
  const t = j?.data?.response || j?.response
  if (typeof t === 'string' && t.trim()) return t
  throw new Error('AI tidak menjawab')
}

// ---- cipher ----
const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', ' ': '/' }
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))
function caesar(s, shift) {
  return s.replace(/[a-zA-Z]/g, (ch) => {
    const base = ch >= 'a' ? 97 : 65
    return String.fromCharCode(((ch.charCodeAt(0) - base + shift) % 26 + 26) % 26 + base)
  })
}
function cipherRun(mode, op, input) {
  const m = mode.toLowerCase()
  if (m === 'base64') {
    if (op === 'encode') return Buffer.from(input, 'utf8').toString('base64')
    return Buffer.from(input.replace(/\s/g, ''), 'base64').toString('utf8')
  }
  if (m === 'rot13') return caesar(input, 13)
  if (m === 'reverse') return [...input].reverse().join('')
  if (m === 'binary') {
    if (op === 'encode') return [...Buffer.from(input, 'utf8')].map((b) => b.toString(2).padStart(8, '0')).join(' ')
    return Buffer.from(input.trim().split(/\s+/).map((b) => parseInt(b, 2))).toString('utf8')
  }
  if (m === 'morse') {
    if (op === 'encode') return [...input.toUpperCase()].map((ch) => MORSE[ch] || ch).join(' ')
    return input.trim().split(/\s+/).map((c) => MORSE_REV[c] || c).join('')
  }
  if (m === 'caesar') {
    const shift = op === 'decode' ? -3 : 3
    return caesar(input, shift)
  }
  return null
}

// ---- debate / detective / drama data (ditulis ulang) ----
const DEBATE_TOPICS = [
  'Media sosial lebih banyak manfaat atau mudaratnya bagi pelajar?',
  'Apakah PR sekolah sebaiknya dihapuskan?',
  'Ujian nasional: masih relevan atau sudah ketinggalan zaman?',
  'Apakah AI akan menggantikan banyak pekerjaan manusia?',
  'Transportasi umum gratis: layak diterapkan di semua kota?',
  'Apakah game online merusak prestasi belajar?',
  'Sekolah daring vs tatap muka: mana yang lebih efektif?',
  'Apakah plastik sekali pakai harus dilarang total?'
]
const CASES = [
  { title: 'Kue yang Hilang', story: 'Kue ulang tahun Bu Ratna hilang dari meja dapur sebelum pesta. Tiga orang terakhir di dapur: Andi (tukang kebun), Sari (pembantu), dan Budi (anak Bu Ratna).', clues: ['Serbuk cokelat menempel di sepatu Andi.', 'Sari mengaku alergi cokelat.', 'Budi terlihat membawa kotak besar ke kamarnya.'], suspects: ['andi', 'sari', 'budi'], culprit: 'budi', reveal: 'Budi menyembunyikan kue untuk kejutan — ia ingin menghiasnya sendiri sebelum pesta.' },
  { title: 'Surat Misterius', story: 'Sebuah surat tanpa nama pengirim ditemukan di laci meja guru. Isinya hanya: "Aku tahu rahasiamu." Tiga orang punya kunci laci: Pak Dedi, Rina, dan Joko.', clues: ['Tinta surat sama dengan tinta pulpen Pak Dedi.', 'Rina sedang cuti di luar kota minggu ini.', 'Joko terlihat gugup saat ditanya soal laci.'], suspects: ['pak dedi', 'dedi', 'rina', 'joko'], culprit: 'joko', reveal: 'Joko menulis surat itu sebagai lelucon — ia meminjam pulpen Pak Dedi tanpa izin.' },
  { title: 'Jendela Pecah', story: 'Jendela perpustakaan pecah saat jam istirahat. Bola kasti ditemukan di lantai. Tiga anak bermain di halaman: Tono, Wati, dan Agus.', clues: ['Tono memakai sarung tangan bisbol.', 'Wati sedang membaca di pojok halaman.', 'Agus melempar bola paling jauh saat latihan.'], suspects: ['tono', 'wati', 'agus'], culprit: 'agus', reveal: 'Lemparan Agus terlalu kuat dan bola melayang ke jendela. Ia mengaku dan membantu membersihkan.' }
]
const DRAMAS = [
  { tokoh: ['Rani', 'Dimas', 'Ibu Rani'], konflik: 'Rani diam-diam diterima beasiswa ke luar negeri, tapi Dimas baru saja melamarnya dan Ibu Rani tidak setuju ia pergi jauh.' },
  { tokoh: ['Bimo', 'Sinta', 'Pak RT'], konflik: 'Bimo dituduh mencuri uang kas RT, padahal uang itu dipinjam Sinta untuk berobat ibunya tanpa sepengetahuan siapa pun.' },
  { tokoh: ['Alya', 'Fajar', 'Nadia'], konflik: 'Alya menemukan surat lama: Fajar ternyata pernah berjanji menikahi Nadia sebelum bertemu Alya.' },
  { tokoh: ['Raka', 'Dewi', 'Kakek Raka'], konflik: 'Raka harus memilih: menjual rumah warisan kakeknya untuk modal usaha, atau mempertahankannya demi Dewi yang tinggal di sana.' }
]

const COMMANDS = ['chatsummary', 'cipher', 'debateclub', 'detective', 'drama', 'fanfic']
const config = { name: 'chatsummary', alias: [...COMMANDS.slice(1), 'chts', 'dbt', 'dtc'], category: 'smart', description: 'Rangkum chat, sandi, debat, detektif, drama & fanfic', usage: 'chatsummary <teks> · cipher <mode> <encode|decode> <teks> · debateclub · detective · drama · fanfic <tema>' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'chts': 'chatsummary', 'dbt': 'debateclub', 'dtc': 'detective' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()

  if (cmd === 'cipher') {
    const parts = text.split(/\s+/)
    const mode = (parts[0] || '').toLowerCase()
    const op = (parts[1] || 'encode').toLowerCase()
    const input = parts.slice(2).join(' ')
    const modes = ['caesar', 'rot13', 'base64', 'morse', 'reverse', 'binary']
    if (!modes.includes(mode) || !input) {
      await m.reply(`🔐 *CIPHER*\n\nMode: ${modes.join(', ')}\nCara: ${p}cipher <mode> <encode|decode> <teks>\nContoh: ${p}cipher caesar encode halo dunia\nContoh: ${p}cipher base64 decode aGFsbw==\n\n_Caesar memakai geser 3 huruf._`)
      return
    }
    try {
      const out = cipherRun(mode, op, input)
      await m.reply(`🔐 *CIPHER — ${mode} ${op}*\n\n${out}`)
    } catch { await m.reply('❌ Gagal mengolah sandi. Periksa format inputmu.') }
    return
  }

  if (cmd === 'chatsummary') {
    if (text.length < 20) {
      await m.reply(`📋 *CHAT SUMMARY*\n\nTempel potongan chat yang mau dirangkum.\n\nCara: ${p}chatsummary <teks chat>\nContoh: ${p}chatsummary Budi: besok rapat jam 9. Ani: bawa laptop ya.\n\n_Bot merangkum jadi 3-5 poin utama._`)
      return
    }
    try {
      const r = await askAI(`Rangkum chat berikut dalam 3-5 poin utama. Bahasa Indonesia, ringkas.\n\n${text.slice(0, 2000)}`)
      await m.reply(`📋 *CHAT SUMMARY*\n\n${String(r).slice(0, 3500)}`)
    } catch (e) { await m.reply(`❌ Gagal merangkum: ${e?.message || e}`) }
    return
  }

  if (cmd === 'fanfic') {
    if (!text) { await m.reply(`📖 *FANFIC*\n\nCara: ${p}fanfic <tema / tokoh>\nContoh: ${p}fanfic dua sahabat yang bertemu lagi setelah 10 tahun`); return }
    try {
      const r = await askAI(`Tulis cerita pendek fanfic berbahasa Indonesia (maksimal 1200 karakter) dengan tema: "${text}". Buat alur yang hangat dan penutup yang manis.`)
      await m.reply(`📖 *FANFIC — ${text}*\n\n${String(r).slice(0, 3500)}`)
    } catch (e) { await m.reply(`❌ Gagal menulis fanfic: ${e?.message || e}`) }
    return
  }

  if (cmd === 'debateclub') {
    const key = 'debate:' + m.chat
    const low = text.toLowerCase()
    if (low.startsWith('mulai')) {
      const topic = text.slice(5).trim() || pick(DEBATE_TOPICS)
      st[key] = { topic, pro: [], kontra: [], started: Date.now() }
      await m.reply(`🎙️ *DEBATE CLUB*\n\nMosi: *${topic}*\n\nGabung tim dengan:\n${p}debateclub pro — tim PRO\n${p}debateclub kontra — tim KONTRA\nAkhiri dengan: ${p}debateclub selesai`)
      return
    }
    if (low === 'pro' || low === 'kontra') {
      const d = st[key]
      if (!d) { await m.reply(`🎙️ Belum ada debat. Mulai dulu: ${p}debateclub mulai <topik>`); return }
      const side = low === 'pro' ? 'pro' : 'kontra'
      const other = side === 'pro' ? 'kontra' : 'pro'
      d[other] = d[other].filter((x) => x !== m.sender)
      if (!d[side].includes(m.sender)) d[side].push(m.sender)
      await m.reply(`🎙️ Kamu bergabung tim *${side.toUpperCase()}*.\nPRO: ${d.pro.length} orang · KONTRA: ${d.kontra.length} orang\nMosi: ${d.topic}`)
      return
    }
    if (low === 'selesai') {
      const d = st[key]
      if (!d) { await m.reply('🎙️ Tidak ada debat aktif.'); return }
      delete st[key]
      try {
        const r = await askAI(`Kamu juri debat. Mosi: "${d.topic}". Tim PRO ${d.pro.length} orang, tim KONTRA ${d.kontra.length} orang. Beri penilaian singkat (maks 600 karakter): siapa yang argumennya lebih kuat secara umum dan kenapa, plus 1 tips debat. Bahasa Indonesia.`)
        await m.reply(`🏆 *DEBATE CLUB — HASIL*\n\nMosi: ${d.topic}\n\n${String(r).slice(0, 2000)}`)
      } catch { await m.reply(`🏆 *DEBATE CLUB — SELESAI*\n\nMosi: ${d.topic}\nPRO: ${d.pro.length} orang · KONTRA: ${d.kontra.length} orang\n\nTerima kasih sudah berdebat dengan sehat!`) }
      return
    }
    if (low === 'topik' || !text) {
      await m.reply(`🎙️ *DEBATE CLUB*\n\nTopik acak: *${pick(DEBATE_TOPICS)}*\n\nPerintah:\n${p}debateclub mulai <topik> — mulai debat\n${p}debateclub pro / kontra — gabung tim\n${p}debateclub selesai — akhiri & minta penilaian juri AI`)
      return
    }
    await m.reply(`🎙️ *DEBATE CLUB*\n\nPerintah: mulai, pro, kontra, selesai, topik.\nContoh: ${p}debateclub mulai Apakah PR harus dihapus?`)
    return
  }

  if (cmd === 'detective') {
    const key = 'case:' + m.chat
    const low = text.toLowerCase()
    if (low.startsWith('tebak')) {
      const c = st[key]
      if (!c) { await m.reply(`🔍 Belum ada kasus. Ketik ${p}detective untuk kasus baru.`); return }
      const guess = text.slice(5).trim().toLowerCase()
      if (!guess) { await m.reply(`🔍 Tebak siapa pelakunya. Tersangka: ${c.suspects.join(', ')}.\nCara: ${p}detective tebak <nama>`); return }
      if (c.culprit === guess || c.suspects.some((s) => s === guess && c.culprit.includes(guess))) {
        delete st[key]
        await m.reply(`🎉 *BENAR!* Pelakunya adalah *${c.culprit}*.\n\n${c.reveal}\n\nKetik ${p}detective untuk kasus baru.`)
      } else if (c.suspects.includes(guess)) {
        await m.reply(`❌ Bukan ${guess}. Periksa lagi petunjuknya:\n${c.clues.map((x, i) => `${i + 1}. ${x}`).join('\n')}`)
      } else {
        await m.reply(`🔍 "${guess}" bukan tersangka kasus ini. Tersangka: ${c.suspects.join(', ')}.`)
      }
      return
    }
    if (low === 'petunjuk' || low === 'clue') {
      const c = st[key]
      if (!c) { await m.reply(`🔍 Belum ada kasus. Ketik ${p}detective untuk kasus baru.`); return }
      await m.reply(`🔍 *PETUNJUK — ${c.title}*\n\n${c.clues.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nTersangka: ${c.suspects.join(', ')}\nTebak: ${p}detective tebak <nama>`)
      return
    }
    const c = pick(CASES)
    st[key] = c
    await m.reply(`🔍 *DETECTIVE — ${c.title}*\n\n${c.story}\n\nTersangka: ${c.suspects.join(', ')}\n\nLihat petunjuk: ${p}detective petunjuk\nTebak pelaku: ${p}detective tebak <nama>`)
    return
  }

  if (cmd === 'drama') {
    const d = pick(DRAMAS)
    await m.reply(`🎭 *DRAMA*\n\nTokoh: ${d.tokoh.join(', ')}\n\n${d.konflik}\n\n_Bagaimana kelanjutannya menurutmu? Lanjutkan ceritanya di chat! Ketik ${p}drama lagi untuk skenario lain._`)
    return
  }

  await m.reply(`🧠 *SMART*\n\n${p}chatsummary <teks> — rangkum chat (AI)\n${p}cipher <mode> <encode|decode> <teks> — sandi\n${p}debateclub — klub debat\n${p}detective — misteri detektif\n${p}drama — generator skenario drama\n${p}fanfic <tema> — cerita pendek (AI)`)
}

handler.command = [...COMMANDS, "chts", "dbt", "dtc"]
handler.help = ['chatsummary <teks>', 'cipher <mode> <encode|decode> <teks>', 'debateclub', 'detective', 'drama', 'fanfic <tema>']
handler.tags = ['smart']

module.exports = handler