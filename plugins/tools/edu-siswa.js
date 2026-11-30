// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-edu.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-edu.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-edu.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: daftarsiswa (daftar siswa per chat), flashcard (kartu
// belajar + kuis), kalkulatornilai (hitung nilai & predikat), magang (cari
// lowongan magang via API publik tanpa key: Arbeitnow + Remotive), mindmap
// (peta konsep dari topik via AI tanpa key).
let UnlimitedAI = null
try { UnlimitedAI = require('../../lib/unlimitedai.cjs').UnlimitedAI } catch {}
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.edu = db.data.raraOtherFun.edu || {}
      return db.data.raraOtherFun.edu
    }
  } catch {}
  MEM.edu = MEM.edu || {}
  return MEM.edu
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
    try { const r = await UnlimitedAI(prompt); if (r && String(r).trim()) return String(r) } catch {}
  }
  const j = await fetchJson('https://apiii-xrina.my.id/ai/blackbox-ai?text=' + encodeURIComponent(prompt), { retries: 1 })
  const t = j?.data?.response || j?.response
  if (typeof t === 'string' && t.trim()) return t
  throw new Error('AI tidak menjawab')
}
function grade(n) {
  if (n >= 90) return 'A'
  if (n >= 80) return 'B'
  if (n >= 70) return 'C'
  if (n >= 60) return 'D'
  return 'E'
}

const COMMANDS = ['daftarsiswa', 'flashcard', 'kalkulatornilai', 'magang', 'mindmap']
const config = { name: 'daftarsiswa', alias: [...COMMANDS.slice(1), 'daa', 'fla', 'kl', 'mind'], category: 'education', description: 'Daftar siswa, flashcard, kalkulator nilai, magang & mindmap', usage: 'daftarsiswa · flashcard · kalkulatornilai <nilai> · magang <kata kunci> · mindmap <topik>' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'daa': 'daftarsiswa', 'fla': 'flashcard', 'kl': 'kalkulatornilai', 'mind': 'mindmap' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()

  if (cmd === 'daftarsiswa') {
    const key = 'siswa:' + m.chat
    const low = text.toLowerCase()
    if (low.startsWith('tambah ')) {
      const nama = text.slice(7).trim()
      if (!nama) { await m.reply(`Cara: ${p}daftarsiswa tambah <nama>`); return }
      st[key] = st[key] || []
      if (st[key].some((s) => s.toLowerCase() === nama.toLowerCase())) { await m.reply(`⚠️ ${nama} sudah ada di daftar.`); return }
      st[key].push(nama)
      await m.reply(`✅ ${nama} ditambahkan. Total siswa: ${st[key].length}.`)
      return
    }
    if (low.startsWith('hapus ')) {
      const nama = text.slice(6).trim()
      st[key] = (st[key] || []).filter((s) => s.toLowerCase() !== nama.toLowerCase())
      await m.reply(`🗑️ ${nama} dihapus dari daftar. Sisa: ${st[key].length} siswa.`)
      return
    }
    if (low === 'acak') {
      const list = st[key] || []
      if (!list.length) { await m.reply('📋 Daftar masih kosong.'); return }
      await m.reply(`🎲 Siswa terpilih: *${pick(list)}*`)
      return
    }
    const list = st[key] || []
    if (!list.length) {
      await m.reply(`📋 *DAFTAR SISWA*\n\nBelum ada siswa.\n\n${p}daftarsiswa tambah <nama> — tambah siswa\n${p}daftarsiswa hapus <nama> — hapus siswa\n${p}daftarsiswa acak — pilih siswa acak`)
      return
    }
    await m.reply(`📋 *DAFTAR SISWA* (${list.length})\n\n${list.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\n_Tambah: ${p}daftarsiswa tambah <nama> · Acak: ${p}daftarsiswa acak_`)
    return
  }

  if (cmd === 'flashcard') {
    const key = 'fc:' + m.sender
    const low = text.toLowerCase()
    if (low.startsWith('tambah ')) {
      const rest = text.slice(7).trim()
      const [q, a] = rest.split('|').map((s) => s?.trim())
      if (!q || !a) { await m.reply(`Cara: ${p}flashcard tambah <pertanyaan>|<jawaban>\nContoh: ${p}flashcard tambah Ibu kota Indonesia|Jakarta`); return }
      st[key] = st[key] || { cards: [], active: null }
      st[key].cards.push({ q, a })
      await m.reply(`✅ Kartu ditambahkan. Total kartumu: ${st[key].cards.length}.`)
      return
    }
    if (low === 'list' || low === 'daftar') {
      const d = st[key]
      if (!d?.cards?.length) { await m.reply(`🗂️ Kamu belum punya kartu.\n\nTambah: ${p}flashcard tambah <pertanyaan>|<jawaban>`); return }
      await m.reply(`🗂️ *FLASHCARD* (${d.cards.length})\n\n${d.cards.map((c, i) => `${i + 1}. ${c.q}`).join('\n')}\n\nMulai kuis: ${p}flashcard kuis`)
      return
    }
    if (low === 'kuis' || low === 'quiz') {
      const d = st[key]
      if (!d?.cards?.length) { await m.reply(`🗂️ Kamu belum punya kartu. Tambah dulu: ${p}flashcard tambah <pertanyaan>|<jawaban>`); return }
      const card = pick(d.cards)
      d.active = card
      await m.reply(`❓ *FLASHCARD KUIS*\n\n${card.q}\n\n_Jawab dengan: ${p}flashcard jawab <jawabanmu>_`)
      return
    }
    if (low.startsWith('jawab ')) {
      const d = st[key]
      if (!d?.active) { await m.reply(`❓ Belum ada soal aktif. Mulai: ${p}flashcard kuis`); return }
      const ans = text.slice(6).trim()
      const ok = ans.toLowerCase() === d.active.a.toLowerCase()
      const card = d.active
      d.active = null
      await m.reply(ok ? `✅ *BENAR!* Jawabannya memang "${card.a}".` : `❌ Belum tepat. Jawaban benar: "${card.a}".\n\nCoba lagi: ${p}flashcard kuis`)
      return
    }
    await m.reply(`🗂️ *FLASHCARD*\n\n${p}flashcard tambah <pertanyaan>|<jawaban>\n${p}flashcard list — lihat kartumu\n${p}flashcard kuis — mulai kuis\n${p}flashcard jawab <jawaban> — jawab soal aktif`)
    return
  }

  if (cmd === 'kalkulatornilai') {
    if (!text) {
      await m.reply(`🧮 *KALKULATOR NILAI*\n\nCara 1 (rata-rata): ${p}kalkulatornilai 80, 75, 90\nCara 2 (berbobot): ${p}kalkulatornilai tugas:80, uts:70, uas:90\nCara 3 (bobot khusus): ${p}kalkulatornilai tugas:80:20, uts:70:30, uas:90:50`)
      return
    }
    const items = text.split(',').map((s) => s.trim()).filter(Boolean)
    let total = 0
    let weightSum = 0
    const rows = []
    for (const it of items) {
      const parts = it.split(':').map((s) => s.trim())
      const val = parseFloat(parts[parts.length - 1] === '' ? NaN : parts[parts.length - (parts.length >= 3 ? 2 : 1)])
      if (parts.length >= 3) {
        const label = parts[0]
        const v = parseFloat(parts[1])
        const w = parseFloat(parts[2])
        if (isNaN(v) || isNaN(w)) { await m.reply('❌ Format tidak dikenali. Contoh: tugas:80:20, uts:70:30, uas:90:50'); return }
        total += v * w; weightSum += w; rows.push(`${label}: ${v} (bobot ${w})`)
      } else if (parts.length === 2) {
        const v = parseFloat(parts[1])
        if (isNaN(v)) { await m.reply('❌ Format tidak dikenali.'); return }
        total += v; weightSum += 1; rows.push(`${parts[0]}: ${v}`)
      } else {
        const v = parseFloat(parts[0])
        if (isNaN(v)) { await m.reply('❌ Nilai harus angka. Contoh: 80, 75, 90'); return }
        total += v; weightSum += 1; rows.push(`Nilai: ${v}`)
      }
    }
    if (!weightSum) { await m.reply('❌ Tidak ada nilai yang bisa dihitung.'); return }
    const avg = total / weightSum
    await m.reply(`🧮 *KALKULATOR NILAI*\n\n${rows.join('\n')}\n\nRata-rata: *${avg.toFixed(2)}*\nPredikat: *${grade(avg)}*\n${avg >= 70 ? '✅ Lulus.' : '⚠️ Di bawah batas lulus (70). Semangat belajar lagi!'}`)
    return
  }

  if (cmd === 'magang') {
    if (!text) { await m.reply(`💼 *MAGANG*\n\nCari lowongan magang / remote.\n\nCara: ${p}magang <kata kunci>\nContoh: ${p}magang desain\nContoh: ${p}magang marketing`); return }
    try {
      const [a, r] = await Promise.allSettled([
        fetchJson('https://www.arbeitnow.com/api/job-board-api?search=' + encodeURIComponent(text)),
        fetchJson('https://remotive.com/api/remote-jobs?search=' + encodeURIComponent(text))
      ])
      const jobs = []
      if (a.status === 'fulfilled') {
        for (const j of (a.value?.data || []).slice(0, 5)) jobs.push({ title: j.title, company: j.company_name, loc: (j.location || 'Remote'), url: j.url || 'https://www.arbeitnow.com' })
      }
      if (r.status === 'fulfilled') {
        for (const j of (r.value?.jobs || []).slice(0, 5)) jobs.push({ title: j.title, company: j.company_name, loc: j.candidate_required_location || 'Remote', url: j.url })
      }
      if (!jobs.length) { await m.reply(`💼 *MAGANG — ${text}*\n\nTidak ada lowongan yang cocok saat ini. Coba kata kunci lain.`); return }
      await m.reply(`💼 *MAGANG — ${text}* (${jobs.length})\n\n${jobs.map((j, i) => `${i + 1}. *${j.title}*\n   ${j.company} · ${j.loc}\n   ${j.url}`).join('\n\n')}`)
    } catch (e) { await m.reply(`❌ Gagal mencari lowongan: ${e?.message || e}`) }
    return
  }

  if (cmd === 'mindmap') {
    if (!text) { await m.reply(`🧠 *MINDMAP*\n\nCara: ${p}mindmap <topik>\nContoh: ${p}mindmap fotosintesis`); return }
    try {
      const r = await askAI(`Buat mindmap teks berbahasa Indonesia untuk topik: "${text}". Format: topik di tengah, lalu 4-6 cabang utama dengan 2-3 sub-poin tiap cabang. Gunakan indentasi dan simbol ├─ └─. Maksimal 1500 karakter, tanpa penjelasan tambahan.`)
      await m.reply(`🧠 *MINDMAP — ${text}*\n\n${String(r).slice(0, 3500)}`)
    } catch (e) { await m.reply(`❌ Gagal membuat mindmap: ${e?.message || e}`) }
    return
  }

  await m.reply(`🎓 *EDUKASI*\n\n${p}daftarsiswa — daftar siswa chat ini\n${p}flashcard — kartu belajar & kuis\n${p}kalkulatornilai <nilai> — hitung rata-rata & predikat\n${p}magang <kata kunci> — cari lowongan magang\n${p}mindmap <topik> — peta konsep (AI)`)
}

handler.command = [...COMMANDS, "daa", "fla", "kl", "mind"]
handler.help = ['daftarsiswa', 'flashcard', 'kalkulatornilai <nilai>', 'magang <kata kunci>', 'mindmap <topik>']
handler.tags = ['education']

module.exports = handler