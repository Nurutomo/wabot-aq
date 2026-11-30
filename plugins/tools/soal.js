// Migrated from plugins-foreign/rara-rewrite/rara-otherA-soal.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-soal.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-soal.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/education/examquestions.js): latihan soal ulangan
// SD/SMP/SMA/SMK — pilihan ganda + essay, bank soal lokal + API OpenTDB sebagai
// sumber tambahan. Ditulis ulang dari nol: bank soal pilihan ganda & essay
// ditulis sendiri (soal faktual umum), plus OpenTDB (tanpa key) bila bank lokal
// habis. Tanpa hook jawaban: satu perintah mengirim 1 soal, dijawab dengan
// `.soal jawab <A/B/C/D>`; essay dijawab `.soal jawabessay <teks>`.
// Skor tersimpan di store memori bersama (globalThis.__raraOtherA_edu) yang juga
// dibaca .edulb.
const axios = require('axios')

const COMMANDS = ['soal', 'soalujian']
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const config = {
  name: 'soalujian',
  alias: ['soal', 'slj'],
  category: 'education',
  description: 'Latihan soal ulangan SD/SMP/SMA/SMK — pilihan ganda + essay',
  usage: 'soal <jenjang> <mapel> [jumlah] | soal jawab <A/B/C/D> | soal essay <jenjang> <mapel> | soal jawabessay <teks> | soal skor | soal list'
}

const JENJANG = { sd: 'SD', smp: 'SMP', sma: 'SMA', smk: 'SMK' }

// Bank soal pilihan ganda — ditulis sendiri (fakta umum pelajaran sekolah)
const MC_BANK = {
  sd: {
    matematika: [
      { q: 'Berapakah hasil dari 24 + 36?', a: '60', o: ['50', '70', '61'] },
      { q: 'Berapakah hasil dari 100 - 47?', a: '53', o: ['63', '43', '57'] },
      { q: 'Berapakah hasil dari 8 x 7?', a: '56', o: ['54', '64', '48'] },
      { q: 'Berapakah hasil dari 81 : 9?', a: '9', o: ['8', '7', '10'] },
      { q: 'Bilangan prima antara 1 dan 10 adalah?', a: '2, 3, 5, 7', o: ['1, 3, 5, 7', '2, 4, 6, 8', '1, 2, 3, 5'] },
      { q: 'Berapakah 15% dari 200?', a: '30', o: ['20', '25', '35'] },
      { q: 'Keliling persegi dengan sisi 12 cm adalah?', a: '48 cm', o: ['24 cm', '144 cm', '36 cm'] },
      { q: 'Luas persegi panjang 10 cm x 6 cm adalah?', a: '60 cm²', o: ['16 cm²', '32 cm²', '120 cm²'] }
    ],
    ipa: [
      { q: 'Organ tubuh manusia untuk bernapas adalah?', a: 'Paru-paru', o: ['Jantung', 'Ginjal', 'Hati'] },
      { q: 'Hewan yang mengalami metamorfosis sempurna adalah?', a: 'Kupu-kupu', o: ['Cicak', 'Ular', 'Bebek'] },
      { q: 'Sumber energi terbesar di bumi adalah?', a: 'Matahari', o: ['Bulan', 'Bintang', 'Angin'] },
      { q: 'Tumbuhan membuat makanan melalui proses?', a: 'Fotosintesis', o: ['Respirasi', 'Transpirasi', 'Fermentasi'] },
      { q: 'Air mendidih pada suhu?', a: '100°C', o: ['50°C', '90°C', '212°C'] },
      { q: 'Planet terdekat dengan Matahari adalah?', a: 'Merkurius', o: ['Venus', 'Bumi', 'Mars'] }
    ],
    bindo: [
      { q: "Sinonim dari kata 'indah' adalah?", a: 'Cantik', o: ['Jelek', 'Buruk', 'Kotor'] },
      { q: "Antonim dari kata 'tinggi' adalah?", a: 'Rendah', o: ['Besar', 'Panjang', 'Lebar'] },
      { q: 'Kalimat tanya diakhiri dengan tanda?', a: 'Tanda tanya (?)', o: ['Tanda seru (!)', 'Tanda titik (.)', 'Tanda koma (,)'] },
      { q: 'Karangan yang menceritakan pengalaman pribadi disebut?', a: 'Narasi', o: ['Deskripsi', 'Argumentasi', 'Persuasi'] },
      { q: 'Pantun terdiri dari berapa baris?', a: '4 baris', o: ['2 baris', '3 baris', '8 baris'] }
    ]
  },
  smp: {
    matematika: [
      { q: 'Berapakah hasil dari (-8) + 15?', a: '7', o: ['-7', '23', '-23'] },
      { q: 'Berapakah nilai x jika 3x + 5 = 20?', a: '5', o: ['3', '4', '6'] },
      { q: 'Gradien garis y = 2x + 3 adalah?', a: '2', o: ['3', '-2', '5'] },
      { q: 'Luas lingkaran dengan jari-jari 7 cm adalah? (π = 22/7)', a: '154 cm²', o: ['44 cm²', '88 cm²', '308 cm²'] },
      { q: 'Berapakah hasil dari 2³ x 2²?', a: '32', o: ['16', '64', '8'] },
      { q: 'Himpunan bilangan bulat antara -2 dan 3 adalah?', a: '-1, 0, 1, 2', o: ['-2, -1, 0, 1', '0, 1, 2, 3', '-1, 0, 1'] }
    ],
    ipa: [
      { q: 'Satuan SI untuk gaya adalah?', a: 'Newton', o: ['Joule', 'Watt', 'Pascal'] },
      { q: 'Rumus kimia air adalah?', a: 'H2O', o: ['CO2', 'O2', 'NaCl'] },
      { q: 'Bagian sel yang mengatur seluruh kegiatan sel adalah?', a: 'Inti sel (nukleus)', o: ['Sitoplasma', 'Mitokondria', 'Membran sel'] },
      { q: 'Bunyi merambat paling cepat melalui?', a: 'Zat padat', o: ['Zat cair', 'Udara', 'Ruang hampa'] },
      { q: 'Gaya yang menarik benda ke pusat bumi disebut?', a: 'Gravitasi', o: ['Gesekan', 'Magnet', 'Otot'] }
    ],
    bindo: [
      { q: 'Kalimat yang predikatnya kata kerja disebut kalimat?', a: 'Verbal', o: ['Nominal', 'Pasif', 'Majemu'] },
      { q: 'Kata "berlari" termasuk kata?', a: 'Kerja', o: ['Benda', 'Sifat', 'Ganti'] },
      { q: 'Teks yang bertujuan meyakinkan pembaca disebut?', a: 'Persuasi', o: ['Narasi', 'Deskripsi', 'Eksposisi'] },
      { q: 'Lawan kata "rajin" adalah?', a: 'Malas', o: ['Pintar', 'Cepat', 'Kuat'] }
    ]
  },
  sma: {
    matematika: [
      { q: 'Turunan dari f(x) = x³ adalah?', a: '3x²', o: ['x²', '3x', 'x³'] },
      { q: 'Nilai dari log 100 adalah?', a: '2', o: ['1', '10', '0'] },
      { q: 'Berapakah limit x→0 dari sin x / x?', a: '1', o: ['0', '∞', 'Tidak ada'] },
      { q: 'Determinan matriks [[2,1],[3,4]] adalah?', a: '5', o: ['11', '2', '8'] },
      { q: 'Jumlah deret aritmatika 2+5+8+...+20 adalah?', a: '77', o: ['70', '84', '66'] }
    ],
    ipa: [
      { q: 'Hukum Newton II berbunyi?', a: 'F = m.a', o: ['F = m/v', 'E = m.c²', 'P = F/A'] },
      { q: 'Unsur dengan simbol Fe adalah?', a: 'Besi', o: ['Tembaga', 'Seng', 'Timah'] },
      { q: 'Proses pembentukan urine terjadi di?', a: 'Ginjal', o: ['Hati', 'Jantung', 'Paru-paru'] },
      { q: 'Kecepatan cahaya di ruang hampa adalah?', a: '3 x 10^8 m/s', o: ['3 x 10^6 m/s', '3 x 10^5 m/s', '3 x 10^7 m/s'] }
    ],
    bindo: [
      { q: 'Majas yang membandingkan dua hal dengan kata "bagai" disebut?', a: 'Simile', o: ['Metafora', 'Personifikasi', 'Hiperbola'] },
      { q: 'Penulisan kata baku dari "apotik" adalah?', a: 'Apotek', o: ['Apotik', 'Aphotek', 'Apotik'] },
      { q: 'Teks yang memaparkan langkah-langkah disebut?', a: 'Prosedur', o: ['Narasi', 'Deskripsi', 'Anekdot'] }
    ]
  },
  smk: {
    matematika: [
      { q: 'Berapakah hasil dari 15% dari 800.000?', a: '120.000', o: ['100.000', '150.000', '80.000'] },
      { q: 'Jika harga beli Rp50.000 dan untung 20%, harga jualnya?', a: 'Rp60.000', o: ['Rp55.000', 'Rp70.000', 'Rp65.000'] },
      { q: 'Median dari data 4, 6, 8, 10, 12 adalah?', a: '8', o: ['6', '10', '7'] },
      { q: 'Rata-rata dari 5, 7, 9, 11 adalah?', a: '8', o: ['7', '9', '10'] }
    ],
    ipa: [
      { q: 'Arus listrik diukur dalam satuan?', a: 'Ampere', o: ['Volt', 'Ohm', 'Watt'] },
      { q: 'Alat ukur tegangan listrik adalah?', a: 'Voltmeter', o: ['Amperemeter', 'Ohmmeter', 'Termometer'] },
      { q: 'Komponen elektronika yang menyimpan muatan listrik adalah?', a: 'Kapasitor', o: ['Resistor', 'Dioda', 'Transistor'] }
    ],
    bindo: [
      { q: 'Surat resmi ditulis dengan bahasa?', a: 'Baku dan formal', o: ['Gaul', 'Daerah', 'Campuran'] },
      { q: 'Bagian surat yang berisi tujuan penulisan disebut?', a: 'Isi surat', o: ['Kepala surat', 'Salam pembuka', 'Salam penutup'] }
    ]
  }
}
const ESSAY_BANK = {
  sd: { bindo: [{ q: 'Ceritakan pengalamanmu yang paling berkesan saat liburan. Minimal 3 kalimat.', kw: ['liburan', 'senang', 'pergi', 'keluarga', 'bermain'] }] },
  smp: { bindo: [{ q: 'Jelaskan mengapa menjaga kebersihan lingkungan itu penting. Minimal 3 kalimat.', kw: ['bersih', 'lingkungan', 'sampah', 'sehat', 'penyakit'] }] },
  sma: { bindo: [{ q: 'Tuliskan pendapatmu tentang penggunaan media sosial di kalangan pelajar. Minimal 3 kalimat.', kw: ['media', 'sosial', 'pelajar', 'manfaat', 'dampak'] }] },
  smk: { bindo: [{ q: 'Jelaskan pentingnya etika kerja di dunia industri. Minimal 3 kalimat.', kw: ['etika', 'kerja', 'disiplin', 'jujur', 'tanggung'] }] }
}
const OTDB_CAT = { ipa: 17, matematika: 19, bindo: 10, ips: 22 }

function eduStore() {
  if (!globalThis.__raraOtherA_edu) globalThis.__raraOtherA_edu = { scores: {}, active: {} }
  return globalThis.__raraOtherA_edu
}
function getScore(sender, name) {
  const s = eduStore().scores
  if (!s[sender]) s[sender] = { name: name || sender.split('@')[0], mcCorrect: 0, mcTotal: 0, essayTotal: 0, essayScore: 0 }
  return s[sender]
}
function shuffle(a) {
  const arr = [...a]
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]] }
  return arr
}
function decodeHtml(t) {
  return String(t || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&rsquo;/g, "'").replace(/&nbsp;/g, ' ')
}

async function fetchOpenTdb(mapel, count) {
  const url = `https://opentdb.com/api.php?amount=${count}&type=multiple${OTDB_CAT[mapel] ? `&category=${OTDB_CAT[mapel]}` : ''}`
  const res = await axios.get(url, { timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status !== 200 || res.data?.response_code !== 0) return []
  return (res.data.results || []).map((r) => ({ q: decodeHtml(r.question), a: decodeHtml(r.correct_answer), o: (r.incorrect_answers || []).map(decodeHtml) }))
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  const store = eduStore()
  const sender = m.sender

  if (sub === 'list' || sub === 'daftar' || !sub) {
    const lines = ['📝 *LATIHAN SOAL — DAFTAR*', '']
    for (const j of Object.keys(MC_BANK)) {
      lines.push(`▪ *${JENJANG[j]}*: ${Object.keys(MC_BANK[j]).join(', ')}`)
    }
    lines.push(
      '', `Cara: ${p}soal <jenjang> <mapel>`,
      `Contoh: ${p}soal sd matematika`,
      `Jawab: ${p}soal jawab <A/B/C/D>`,
      `Essay: ${p}soal essay <jenjang> <mapel>`,
      `Skor: ${p}soal skor`
    )
    await m.reply(lines.join('\n'))
    return
  }
  if (sub === 'jawab') {
    const active = store.active[sender]
    if (!active) { await m.reply(`Belum ada soal aktif. Minta soal dulu: ${p}soal sd matematika`); return }
    const letter = String(args[1] || '').toUpperCase()
    if (!['A', 'B', 'C', 'D'].includes(letter)) { await m.reply(`Jawab dengan huruf A–D. Contoh: ${p}soal jawab B`); return }
    const sc = getScore(sender, m.pushName)
    sc.mcTotal += 1
    const correct = active.options['ABCD'.indexOf(letter)] === active.answer
    if (correct) sc.mcCorrect += 1
    delete store.active[sender]
    await m.reply(
      correct
        ? `✅ *BENAR!*\n\nJawaban: ${active.answer}\nSkor PG kamu: ${sc.mcCorrect}/${sc.mcTotal} benar.`
        : `❌ *SALAH.*\n\nJawaban benar: *${active.answer}*\nSkor PG kamu: ${sc.mcCorrect}/${sc.mcTotal} benar.\n\nCoba lagi: ${p}soal ${active.jenjang} ${active.mapel}`
    )
    return
  }
  if (sub === 'essay') {
    const jenjang = String(args[1] || '').toLowerCase()
    const mapel = String(args[2] || '').toLowerCase()
    const bank = ESSAY_BANK[jenjang]?.[mapel]
    if (!bank) {
      await m.reply(`Essay tersedia untuk: sd/bindo, smp/bindo, sma/bindo, smk/bindo.\nContoh: ${p}soal essay sma bindo`)
      return
    }
    const item = bank[Math.floor(Math.random() * bank.length)]
    store.active[sender] = { kind: 'essay', item, jenjang, mapel }
    await m.reply(`✍️ *SOAL ESSAY — ${JENJANG[jenjang]} ${mapel.toUpperCase()}*\n\n${item.q}\n\nJawab: ${p}soal jawabessay <jawabanmu>`)
    return
  }
  if (sub === 'jawabessay') {
    const active = store.active[sender]
    if (!active || active.kind !== 'essay') { await m.reply(`Belum ada soal essay aktif. Minta dulu: ${p}soal essay sma bindo`); return }
    const answer = args.slice(1).join(' ')
    if (answer.length < 10) { await m.reply('Jawaban terlalu pendek. Tulis minimal 10 karakter.'); return }
    const low = answer.toLowerCase()
    const hits = active.item.kw.filter((k) => low.includes(k))
    const score = Math.min(100, Math.round((hits.length / active.item.kw.length) * 100))
    const sc = getScore(sender, m.pushName)
    sc.essayTotal += 1
    sc.essayScore += score
    delete store.active[sender]
    await m.reply(
      `✍️ *ESSAY DINILAI*\n\n` +
      `▪ Kata kunci ditemukan: ${hits.length}/${active.item.kw.length} (${hits.join(', ') || '—'})\n` +
      `▪ Nilai: *${score}/100*\n` +
      `▪ Rata-rata essay kamu: ${Math.round(sc.essayScore / sc.essayTotal)}/100`
    )
    return
  }
  if (sub === 'skor' || sub === 'score' || sub === 'profil') {
    const sc = store.scores[sender]
    if (!sc) { await m.reply(`Belum ada skor. Mulai: ${p}soal sd matematika`); return }
    const acc = sc.mcTotal ? Math.round((sc.mcCorrect / sc.mcTotal) * 100) : 0
    const avg = sc.essayTotal ? Math.round(sc.essayScore / sc.essayTotal) : 0
    await m.reply(
      `📊 *SKOR BELAJAR — ${sc.name}*\n\n` +
      `▪ Pilihan ganda: ${sc.mcCorrect}/${sc.mcTotal} benar (${acc}%)\n` +
      `▪ Essay: ${sc.essayTotal} soal, rata-rata ${avg}/100`
    )
    return
  }
  // soal baru: .soal <jenjang> <mapel> [jumlah=1]
  const jenjang = sub
  const mapel = String(args[1] || '').toLowerCase()
  if (!JENJANG[jenjang] || !MC_BANK[jenjang]?.[mapel]) {
    await m.reply(`Jenjang/mapel tidak dikenal.\nKetik ${p}soal list untuk daftar.\nContoh: ${p}soal sd matematika`)
    return
  }
  let pool = [...(MC_BANK[jenjang][mapel] || [])]
  if (!pool.length) {
    try { pool = await fetchOpenTdb(mapel, 5) } catch {}
  }
  if (!pool.length) { await m.reply('❌ Bank soal kosong dan OpenTDB tidak bisa dihubungi. Coba lagi nanti.'); return }
  const item = pool[Math.floor(Math.random() * pool.length)]
  const options = shuffle([item.a, ...item.o])
  store.active[sender] = { kind: 'mc', answer: item.a, options, jenjang, mapel }
  const letters = ['A', 'B', 'C', 'D']
  const lines = [`📝 *SOAL — ${JENJANG[jenjang]} ${mapel.toUpperCase()}*`, '', item.q, '']
  options.forEach((o, i) => lines.push(`${letters[i]}. ${o}`))
  lines.push('', `Jawab: ${p}soal jawab <A/B/C/D>`)
  await m.reply(lines.join('\n'))
}

handler.command = [...COMMANDS, "slj"]
handler.help = ['soal <jenjang> <mapel>', 'soal jawab <A/B/C/D>', 'soal skor']
handler.tags = ['education']

module.exports = handler