// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-kyioislamic.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-kyioislamic.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-kyioislamic.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: KyioAPI kategori Islamic (api.kyio.web.id, free tier tanpa
// key, 10 RPM). Engine tabel generik ditulis ulang dari nol. Fallback bila Kyio
// limit/mati: jadwal sholat → AlAdhan, Al-Quran → equran.id, tahlil/doa →
// konten lokal standar, kisah nabi → ringkasan lokal.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function fetchJson(url, { timeoutMs = 20000, retries = 1 } = {}) {
  let last = null
  for (let a = 0; a <= retries; a++) {
    try {
      const c = new AbortController()
      const t = setTimeout(() => c.abort(), timeoutMs)
      const res = await fetch(url, { signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; wabot/1.0)' } })
      clearTimeout(t)
      if (res.status === 429 || res.status === 402) { last = new Error('RATE_LIMIT'); await sleep(20000 * (a + 1)); continue }
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return await res.json()
    } catch (e) { last = e; if (String(e?.message).includes('RATE_LIMIT')) continue; await sleep(1000 * (a + 1)) }
  }
  throw last || new Error('fetch gagal')
}
const TAHLIL_LOCAL = `📿 *TAHLIL*\n\nLā ilāha illallāh (3x / 33x)\n\nAstaghfirullāhal-'azhīm (3x)\n\nSubhānallāh (33x) · Alhamdulillāh (33x) · Allāhu Akbar (33x)\n\nLā ilāha illallāhu wahdahū lā syarīka lah, lahul-mulku wa lahul-hamdu, wa huwa 'alā kulli syai'in qadīr.\n\n_Dilanjutkan dengan membaca Surah Yasin / Al-Ikhlas / Al-Falaq / An-Nas dan doa penutup._`
const KISAH_LOCAL = {
  adam: 'Nabi Adam AS — manusia pertama yang diciptakan Allah dari tanah. Allah mengajarkan nama-nama segala sesuatu kepadanya. Bersama Hawa, ia tinggal di surga lalu diturunkan ke bumi dan bertaubat. Keturunannya menjadi awal umat manusia.',
  nuh: 'Nabi Nuh AS — berdakwah selama ratusan tahun kepada kaumnya yang menyembah berhala. Hanya sedikit yang beriman. Allah memerintahkannya membuat bahtera besar; banjir besar menenggelamkan kaum yang ingkar, sementara orang beriman selamat.',
  ibrahim: 'Nabi Ibrahim AS — bapak para nabi. Ia menghancurkan berhala kaumnya dan berdakwah kepada tauhid. Allah menyelamatkannya dari api Namrud. Bersama Ismail, ia meninggikan fondasi Ka\'bah di Makkah.',
  musa: 'Nabi Musa AS — diutus kepada Fir\'aun yang zalim. Dengan mukjizat tongkat dan tangan bercahaya, ia memimpin Bani Israil keluar dari Mesir; laut terbelah atas izin Allah dan Fir\'aun tenggelam.',
  isa: 'Nabi Isa AS — lahir tanpa ayah atas kuasa Allah. Ia berdakwah kepada Bani Israil dengan mukjizat menyembuhkan penyakit dan menghidupkan yang mati atas izin Allah.',
  muhammad: 'Nabi Muhammad SAW — nabi terakhir. Lahir di Makkah tahun 570 M, menerima wahyu pertama di Gua Hira pada usia 40 tahun. Membawa risalah Islam, hijrah ke Madinah, dan menyempurnakan akhlak umat manusia.'
}
const PRAYERS_LOCAL = `🤲 *DOA HARIAN PILIHAN*\n\n• Sebelum makan: "Allāhumma bārik lanā fīmā razaqtanā wa qinā 'adzāban-nār."\n• Sesudah makan: "Alhamdulillāhil-ladzī ath'amanā wa saqānā wa ja'alanā minal-muslimīn."\n• Bangun tidur: "Alhamdulillāhil-ladzī ahyānā ba'da mā amātanā wa ilaihin-nusyūr."\n• Masuk rumah: "Allāhumma innī as'aluka khairol-maulaji wa khairol-makhraji."\n• Sebelum tidur: "Bismika Allāhumma amūtu wa ahyā."\n\n_Lengkapnya ketik .doaharian atau .caridoa <nama doa>._`

const COMMANDS = ['kyioalquran', 'kyioislamic', 'kyioislamicinfo', 'kyiojadwalsholat', 'kyiokisahnabi', 'kyioprayers', 'kyiotahlil']
const config = { name: 'kyioislamic', alias: [...COMMANDS.slice(1), 'kylq', 'kysl', 'kfo', 'kyj', 'kyks', 'krs'], category: 'islami', description: 'KyioAPI Islamic tanpa key + fallback AlAdhan/equran', usage: 'kyioislamicinfo · kyiojadwalsholat <kota> · kyiokisahnabi <nama> · kyiotahlil · kyioalquran <surat> · kyioprayers' }

async function jadwalFallback(kota) {
  const j = await fetchJson(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(kota)}&country=Indonesia&method=20`)
  const t = j?.data?.timings
  const d = j?.data?.date?.gregorian?.date || ''
  if (!t) throw new Error('AlAdhan kosong')
  return `🕌 *JADWAL SHOLAT — ${kota}*\n${d}\n\nSubuh: ${t.Fajr}\nTerbit: ${t.Sunrise}\nDzuhur: ${t.Dhuhr}\nAshar: ${t.Asr}\nMaghrib: ${t.Maghrib}\nIsya: ${t.Isha}\n\n_Sumber: AlAdhan (metode Kemenag RI, method 20)._`
}
async function quranFallback(q) {
  const list = await fetchJson('https://equran.id/api/v2/surat')
  const arr = list?.data || []
  const found = arr.find((s) => String(s.nomor) === q || s.namaLatin.toLowerCase().includes(q.toLowerCase()))
  if (!found) throw new Error('Surat tidak ditemukan')
  const det = await fetchJson(`https://equran.id/api/v2/surat/${found.nomor}`)
  const d = det?.data
  const ayat = (d?.ayat || []).slice(0, 3)
  return `📖 *${d.namaLatin} (${d.nama})* — ${d.jumlahAyat} ayat · ${d.tempatTurun}\n\n${ayat.map((a) => `${a.nomorAyat}. ${a.teksArab}\n${a.teksIndonesia}`).join('\n\n')}\n\n_Sumber: equran.id._`
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'kfo': 'kyioislamicinfo', 'krs': 'kyioprayers', 'kyj': 'kyiojadwalsholat', 'kyks': 'kyiokisahnabi', 'kylq': 'kyioalquran', 'kysl': 'kyioislamic' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()

  if (cmd === 'kyioislamic') {
    await m.reply(`🕌 *KYIO ISLAMIC*\n\n${p}kyioislamicinfo — info islami acak\n${p}kyiojadwalsholat <kota> — jadwal sholat\n${p}kyiokisahnabi <nama nabi> — kisah nabi\n${p}kyiotahlil — bacaan tahlil\n${p}kyioalquran <nama surat> — info surat\n${p}kyioprayers — kumpulan doa\n\n_Sumber: api.kyio.web.id (free tier, 10/menit)._`)
    return
  }
  if (cmd === 'kyioislamicinfo') {
    try {
      const j = await fetchJson('https://api.kyio.web.id/api/v2/islamic/info?type=info')
      const r = j?.result
      const txt = typeof r === 'string' ? r : r?.text || r?.info || JSON.stringify(r || '').slice(0, 2000)
      if (!txt || txt === '{}') throw new Error('kosong')
      await m.reply(`🕌 *INFO ISLAMI*\n\n${String(txt).slice(0, 3000)}`)
    } catch (e) {
      if (String(e?.message).includes('RATE_LIMIT')) { await m.reply('⏳ Limit Kyio (10/menit) sedang habis. Coba lagi sekitar 1 menit lagi.'); return }
      await m.reply(`🕌 *INFO ISLAMI*\n\nIslam adalah agama yang diturunkan Allah kepada Nabi Muhammad SAW sebagai rahmat bagi seluruh alam. Rukun Islam: syahadat, sholat, zakat, puasa, dan haji. Rukun iman: iman kepada Allah, malaikat, kitab, rasul, hari akhir, dan qada-qadar.\n\n_(Fallback lokal — Kyio tidak menjawab: ${e?.message || e})_`)
    }
    return
  }
  if (cmd === 'kyiojadwalsholat') {
    const kota = text || 'Jakarta'
    try {
      const j = await fetchJson('https://api.kyio.web.id/api/v2/islamic/jadwal-sholat?q=' + encodeURIComponent(kota))
      const r = j?.result
      const txt = typeof r === 'string' ? r : r ? JSON.stringify(r).slice(0, 2000) : ''
      if (!txt || txt === '{}') throw new Error('kosong')
      await m.reply(`🕌 *JADWAL SHOLAT — ${kota}*\n\n${txt.slice(0, 3000)}\n\n_Sumber: api.kyio.web.id._`)
    } catch {
      try { await m.reply(await jadwalFallback(kota)) }
      catch (e2) { await m.reply(`❌ Gagal mengambil jadwal sholat: ${e2?.message || e2}`) }
    }
    return
  }
  if (cmd === 'kyiokisahnabi') {
    const nama = text.toLowerCase()
    if (!nama) { await m.reply(`Cara: ${p}kyiokisahnabi <nama nabi>\nContoh: ${p}kyiokisahnabi Muhammad\nNabi: Adam, Nuh, Ibrahim, Musa, Isa, Muhammad`); return }
    try {
      const j = await fetchJson('https://api.kyio.web.id/api/v2/islamic/kisah-nabi?q=' + encodeURIComponent(text))
      const r = j?.result
      if (r && typeof r === 'object') {
        const desc = String(r.description || r.kisah || r.story || '').slice(0, 3000)
        if (desc) { await m.reply(`📖 *KISAH ${String(r.name || text).toUpperCase()}*\n${r.usia ? `Usia: ${r.usia} tahun\n` : ''}\n${desc}\n\n_Sumber: api.kyio.web.id._`); return }
      }
      if (typeof r === 'string' && r) { await m.reply(`📖 *KISAH ${text.toUpperCase()}*\n\n${r.slice(0, 3000)}`); return }
      throw new Error('kosong')
    } catch {
      const key = Object.keys(KISAH_LOCAL).find((k) => nama.includes(k))
      if (key) await m.reply(`📖 *KISAH NABI ${key.toUpperCase()}*\n\n${KISAH_LOCAL[key]}\n\n_(Ringkasan lokal — Kyio tidak menjawab.)_`)
      else await m.reply(`❌ Kisah nabi "${text}" tidak ditemukan. Coba: Adam, Nuh, Ibrahim, Musa, Isa, Muhammad.`)
    }
    return
  }
  if (cmd === 'kyiotahlil') {
    try {
      const j = await fetchJson('https://api.kyio.web.id/api/v2/islamic/tahlil')
      const r = j?.result
      const txt = typeof r === 'string' ? r : r?.text || ''
      if (txt) { await m.reply(`📿 *TAHLIL*\n\n${String(txt).slice(0, 3000)}\n\n_Sumber: api.kyio.web.id._`); return }
      throw new Error('kosong')
    } catch {
      await m.reply(TAHLIL_LOCAL + '\n\n_(Fallback lokal — Kyio tidak menjawab.)_')
    }
    return
  }
  if (cmd === 'kyioalquran') {
    if (!text) { await m.reply(`Cara: ${p}kyioalquran <nama surat / nomor>\nContoh: ${p}kyioalquran Al-Fatihah`); return }
    try {
      const j = await fetchJson('https://api.kyio.web.id/api/v2/al-quran?q=' + encodeURIComponent(text))
      const r = j?.result
      const txt = typeof r === 'string' ? r : r ? JSON.stringify(r).slice(0, 2000) : ''
      if (!txt || txt === '{}') throw new Error('kosong')
      await m.reply(`📖 *AL-QURAN — ${text}*\n\n${txt.slice(0, 3000)}\n\n_Sumber: api.kyio.web.id._`)
    } catch {
      try { await m.reply(await quranFallback(text)) }
      catch (e2) { await m.reply(`❌ Gagal mengambil surat: ${e2?.message || e2}`) }
    }
    return
  }
  if (cmd === 'kyioprayers') {
    try {
      const j = await fetchJson('https://api.kyio.web.id/api/v2/islamic-prayers')
      const r = j?.result
      const txt = typeof r === 'string' ? r : Array.isArray(r) ? r.slice(0, 5).map((x) => typeof x === 'string' ? '• ' + x : '• ' + JSON.stringify(x).slice(0, 300)).join('\n') : r?.text || ''
      if (txt) { await m.reply(`🤲 *DOA-DOA*\n\n${String(txt).slice(0, 3000)}\n\n_Sumber: api.kyio.web.id._`); return }
      throw new Error('kosong')
    } catch {
      await m.reply(PRAYERS_LOCAL + '\n\n_(Fallback lokal — Kyio tidak menjawab.)_')
    }
    return
  }

  await m.reply(`🕌 *KYIO ISLAMIC*\n\n${p}kyioislamicinfo · ${p}kyiojadwalsholat <kota> · ${p}kyiokisahnabi <nama> · ${p}kyiotahlil · ${p}kyioalquran <surat> · ${p}kyioprayers`)
}

handler.command = [...COMMANDS, "kfo", "krs", "kyj", "kyks", "kylq", "kysl"]
handler.help = ['kyioislamicinfo', 'kyiojadwalsholat <kota>', 'kyiokisahnabi <nama>', 'kyiotahlil', 'kyioalquran <surat>', 'kyioprayers']
handler.tags = ['islami']

module.exports = handler