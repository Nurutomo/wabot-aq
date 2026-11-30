// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-funtextA.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-funtextA.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-funtextA.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: colorblind (tes buta warna sederhana berbasis teks —
// BUKAN diagnosis medis), figlet/asciiart (banner huruf blok), chatdna (analisa
// pola chat dari teks), x-mas (ucapan Natal + hitung mundur), happyemoji,
// joke (JokeAPI safe-mode + fallback lokal), neverhave, nyindir, pepatah,
// pohon (game menanam pohon).
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.funA = db.data.raraOtherFun.funA || {}
      return db.data.raraOtherFun.funA
    }
  } catch {}
  MEM.funA = MEM.funA || {}
  return MEM.funA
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
// Font blok 3 baris (ditulis sendiri) untuk A-Z, 0-9, spasi.
const FONT = {
  A: [' █ ', '█ █', '███'], B: ['██ ', '███', '██ '], C: [' ██', '█  ', ' ██'], D: ['██ ', '█ █', '██ '],
  E: ['███', '██ ', '███'], F: ['███', '██ ', '█  '], G: [' ██', '█ █', ' ██'], H: ['█ █', '███', '█ █'],
  I: ['███', ' █ ', '███'], J: [' ██', '  █', '██ '], K: ['█ █', '██ ', '█ █'], L: ['█  ', '█  ', '███'],
  M: ['█ █', '███', '█ █'], N: ['█ █', '███', '█ █'], O: [' █ ', '█ █', ' █ '], P: ['██ ', '███', '█  '],
  Q: [' █ ', '█ █', ' ██'], R: ['██ ', '███', '█ █'], S: [' ██', ' █ ', '██ '], T: ['███', ' █ ', ' █ '],
  U: ['█ █', '█ █', '███'], V: ['█ █', '█ █', ' █ '], W: ['█ █', '███', '█ █'], X: ['█ █', ' █ ', '█ █'],
  Y: ['█ █', ' █ ', ' █ '], Z: ['███', ' █ ', '███'], ' ': ['   ', '   ', '   '],
  0: [' ██', '█ █', ' ██'], 1: [' █ ', ' █ ', ' █ '], 2: ['██ ', ' █ ', '███'], 3: ['██ ', ' ██', '██ '],
  4: ['█ █', '███', '  █'], 5: ['███', '██ ', ' ██'], 6: ['██ ', '███', '██ '], 7: ['███', '  █', '  █'],
  8: [' ██', '███', ' ██'], 9: [' ██', '███', '  █'], '!': [' █ ', ' █ ', '   '], '?': ['██ ', ' █ ', '   '],
  '.': ['   ', '   ', ' █ '], '-': ['   ', '███', '   ']
}
function figletize(s) {
  const rows = ['', '', '']
  for (const ch of s.toUpperCase().slice(0, 12)) {
    const g = FONT[ch] || FONT[' ']
    for (let i = 0; i < 3; i++) rows[i] += g[i] + ' '
  }
  return '```\n' + rows.join('\n') + '\n```'
}
const COLOR_Q = [
  { q: 'Emoji hati apa yang berwarna MERAH?', opts: ['A. 💚', 'B. ❤️', 'C. 💙', 'D. 💛'], ans: 'b' },
  { q: 'Warna apa hasil campuran biru + kuning?', opts: ['A. Ungu', 'B. Oranye', 'C. Hijau', 'D. Cokelat'], ans: 'c' },
  { q: 'Buah apa yang identik dengan warna oranye?', opts: ['A. Pisang', 'B. Jeruk', 'C. Anggur', 'D. Apel'], ans: 'b' },
  { q: 'Langit cerah di siang hari biasanya berwarna?', opts: ['A. Biru', 'B. Hijau', 'C. Merah', 'D. Hitam'], ans: 'a' },
  { q: 'Warna apa yang dipakai lampu "berhenti" di lalu lintas?', opts: ['A. Hijau', 'B. Kuning', 'C. Merah', 'D. Biru'], ans: 'c' }
]
const HAPPY = ['😄😄😄', '🥳🎉✨', '😁🌞🌈', '🤩💖⭐', '😆🎈🎊', '🙂🌻☀️', '😊💐🌸', '🤗❤️🌟', '😃🍀🌺', '🥰💕🦋']
const NEVER = [
  'Aku tidak pernah begadang sampai subuh untuk main game.',
  'Aku tidak pernah pura-pura sakit supaya tidak sekolah/kerja.',
  'Aku tidak pernah stalking mantan sampai ke postingan tahun 2019.',
  'Aku tidak pernah makan mie instan 3x sehari.',
  'Aku tidak pernah ketiduran saat kelas online.',
  'Aku tidak pernah menyanyikan lagu di kamar mandi seolah konser.',
  'Aku tidak pernah mengirim chat ke orang yang salah.',
  'Aku tidak pernah pura-pura tidak melihat teman di jalan.',
  'Aku tidak pernah menghabiskan uang jajan dalam sehari.',
  'Aku tidak pernah berbicara sendiri di depan cermin.'
]
const NYINDIR = [
  'Katanya sibuk, tapi story-nya update tiap jam. Sibuk apa sibuk pencitraan?',
  'Ada yang bilang mau berubah, tapi yang berubah cuma foto profilnya.',
  'Jangan sok kuat, charger aja kamu cari tiap 10 menit.',
  'Katanya tidak peduli, tapi stalking-nya rajin banget.',
  'Ada orang yang kalau ditanya "kapan nikah" langsung ganti topik ke cuaca.',
  'Katanya hemat, tapi keranjang belanjanya penuh terus.',
  'Dia bilang "terserah", padahal itu artinya "coba tebak sendiri".',
  'Ada yang rajin olahraga... jarinya, buat scroll HP.'
]
const PEPA = [
  'Air beriak tanda tak dalam.',
  'Bagai air di daun talas.',
  'Sedia payung sebelum hujan.',
  'Sedikit-sedikit, lama-lama menjadi bukit.',
  'Tak kenal maka tak sayang.',
  'Bersatu kita teguh, bercerai kita runtuh.',
  'Rajin pangkal pandai, hemat pangkal kaya.',
  'Tong kosong nyaring bunyinya.',
  'Bagai kacang lupa kulitnya.',
  'Sepandai-pandai tupai melompat, akhirnya jatuh juga.'
]
const LOCAL_JOKES = [
  'Kenapa komputer tidak bisa berenang? Karena dia takut tenggelam dalam data. 💻',
  'Apa yang dikatakan pensil ke penghapus? "Kamu selalu memperbaiki kesalahanku." ✏️'
]
const TREE_STAGES = ['🌱 Benih', '🌿 Kecambah', '🌳 Pohon muda', '🌲 Pohon besar', '🌸 Pohon berbunga']

const COMMANDS = ['butawarna', 'colorblindtest', 'ishihara', 'teswarna', 'asciiart', 'figlet', 'chatdna', 'dnachat', 'x-mas', 'happyemoji', 'joke', 'neverhave', 'nyindir', 'pepatah', 'pohon']
const config = { name: 'colorblindtest', alias: [...COMMANDS.slice(1), 'but', 'colo', 'ish', 'tesw', 'asc', 'chtd', 'dn', 'happ', 'nev', 'nyi', 'pep'], category: 'fun', description: 'Tes warna, ascii art, DNA chat, Natal, joke, never have, nyindir, pepatah & pohon', usage: 'teswarna · figlet <teks> · chatdna <teks> · x-mas · joke · neverhave · nyindir · pepatah · pohon' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'asc': 'asciiart', 'but': 'butawarna', 'chtd': 'chatdna', 'colo': 'colorblindtest', 'dn': 'dnachat', 'happ': 'happyemoji', 'ish': 'ishihara', 'nev': 'neverhave', 'nyi': 'nyindir', 'pep': 'pepatah', 'tesw': 'teswarna' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()
  const low = text.toLowerCase()

  if (['butawarna', 'colorblindtest', 'ishihara', 'teswarna'].includes(cmd)) {
    const key = 'color:' + m.chat
    if (/^[a-d]$/.test(low) && st[key]) {
      const cur = st[key]
      const ok = low === cur.ans
      cur.answered = (cur.answered || 0) + 1
      cur.score = (cur.score || 0) + (ok ? 1 : 0)
      const total = cur.total || 3
      if (cur.answered >= total) {
        const score = cur.score
        delete st[key]
        await m.reply(`🎨 *TES WARNA — SELESAI*\n\nSkormu: *${score}/${total}*\n\n${score === total ? '✅ Semua benar! Penglihatan warnamu tampak normal pada tes sederhana ini.' : score >= 2 ? '⚠️ Hampir semua benar. Satu-dua meleset masih wajar pada tes teks.' : '⚠️ Banyak jawaban meleset. Ini HANYA permainan teks — bukan diagnosis buta warna. Untuk pemeriksaan sungguhan, konsultasikan ke dokter mata dengan tes Ishihara asli.'}`)
        return
      }
      const q = pick(COLOR_Q)
      st[key].q = q
      await m.reply(`${ok ? '✅ Benar!' : `❌ Salah. Jawaban benar: ${cur.ans.toUpperCase()}.`}\n\nSoal ${cur.answered + 1}/${total}: ${q.q}\n\n${q.opts.join('\n')}\n\n_Jawab: ${p}teswarna <a/b/c/d>_`)
      return
    }
    if (st[key]) {
      await m.reply(`🎨 Tes sedang berjalan. Jawab soal aktif dengan ${p}teswarna <a/b/c/d>.\n\n${st[key].q.q}\n\n${st[key].q.opts.join('\n')}`)
      return
    }
    const q = pick(COLOR_Q)
    st[key] = { q, answered: 0, score: 0, total: 3 }
    await m.reply(`🎨 *TES WARNA*\n\nTes sederhana 3 soal tentang warna (teks, bukan pelat Ishihara asli).\n\nSoal 1/3: ${q.q}\n\n${q.opts.join('\n')}\n\n_Jawab: ${p}teswarna <a/b/c/d>_\n\n_Ini permainan — bukan diagnosis medis._`)
    return
  }

  if (['ascii', 'asciiart', 'figlet'].includes(cmd)) {
    if (!text) { await m.reply(`🔤 *FIGLET / ASCII ART*\n\nCara: ${p}figlet <teks>\nContoh: ${p}figlet HALO\n\n_Maks 12 karakter, huruf & angka._`); return }
    await m.reply(`🔤 *ASCII ART — ${text.toUpperCase()}*\n\n${figletize(text)}`)
    return
  }

  if (cmd === 'chatdna' || cmd === 'dnachat') {
    if (text.length < 3) {
      await m.reply(`🧬 *CHAT DNA*\n\nAnalisa pola chat dari sebuah teks.\n\nCara: ${p}chatdna <teks>\nContoh: ${p}chatdna wkwkwk aku senang banget hari ini!!! 😂😂`)
      return
    }
    const words = text.split(/\s+/).length
    const emojis = (text.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length
    const caps = (text.match(/[A-Z]/g) || []).length
    const excl = (text.match(/!/g) || []).length
    const laugh = (text.match(/wkwk|haha|hehe|lol/gi) || []).length
    const traits = []
    if (laugh > 0) traits.push('Humoris (sering ketawa di chat)')
    if (emojis >= 3) traits.push('Ekspresif (banyak emoji)')
    else if (emojis === 0) traits.push('To-the-point (tanpa emoji)')
    if (caps / Math.max(1, text.length) > 0.15) traits.push('Emosional (banyak huruf besar)')
    if (excl >= 2) traits.push('Antusias (banyak tanda seru)')
    if (words > 30) traits.push('Cerewet (pesan panjang)')
    else if (words < 5) traits.push('Singkat & padat')
    if (!traits.length) traits.push('Kalem & seimbang')
    const energy = Math.min(100, 20 + emojis * 8 + laugh * 10 + excl * 5 + Math.min(30, words))
    await m.reply(`🧬 *CHAT DNA*\n\nTeks dianalisa: ${words} kata · ${emojis} emoji · ${laugh} tawa\n\nSifat terdeteksi:\n${traits.map((t) => '• ' + t).join('\n')}\n\nEnergi chat: ${energy}% ${'█'.repeat(Math.round(energy / 10)) + '░'.repeat(10 - Math.round(energy / 10))}\n\n_Analisis pola teks lokal — hiburan, bukan psikotes._`)
    return
  }

  if (cmd === 'x-mas') {
    const now = new Date(Date.now() + 7 * 3600 * 1000)
    const year = now.getUTCMonth() === 11 && now.getUTCDate() > 25 ? now.getUTCFullYear() + 1 : now.getUTCFullYear()
    const xmas = Date.UTC(year, 11, 25)
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    const days = Math.round((xmas - today) / 86400000)
    const season = now.getUTCMonth() === 11
    await m.reply(`🎄 *X-MAS*\n\nHai *${m.pushName || 'Kamu'}*!\n${season ? '🎅 Musim Natal aktif!' : `⏳ ${days} hari lagi menuju Natal ${year}.`}\n\nSelamat Natal! 🎄\nDamai dan bahagia selalu.\n\n_Ketik ${p}x-mas kapan saja untuk ucapan Natal._`)
    return
  }

  if (cmd === 'happyemoji') {
    await m.reply(`😊 *HAPPY EMOJI*\n\n${pick(HAPPY)}\n\n_Semoga harimu secerah emoji ini!_`)
    return
  }

  if (cmd === 'joke') {
    try {
      const j = await fetchJson('https://v2.jokeapi.dev/joke/Any?safe-mode&type=twopart&lang=en')
      if (j?.setup && j?.delivery) {
        await m.reply(`😂 *JOKE*\n\n${j.setup}\n${j.delivery}\n\n_(JokeAPI — safe mode, bahasa Inggris)_`)
        return
      }
      throw new Error('format tak dikenal')
    } catch {
      await m.reply(`😂 *JOKE*\n\n${pick(LOCAL_JOKES)}`)
    }
    return
  }

  if (cmd === 'neverhave') {
    await m.reply(`🙈 *NEVER HAVE I EVER*\n\n${pick(NEVER)}\n\n_Yang pernah, angkat tangan! 🙋 Ketik ${p}neverhave lagi untuk pernyataan lain._`)
    return
  }

  if (cmd === 'nyindir') {
    const target = (m.mentionedJid || [])[0]
    await m.reply(`😏 *NYINDIR*\n\n${pick(NYINDIR)}\n\n${target ? `Ditujukan untuk @${target.split('@')[0]} (bercanda ya!).` : '_Tag seseorang untuk menyindirnya dengan sopan._'}`)
    return
  }

  if (cmd === 'pepatah') {
    await m.reply(`📜 *PEPATAH*\n\n_"${pick(PEPA)}"_\n\n_Ketik ${p}pepatah lagi untuk pepatah lain._`)
    return
  }

  if (cmd === 'pohon') {
    const key = 'tree:' + m.sender
    if (low === 'siram' || low === 'tanam' || low === 'rawat') {
      const t = st[key] || { stage: 0, water: 0 }
      t.water++
      if (t.water >= 3 && t.stage < TREE_STAGES.length - 1) { t.stage++; t.water = 0 }
      st[key] = t
      await m.reply(`🌱 *POHONKU*\n\n${TREE_STAGES[t.stage]}\nAir: ${'💧'.repeat(t.water)}${'·'.repeat(3 - t.water)}\n\n${t.stage >= TREE_STAGES.length - 1 ? '🎉 Pohonmu sudah berbunga! Kamu master berkebun!' : `Siram ${3 - t.water}x lagi untuk tumbuh ke tahap berikutnya.\n\nPerintah: ${p}pohon siram`}`)
      return
    }
    const t = st[key]
    if (!t) {
      st[key] = { stage: 0, water: 0 }
      await m.reply(`🌱 *POHONKU*\n\nKamu menanam benih! 🌱\n\nSiram dengan: ${p}pohon siram (3x siram = naik 1 tahap)\nTahapan: ${TREE_STAGES.join(' → ')}`)
      return
    }
    await m.reply(`🌱 *POHONKU*\n\n${TREE_STAGES[t.stage]}\nAir: ${'💧'.repeat(t.water)}${'·'.repeat(3 - t.water)}\n\nSiram: ${p}pohon siram`)
    return
  }

  await m.reply(`🎉 *FUN*\n\n${p}teswarna — tes warna sederhana\n${p}figlet <teks> — ascii art\n${p}chatdna <teks> — analisa pola chat\n${p}x-mas — ucapan & hitung mundur Natal\n${p}happyemoji — emoji bahagia\n${p}joke — lawakan (JokeAPI)\n${p}neverhave — never have I ever\n${p}nyindir — sindiran lucu\n${p}pepatah — pepatah Indonesia\n${p}pohon — tanam & rawat pohon`)
}

handler.command = [...COMMANDS, "asc", "but", "chtd", "colo", "dn", "happ", "ish", "nev", "nyi", "pep", "tesw"]
handler.help = ['teswarna', 'figlet <teks>', 'chatdna <teks>', 'x-mas', 'happyemoji', 'joke', 'neverhave', 'nyindir', 'pepatah', 'pohon']
handler.tags = ['fun']

module.exports = handler