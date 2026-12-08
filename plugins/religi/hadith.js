// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-hadith.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-hadith.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-hadith.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: hadisnabi & hadith (ambil hadis), sunnah (praktik sunnah
// harian — sumber sunnah.com butuh key, diganti sumber publik tanpa key),
// ummah (hadis dari UmmahAPI — endpoint /api/hadith mati 404, diganti sumber
// publik yang sama: koleksi hadis fawazahmed0 via jsDelivr, tanpa key).
// Sumber: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/
// (dicek live dari VPS 2026-11-29: eng-bukhari/1.json 200).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function fetchJson(url, { timeoutMs = 25000, retries = 1 } = {}) {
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
const BOOKS = {
  bukhari: { ind: 'ind-bukhari', eng: 'eng-bukhari', name: 'Shahih al-Bukhari' },
  muslim: { ind: 'ind-muslim', eng: 'eng-muslim', name: 'Shahih Muslim' },
  abudawud: { ind: 'ind-abudawud', eng: 'eng-abudawud', name: 'Sunan Abu Dawud' },
  tirmidzi: { ind: 'ind-tirmidzi', eng: 'eng-tirmidzi', name: 'Jami at-Tirmidzi' },
  nasai: { ind: 'ind-nasai', eng: 'eng-nasai', name: "Sunan an-Nasa'i" },
  ibnumajah: { ind: 'ind-ibnumajah', eng: 'eng-ibnumajah', name: 'Sunan Ibnu Majah' },
  malik: { ind: 'ind-malik', eng: 'eng-malik', name: 'Muwaththa Malik' }
}
const CDN = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions'
async function getHadith(bookKey, chapter) {
  const b = BOOKS[bookKey]
  for (const ed of [b.ind, b.eng]) {
    try {
      const j = await fetchJson(`${CDN}/${ed}/${chapter}.json`)
      if (j?.hadiths?.length) return { j, lang: ed.startsWith('ind') ? 'id' : 'en' }
    } catch {}
  }
  return null
}
function formatHadith(h, bookName, chapter, lang) {
  const num = h.hadithnumber ?? h.arabicnumber ?? '-'
  const text = lang === 'id' ? (h.text || '') : (h.text || '')
  const arabic = h.arabic || ''
  return `📜 *HADIS — ${bookName} (Bab ${chapter}, No. ${num})*\n\n${arabic ? arabic + '\n\n' : ''}${text ? `"${String(text).slice(0, 1500)}"` : '(teks tidak tersedia)'}\n\n_Sumber: fawazahmed0/hadith-api (${lang === 'id' ? 'terjemahan Indonesia' : 'terjemahan Inggris'})._`
}
const SUNNAH_LIST = [
  { t: 'Bangun sebelum Subuh & sholat tahajud', d: 'Nabi SAW biasa bangun malam untuk sholat (HR. Bukhari).' },
  { t: 'Bersiwak sebelum sholat', d: 'Nabi SAW bersiwak setiap hendak sholat (HR. Bukhari).' },
  { t: 'Makan dengan tangan kanan & membaca basmalah', d: 'Nabi SAW bersabda: "Makanlah dengan tangan kananmu" (HR. Muslim).' },
  { t: 'Tidur miring ke kanan & berdoa sebelum tidur', d: 'Nabi SAW tidur miring ke kanan dan berdoa (HR. Bukhari).' },
  { t: 'Tersenyum kepada saudaramu', d: '"Senyummu kepada saudaramu adalah sedekah" (HR. Tirmidzi).' },
  { t: 'Mengucapkan salam saat bertemu', d: 'Nabi SAW menganjurkan menyebarkan salam (HR. Muslim).' },
  { t: 'Berpuasa Senin & Kamis', d: 'Nabi SAW berpuasa Senin dan Kamis (HR. Tirmidzi).' },
  { t: 'Membaca Al-Kahfi di hari Jumat', d: 'Membaca Surah Al-Kahfi pada hari Jumat (HR. Hakim).' },
  { t: 'Berwudhu sebelum tidur', d: 'Nabi SAW menganjurkan tidur dalam keadaan suci (HR. Bukhari).' },
  { t: 'Menjenguk orang sakit', d: 'Menjenguk orang sakit adalah hak seorang muslim atas muslim lainnya (HR. Bukhari).' }
]
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

const COMMANDS = ['hadisnabi', 'hadith', 'sunnah', 'ummah']
const config = { name: 'hadisnabi', alias: [...COMMANDS.slice(1), 'had'], category: 'islami', description: 'Hadis Nabi, sunnah harian & koleksi hadis', usage: 'hadisnabi <kitab> [bab] · hadith <kitab> <bab> [nomor] · sunnah · ummah <kitab> [bab]' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'had': 'hadisnabi' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const parts = text.split(/\s+/).filter(Boolean)

  if (cmd === 'hadisnabi' || cmd === 'ummah') {
    const bookKey = (parts[0] || 'bukhari').toLowerCase()
    const b = BOOKS[bookKey]
    if (!b) {
      await m.reply(`📜 *${cmd === 'ummah' ? 'UMMAH' : 'HADIS NABI'}*\n\nKitab: ${Object.keys(BOOKS).join(', ')}\n\nCara: ${p}${cmd} <kitab> [bab]\nContoh: ${p}${cmd} bukhari 1\nContoh: ${p}${cmd} muslim`)
      return
    }
    const chapter = parseInt(parts[1] || '', 10) || (1 + Math.floor(Math.random() * 10))
    try {
      const res = await getHadith(bookKey, chapter)
      if (!res) throw new Error('Bab tidak ditemukan')
      const h = pick(res.j.hadiths)
      await m.reply(formatHadith(h, b.name, chapter, res.lang))
    } catch (e) { await m.reply(`❌ Gagal mengambil hadis: ${e?.message || e}`) }
    return
  }

  if (cmd === 'hadith') {
    const bookKey = (parts[0] || '').toLowerCase()
    const b = BOOKS[bookKey]
    const chapter = parseInt(parts[1] || '', 10)
    const num = parseInt(parts[2] || '', 10)
    if (!b || !chapter) {
      await m.reply(`📜 *HADITH*\n\nKitab: ${Object.keys(BOOKS).join(', ')}\n\nCara: ${p}hadith <kitab> <bab> [nomor]\nContoh: ${p}hadith bukhari 1\nContoh: ${p}hadith bukhari 1 1`)
      return
    }
    try {
      const res = await getHadith(bookKey, chapter)
      if (!res) throw new Error('Bab tidak ditemukan')
      let h = null
      if (!isNaN(num)) h = res.j.hadiths.find((x) => Number(x.hadithnumber) === num) || res.j.hadiths.find((x) => Number(x.arabicnumber) === num)
      h = h || pick(res.j.hadiths)
      await m.reply(formatHadith(h, b.name, chapter, res.lang))
    } catch (e) { await m.reply(`❌ Gagal mengambil hadis: ${e?.message || e}`) }
    return
  }

  if (cmd === 'sunnah') {
    if (text.toLowerCase() === 'list' || !text) {
      await m.reply(`🌙 *SUNNAH HARIAN*\n\n${SUNNAH_LIST.map((s, i) => `${i + 1}. ${s.t}`).join('\n')}\n\nDetail: ${p}sunnah <nomor>\nContoh: ${p}sunnah 5\n\n_Sumber hadis diringkas dari kitab Shahih — mohon verifikasi teks lengkapnya._`)
      return
    }
    const n = parseInt(text, 10)
    if (!isNaN(n) && SUNNAH_LIST[n - 1]) {
      const s = SUNNAH_LIST[n - 1]
      await m.reply(`🌙 *SUNNAH — ${s.t}*\n\n${s.d}`)
      return
    }
    const s = pick(SUNNAH_LIST)
    await m.reply(`🌙 *SUNNAH HARIAN (acak)*\n\n${s.t}\n\n${s.d}`)
    return
  }

  await m.reply(`📜 *HADIS & SUNNAH*\n\n${p}hadisnabi <kitab> [bab] — hadis acak\n${p}hadith <kitab> <bab> [nomor] — hadis tertentu\n${p}sunnah — praktik sunnah harian\n${p}ummah <kitab> [bab] — koleksi hadis\n\nKitab: ${Object.keys(BOOKS).join(', ')}`)
}

handler.command = [...COMMANDS, "had"]
handler.help = ['hadisnabi <kitab> [bab]', 'hadith <kitab> <bab> [nomor]', 'sunnah', 'ummah <kitab> [bab]']
handler.tags = ['islami']

module.exports = handler