// Migrated from plugins-foreign/rara-rewrite/rara-otherA-essay.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-essay.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-essay.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/education/essayquestions.js): soal essay per jenjang
// & mapel, dinilai dari kata kunci jawaban. Bank essay ditulis sendiri (prompt +
// kata kunci, 4 jenjang x bindo). Jawab dengan `.essay jawab <teks>` — tanpa hook
// jawaban. Skor masuk store bersama yang dibaca .edulb.
const COMMANDS = ['essay', 'soalessay']

const config = {
  name: 'essay',
  alias: ['soalessay', 'soa'],
  category: 'education',
  description: 'Soal essay SD/SMP/SMA/SMK — dinilai dari kata kunci',
  usage: 'essay <jenjang> <mapel> | essay jawab <teks> | essay list'
}

const JENJANG = { sd: 'SD', smp: 'SMP', sma: 'SMA', smk: 'SMK' }
const ESSAY_BANK = {
  sd: {
    bindo: [
      { q: 'Ceritakan pengalamanmu yang paling berkesan saat liburan. Minimal 3 kalimat.', kw: ['liburan', 'senang', 'pergi', 'keluarga', 'bermain'] },
      { q: 'Jelaskan kegiatanmu di sekolah setiap hari Senin. Minimal 3 kalimat.', kw: ['upacara', 'senin', 'sekolah', 'bendera', 'belajar'] },
      { q: 'Ceritakan hewan peliharaan kesayanganmu. Minimal 3 kalimat.', kw: ['hewan', 'peliharaan', 'sayang', 'makan', 'bermain'] }
    ],
    ipa: [
      { q: 'Jelaskan mengapa kita harus makan makanan bergizi. Minimal 3 kalimat.', kw: ['gizi', 'sehat', 'vitamin', 'tubuh', 'kuat'] }
    ]
  },
  smp: {
    bindo: [
      { q: 'Jelaskan mengapa menjaga kebersihan lingkungan itu penting. Minimal 3 kalimat.', kw: ['bersih', 'lingkungan', 'sampah', 'sehat', 'penyakit'] },
      { q: 'Tuliskan pendapatmu tentang membaca buku di era digital. Minimal 3 kalimat.', kw: ['buku', 'membaca', 'digital', 'ilmu', 'manfaat'] }
    ],
    ipa: [
      { q: 'Jelaskan proses fotosintesis pada tumbuhan. Minimal 3 kalimat.', kw: ['fotosintesis', 'matahari', 'klorofil', 'oksigen', 'daun'] }
    ]
  },
  sma: {
    bindo: [
      { q: 'Tuliskan pendapatmu tentang penggunaan media sosial di kalangan pelajar. Minimal 3 kalimat.', kw: ['media', 'sosial', 'pelajar', 'manfaat', 'dampak'] },
      { q: 'Jelaskan pentingnya literasi digital bagi generasi muda. Minimal 3 kalimat.', kw: ['literasi', 'digital', 'informasi', 'hoaks', 'kritis'] }
    ],
    ipa: [
      { q: 'Jelaskan dampak pemanasan global bagi kehidupan. Minimal 3 kalimat.', kw: ['pemanasan', 'global', 'iklim', 'emisi', 'lingkungan'] }
    ]
  },
  smk: {
    bindo: [
      { q: 'Jelaskan pentingnya etika kerja di dunia industri. Minimal 3 kalimat.', kw: ['etika', 'kerja', 'disiplin', 'jujur', 'tanggung'] },
      { q: 'Tuliskan cara mempersiapkan diri menghadapi wawancara kerja. Minimal 3 kalimat.', kw: ['wawancara', 'kerja', 'persiapan', 'percaya', 'dokumen'] }
    ]
  }
}

function eduStore() {
  if (!globalThis.__raraOtherA_edu) globalThis.__raraOtherA_edu = { scores: {}, active: {} }
  return globalThis.__raraOtherA_edu
}
function getScore(sender, name) {
  const s = eduStore().scores
  if (!s[sender]) s[sender] = { name: name || sender.split('@')[0], mcCorrect: 0, mcTotal: 0, essayTotal: 0, essayScore: 0 }
  return s[sender]
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  const store = eduStore()
  const sender = m.sender
  if (sub === 'list' || sub === 'daftar' || !sub) {
    const lines = ['✍️ *SOAL ESSAY — DAFTAR*', '']
    for (const j of Object.keys(ESSAY_BANK)) lines.push(`▪ *${JENJANG[j]}*: ${Object.keys(ESSAY_BANK[j]).join(', ')}`)
    lines.push('', `Cara: ${p}essay <jenjang> <mapel>`, `Contoh: ${p}essay sma bindo`, `Jawab: ${p}essay jawab <jawabanmu>`)
    await m.reply(lines.join('\n'))
    return
  }
  if (sub === 'jawab') {
    const active = store.active[sender]
    if (!active || active.kind !== 'essay') { await m.reply(`Belum ada soal essay aktif. Minta dulu: ${p}essay sma bindo`); return }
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
  const jenjang = sub
  const mapel = String(args[1] || '').toLowerCase()
  const bank = ESSAY_BANK[jenjang]?.[mapel]
  if (!bank) {
    await m.reply(`Essay tidak tersedia untuk ${jenjang} ${mapel}.\nKetik ${p}essay list untuk daftar.`)
    return
  }
  const item = bank[Math.floor(Math.random() * bank.length)]
  store.active[sender] = { kind: 'essay', item, jenjang, mapel }
  await m.reply(`✍️ *SOAL ESSAY — ${JENJANG[jenjang]} ${mapel.toUpperCase()}*\n\n${item.q}\n\nJawab: ${p}essay jawab <jawabanmu>`)
}

handler.command = [...COMMANDS, "soa"]
handler.help = ['essay <jenjang> <mapel>', 'essay jawab <teks>']
handler.tags = ['education']

module.exports = handler