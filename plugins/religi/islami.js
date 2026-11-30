// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-islami.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-islami.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-islami.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: aiislam (tanya-jawab Islam via AI tanpa key), bible
// (ayat Alkitab via bible-api.com tanpa key), islamquote (kutipan Islami),
// hafalan (tracker hafalan Quran), kisahrasul (kisah para rasul),
// malaikat (daftar malaikat), motivasiislam (motivasi Islami),
// sejarahislam (sejarah Islam). Ringkasan ditulis dari pengetahuan umum.
let UnlimitedAI = null
try { UnlimitedAI = require('../../lib/unlimitedai.cjs').UnlimitedAI } catch {}
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.islami = db.data.raraOtherFun.islami || {}
      return db.data.raraOtherFun.islami
    }
  } catch {}
  MEM.islami = MEM.islami || {}
  return MEM.islami
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function fetchJson(url, { timeoutMs = 20000, retries = 1 } = {}) {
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
    try { const r = await UnlimitedAI(prompt); if (r && String(r).trim()) return String(r) } catch {}
  }
  const j = await fetchJson('https://apiii-xrina.my.id/ai/blackbox-ai?text=' + encodeURIComponent(prompt), { retries: 1 })
  const t = j?.data?.response || j?.response
  if (typeof t === 'string' && t.trim()) return t
  throw new Error('AI tidak menjawab')
}
const QUOTES = [
  { q: 'Sebaik-baik kalian adalah yang mempelajari Al-Quran dan mengajarkannya.', s: 'HR. Bukhari' },
  { q: 'Barang siapa beriman kepada Allah dan hari akhir, hendaklah ia berkata baik atau diam.', s: 'HR. Bukhari & Muslim' },
  { q: 'Kebersihan adalah sebagian dari iman.', s: 'HR. Muslim' },
  { q: 'Orang yang kuat bukanlah yang pandai bergulat, melainkan yang mampu mengendalikan dirinya saat marah.', s: 'HR. Bukhari' },
  { q: 'Sesungguhnya Allah tidak melihat rupa dan harta kalian, tetapi melihat hati dan amal kalian.', s: 'HR. Muslim' },
  { q: 'Mudahkanlah, jangan dipersulit. Gembirakanlah, jangan membuat orang lari.', s: 'HR. Bukhari' },
  { q: 'Sebaik-baik manusia adalah yang paling bermanfaat bagi manusia lainnya.', s: 'HR. Ahmad' },
  { q: 'Doa adalah senjata orang mukmin.', s: 'HR. Hakim' }
]
const SURAHS = { 1: ['Al-Fatihah', 7], 2: ['Al-Baqarah', 286], 3: ['Ali Imran', 200], 36: ['Yasin', 83], 55: ['Ar-Rahman', 78], 56: ['Al-Waqiah', 96], 67: ['Al-Mulk', 30], 78: ['An-Naba', 40], 79: ['An-Naziat', 46], 80: ['Abasa', 42], 81: ['At-Takwir', 29], 82: ['Al-Infithar', 19], 83: ['Al-Muthaffifin', 36], 84: ['Al-Insyiqaq', 25], 85: ['Al-Buruj', 22], 86: ['Ath-Thariq', 17], 87: ["Al-A'la", 19], 88: ['Al-Ghasyiyah', 26], 89: ['Al-Fajr', 30], 90: ['Al-Balad', 20], 91: ['Asy-Syams', 15], 92: ['Al-Lail', 21], 93: ['Adh-Dhuha', 11], 94: ['Asy-Syarh', 8], 95: ['At-Tin', 8], 96: ['Al-Alaq', 19], 97: ['Al-Qadr', 5], 98: ['Al-Bayyinah', 8], 99: ['Az-Zalzalah', 8], 100: ['Al-Adiyat', 11], 101: ['Al-Qariah', 11], 102: ['At-Takatsur', 8], 103: ['Al-Ashr', 3], 104: ['Al-Humazah', 9], 105: ['Al-Fil', 5], 106: ['Quraisy', 4], 107: ["Al-Ma'un", 7], 108: ['Al-Kautsar', 3], 109: ['Al-Kafirun', 6], 110: ['An-Nashr', 3], 111: ['Al-Lahab', 5], 112: ['Al-Ikhlas', 4], 113: ['Al-Falaq', 5], 114: ['An-Nas', 6] }
const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60]
const KISAH_RASUL = {
  adam: 'Nabi Adam AS — manusia pertama. Diciptakan dari tanah, diajari nama-nama segala sesuatu. Setelah bertaubat dari kesalahannya, ia menjadi khalifah pertama di bumi.',
  idris: 'Nabi Idris AS — dikenal sebagai nabi yang pandai menulis dan berilmu. Ia diangkat ke tempat yang tinggi oleh Allah.',
  nuh: 'Nabi Nuh AS — berdakwah ratusan tahun, membangun bahtera, dan selamat dari banjir besar bersama orang-orang beriman.',
  hud: 'Nabi Hud AS — diutus kepada kaum Ad yang sombong dengan kekuatan mereka. Kaum yang ingkar dibinasakan angin kencang.',
  shalih: 'Nabi Shalih AS — diutus kepada kaum Tsamud. Mukjizatnya seekor unta betina; kaum yang membunuh unta itu dibinasakan.',
  ibrahim: 'Nabi Ibrahim AS — bapak para nabi. Menghancurkan berhala, diselamatkan dari api, dan meninggikan fondasi Ka\'bah bersama Ismail.',
  luth: 'Nabi Luth AS — diutus kepada kaum yang melakukan perbuatan keji. Kaum yang ingkar dibinasakan, sementara Luth dan pengikutnya diselamatkan.',
  ismail: 'Nabi Ismail AS — putra Ibrahim. Bersama ayahnya membangun Ka\'bah. Dikenal sabar saat hendak dikurbankan.',
  ishaq: 'Nabi Ishaq AS — putra Ibrahim dan Sarah, ayah Nabi Yakub, kakek Bani Israil.',
  yakub: 'Nabi Yakub AS — ayah Nabi Yusuf. Dikenal sabar menghadapi kehilangan Yusuf selama bertahun-tahun.',
  yusuf: 'Nabi Yusuf AS — dikenal tampan dan pandai menakwil mimpi. Setelah dibuang saudara-saudaranya, ia menjadi penguasa Mesir dan memaafkan mereka.',
  ayyub: 'Nabi Ayyub AS — teladan kesabaran. Diuji penyakit dan kehilangan harta, namun tetap bersyukur dan bersabar hingga Allah memulihkannya.',
  musa: 'Nabi Musa AS — diutus kepada Fir\'aun. Laut terbelah untuk Bani Israil; menerima Taurat di Bukit Tursina.',
  harun: 'Nabi Harun AS — saudara Musa, membantunya berdakwah kepada Fir\'aun dan Bani Israil.',
  daud: 'Nabi Daud AS — raja dan nabi, diberi Zabur. Mengalahkan Jalut dan dikenal suaranya yang merdu.',
  sulaiman: 'Nabi Sulaiman AS — putra Daud. Diberi kerajaan besar, memahami bahasa hewan, dan membangun istana megah.',
  yunus: 'Nabi Yunus AS — ditelan ikan besar setelah meninggalkan kaumnya. Bertaubat di dalam perut ikan dan kaumnya akhirnya beriman.',
  zakaria: 'Nabi Zakaria AS — berdoa memohon keturunan di usia senja; dikaruniai Yahya.',
  yahya: 'Nabi Yahya AS — putra Zakaria, dikenal zuhud dan berani menyampaikan kebenaran.',
  isa: 'Nabi Isa AS — lahir atas kuasa Allah. Berdakwah dengan mukjizat menyembuhkan orang sakit.',
  muhammad: 'Nabi Muhammad SAW — nabi terakhir, pembawa risalah Islam. Lahir 570 M di Makkah, menerima wahyu di Gua Hira, hijrah ke Madinah, dan wafat 632 M.'
}
const MALAIKAT = [
  { n: 'Jibril', t: 'Menyampaikan wahyu kepada para nabi.' },
  { n: 'Mikail', t: 'Mengatur rezeki dan hujan atas izin Allah.' },
  { n: 'Israfil', t: 'Meniup sangkakala pada hari kiamat.' },
  { n: 'Izrail (Malaikat Maut)', t: 'Mencabut nyawa atas perintah Allah.' },
  { n: 'Munkar', t: 'Menanyai manusia di alam kubur.' },
  { n: 'Nakir', t: 'Menanyai manusia di alam kubur.' },
  { n: 'Raqib', t: 'Mencatat amal baik manusia.' },
  { n: 'Atid', t: 'Mencatat amal buruk manusia.' },
  { n: 'Malik', t: 'Penjaga pintu neraka.' },
  { n: 'Ridwan', t: 'Penjaga pintu surga.' }
]
const SEJARAH = [
  { t: '570 M — Kelahiran Nabi Muhammad SAW', d: 'Lahir di Makkah pada Tahun Gajah, dari Bani Hasyim, putra Abdullah dan Aminah.' },
  { t: '610 M — Wahyu pertama', d: 'Nabi menerima wahyu pertama (QS. Al-Alaq 1-5) di Gua Hira saat berusia 40 tahun.' },
  { t: '613 M — Dakwah terbuka', d: 'Setelah tiga tahun dakwah sembunyi-sembunyi, Islam diserukan terbuka di Makkah.' },
  { t: '622 M — Hijrah ke Madinah', d: 'Nabi hijrah ke Yatsrib (Madinah). Peristiwa ini menjadi awal kalender Hijriah.' },
  { t: '624 M — Perang Badar', d: 'Kaum muslimin (313 orang) menang atas pasukan Quraisy yang jauh lebih besar.' },
  { t: '630 M — Fathu Makkah', d: 'Makkah ditaklukkan tanpa pertumpahan darah besar; Ka\'bah dibersihkan dari berhala.' },
  { t: '632 M — Haji Wada & wafat Nabi', d: 'Nabi menyampaikan khutbah perpisahan di Arafah, lalu wafat di Madinah pada tahun yang sama.' },
  { t: '632-634 M — Khalifah Abu Bakar', d: 'Khalifah pertama; menyatukan kembali jazirah Arab dan memulai pengumpulan Al-Quran.' },
  { t: '634-644 M — Khalifah Umar bin Khattab', d: 'Ekspansi besar ke Persia dan Syam; pembenahan administrasi negara Islam.' },
  { t: '644-656 M — Khalifah Utsman bin Affan', d: 'Mushaf Al-Quran dibakukan dalam satu bacaan resmi.' },
  { t: '656-661 M — Khalifah Ali bin Abi Thalib', d: 'Masa fitnah dan perang saudara; ibu kota dipindah ke Kufah.' },
  { t: '661-750 M — Dinasti Umayyah', d: 'Ibu kota Damaskus; Islam menyebar ke Spanyol di barat dan Asia Tengah di timur.' },
  { t: '750-1258 M — Dinasti Abbasiyah', d: 'Ibu kota Baghdad; masa keemasan ilmu pengetahuan Islam.' }
]
const BIBLE_VERSES = ['John 3:16', 'Psalm 23:1', 'Proverbs 3:5', 'Philippians 4:13', 'Psalm 119:105', 'Matthew 11:28', 'Romans 8:28', 'Joshua 1:9', 'Psalm 27:1', 'Isaiah 41:10']

const COMMANDS = ['aiislam', 'bible', 'islamquote', 'hafalan', 'kisahrasul', 'malaikat', 'motivasiislam', 'sejarahislam']
const config = { name: 'aiislam', alias: [...COMMANDS.slice(1), 'aiis', 'isl', 'haf', 'kis', 'mala', 'mot', 'sej'], category: 'islami', description: 'AI Islam, Bible, kutipan, hafalan, kisah rasul, malaikat, motivasi & sejarah', usage: 'aiislam <pertanyaan> · bible [referensi] · islamquote · hafalan · kisahrasul <nama> · malaikat · motivasiislam · sejarahislam' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aiis': 'aiislam', 'haf': 'hafalan', 'isl': 'islamquote', 'kis': 'kisahrasul', 'mala': 'malaikat', 'mot': 'motivasiislam', 'sej': 'sejarahislam' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()

  if (cmd === 'aiislam') {
    if (!text) { await m.reply(`🤖 *AI ISLAM*\n\nTanya apa saja seputar Islam.\n\nCara: ${p}aiislam <pertanyaan>\nContoh: ${p}aiislam Apa itu zakat?\nContoh: ${p}aiislam Bagaimana cara sholat tahajud?\n\n_Jawaban AI bisa keliru — verifikasi dengan ustaz / sumber tepercaya._`); return }
    try {
      const r = await askAI(`Jawab pertanyaan Islam berikut dengan benar, ringkas, dan sopan dalam Bahasa Indonesia. Jika pertanyaan tentang hukum, sebutkan bahwa ada perbedaan pendapat ulama bila ada. Pertanyaan: "${text}"`)
      await m.reply(`🤖 *AI ISLAM*\n\n${String(r).slice(0, 3500)}\n\n_Verifikasi jawaban dengan ustaz / sumber tepercaya._`)
    } catch (e) { await m.reply(`❌ Gagal menjawab: ${e?.message || e}`) }
    return
  }

  if (cmd === 'bible') {
    const ref = text || pick(BIBLE_VERSES)
    try {
      const j = await fetchJson('https://bible-api.com/' + encodeURIComponent(ref))
      const verses = j?.verses || []
      if (!verses.length) throw new Error('Ayat tidak ditemukan')
      const v = verses[0]
      await m.reply(`✝️ *BIBLE — ${j.reference}*\n\n"${String(v.text || '').trim()}"\n\n— ${v.book_name} ${v.chapter}:${v.verse} (${j.translation_name || 'WEB'})\n\n_Sumber: bible-api.com._`)
    } catch (e) { await m.reply(`❌ Gagal mengambil ayat: ${e?.message || e}\n\nContoh: ${p}bible John 3:16`) }
    return
  }

  if (cmd === 'islamquote') {
    const q = pick(QUOTES)
    await m.reply(`🕌 *QUOTES ISLAM*\n\n_"${q.q}"_\n— ${q.s}\n\n_Ketik ${p}islamquote lagi untuk kutipan lain._`)
    return
  }

  if (cmd === 'hafalan') {
    const key = 'haf:' + m.sender
    const low = text.toLowerCase()
    if (low.startsWith('add ') || low.startsWith('tambah ')) {
      const rest = text.replace(/^(add|tambah)\s+/i, '').trim()
      const [suratS, ayatS] = rest.split(/\s+/)
      const found = Object.entries(SURAHS).find(([n, [nama]]) => String(n) === suratS || nama.toLowerCase().includes((suratS || '').toLowerCase()))
      if (!found) { await m.reply(`Cara: ${p}hafalan add <surat> [ayat]\nContoh: ${p}hafalan add Al-Mulk\nContoh: ${p}hafalan add 67 1-5\n\nSurat yang didukung: ${Object.values(SURAHS).map((s) => s[0]).join(', ')}`); return }
      const [num, [nama, total]] = found
      st[key] = st[key] || []
      st[key].push({ surat: nama, nomor: Number(num), ayat: ayatS || `1-${total}`, level: 0, nextReview: Date.now() })
      await m.reply(`✅ Hafalan *${nama}* (${ayatS || `1-${total}`}) ditambahkan.\n\nReview dengan: ${p}hafalan review`)
      return
    }
    if (low === 'review') {
      const list = st[key] || []
      const due = list.filter((x) => x.nextReview <= Date.now())
      if (!due.length) { await m.reply(`📖 *HAFALAN — REVIEW*\n\nTidak ada hafalan yang jatuh tempo hari ini.\n\nTotal hafalanmu: ${list.length}`); return }
      const item = due[0]
      await m.reply(`📖 *HAFALAN — REVIEW*\n\nSaatnya mengulang: *${item.surat}* (${item.ayat})\n\nSudah diulang? Tandai:\n${p}hafalan done ${item.surat} — aku sudah mengulang\n${p}hafalan lupa ${item.surat} — aku lupa, ulangi dari awal`)
      return
    }
    if (low.startsWith('done ') || low.startsWith('lupa ')) {
      const isDone = low.startsWith('done ')
      const nama = text.replace(/^(done|lupa)\s+/i, '').trim().toLowerCase()
      const list = st[key] || []
      const item = list.find((x) => x.surat.toLowerCase().includes(nama))
      if (!item) { await m.reply('❌ Hafalan tidak ditemukan.'); return }
      if (isDone) {
        item.level = Math.min(item.level + 1, REVIEW_INTERVALS.length - 1)
        item.nextReview = Date.now() + REVIEW_INTERVALS[item.level] * 86400000
        await m.reply(`✅ Bagus! *${item.surat}* naik ke level ${item.level + 1}. Review berikutnya dalam ${REVIEW_INTERVALS[item.level]} hari.`)
      } else {
        item.level = 0
        item.nextReview = Date.now() + 86400000
        await m.reply(`💪 Tidak apa-apa! *${item.surat}* diulang dari awal. Review lagi besok.`)
      }
      return
    }
    if (low === 'progress' || low === 'list' || !text) {
      const list = st[key] || []
      if (!list.length) {
        await m.reply(`📖 *HAFALAN*\n\nBelum ada hafalan tercatat.\n\n${p}hafalan add <surat> [ayat] — tambah hafalan\n${p}hafalan review — lihat yang jatuh tempo\n${p}hafalan progress — lihat semua hafalan`)
        return
      }
      await m.reply(`📖 *HAFALAN* (${list.length})\n\n${list.map((x, i) => `${i + 1}. ${x.surat} (${x.ayat}) — level ${x.level + 1}/${REVIEW_INTERVALS.length}`).join('\n')}\n\n_Review: ${p}hafalan review_`)
      return
    }
    await m.reply(`📖 *HAFALAN*\n\n${p}hafalan add <surat> [ayat]\n${p}hafalan review\n${p}hafalan progress`)
    return
  }

  if (cmd === 'kisahrasul') {
    const q = text.toLowerCase()
    if (!q) {
      await m.reply(`📖 *KISAH RASUL*\n\nCara: ${p}kisahrasul <nama nabi/rasul>\nContoh: ${p}kisahrasul Yusuf\n\nNama: ${Object.keys(KISAH_RASUL).join(', ')}`)
      return
    }
    const key = Object.keys(KISAH_RASUL).find((k) => q.includes(k))
    if (!key) { await m.reply(`❌ Kisah "${text}" tidak ditemukan. Coba: ${Object.keys(KISAH_RASUL).join(', ')}`); return }
    await m.reply(`📖 *KISAH ${key.toUpperCase()}*\n\n${KISAH_RASUL[key]}\n\n_(Ringkasan — untuk kisah lengkap, baca kitab Qashashul Anbiya.)_`)
    return
  }

  if (cmd === 'malaikat') {
    const q = text.toLowerCase()
    if (q) {
      const found = MALAIKAT.find((x) => x.n.toLowerCase().includes(q))
      if (found) { await m.reply(`😇 *MALAIKAT ${found.n.toUpperCase()}*\n\nTugas: ${found.t}`); return }
    }
    await m.reply(`😇 *MALAIKAT*\n\n${MALAIKAT.map((x) => `• ${x.n} — ${x.t}`).join('\n')}\n\nDetail: ${p}malaikat <nama>`)
    return
  }

  if (cmd === 'motivasiislam') {
    try {
      const j = await fetchJson('https://api.alquran.cloud/v1/ayah/' + (1 + Math.floor(Math.random() * 6236)) + '/id.indonesian')
      const d = j?.data
      if (d?.text) {
        await m.reply(`🌙 *MOTIVASI ISLAM*\n\n"${d.translation || d.text}"\n\n— ${d.surah?.englishName || ''} (${d.surah?.number}:${d.numberInSurah})\n\n_Sumber: api.alquran.cloud._`)
        return
      }
      throw new Error('kosong')
    } catch {
      const q = pick(QUOTES)
      await m.reply(`🌙 *MOTIVASI ISLAM*\n\n_"${q.q}"_\n— ${q.s}`)
    }
    return
  }

  if (cmd === 'sejarahislam') {
    const q = text.toLowerCase()
    if (q && /^\d{3,4}/.test(q)) {
      const found = SEJARAH.find((s) => s.t.startsWith(q.slice(0, 4)) || s.t.includes(q))
      if (found) { await m.reply(`📜 *SEJARAH ISLAM*\n\n*${found.t}*\n${found.d}`); return }
    }
    await m.reply(`📜 *SEJARAH ISLAM*\n\n${SEJARAH.map((s) => `• ${s.t}`).join('\n')}\n\nDetail: ${p}sejarahislam <tahun>\nContoh: ${p}sejarahislam 622`)
    return
  }

  await m.reply(`🕌 *ISLAMI*\n\n${p}aiislam <pertanyaan> — tanya-jawab Islam (AI)\n${p}bible [referensi] — ayat Alkitab\n${p}islamquote — kutipan Islami\n${p}hafalan — tracker hafalan Quran\n${p}kisahrasul <nama> — kisah para rasul\n${p}malaikat — daftar malaikat\n${p}motivasiislam — motivasi Islami\n${p}sejarahislam — sejarah Islam`)
}

handler.command = [...COMMANDS, "aiis", "haf", "isl", "kis", "mala", "mot", "sej"]
handler.help = ['aiislam <pertanyaan>', 'bible [referensi]', 'islamquote', 'hafalan', 'kisahrasul <nama>', 'malaikat', 'motivasiislam', 'sejarahislam']
handler.tags = ['islami']

module.exports = handler