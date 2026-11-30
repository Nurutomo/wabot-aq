// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-sholat.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-sholat.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-sholat.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: jadwalsholat2/prayerschedule (jadwal via AlAdhan, tanpa
// key), jadwalsholatauto/sholatscheduler (pengingat otomatis — diadaptasi:
// simpan kota + tampilkan jadwal hari ini, karena plugin asing tidak punya
// cron/hook), niatshalat (niat sholat), bacaanshalat (bacaan sholat),
// panduansholat, panduanwudhu, sholatjenazah (panduan), kiblat (arah kiblat
// via geocoding Open-Meteo + hitung bearing ke Ka'bah, tanpa key).
// Teks niat & bacaan: teks standar yang umum diketahui; mohon verifikasi
// dengan guru/mushaf bila ragu.
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.sholat = db.data.raraOtherFun.sholat || {}
      return db.data.raraOtherFun.sholat
    }
  } catch {}
  MEM.sholat = MEM.sholat || {}
  return MEM.sholat
}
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
const KAABA = { lat: 21.4225, lon: 39.8262 }
function qiblaBearing(lat, lon) {
  const toRad = (d) => (d * Math.PI) / 180
  const toDeg = (r) => (r * 180) / Math.PI
  const dLon = toRad(KAABA.lon - lon)
  const y = Math.sin(dLon) * Math.cos(toRad(KAABA.lat))
  const x = Math.cos(toRad(lat)) * Math.sin(toRad(KAABA.lat)) - Math.sin(toRad(lat)) * Math.cos(toRad(KAABA.lat)) * Math.cos(dLon)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}
function compass(deg) {
  const dirs = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut']
  return dirs[Math.round(deg / 45) % 8]
}
const NIAT = {
  subuh: { nama: 'Subuh (2 rakaat)', teks: 'Ushalli fardhash-shubhi rak\'ataini mustaqbilal-qiblati adaa\'an lillaahi ta\'aalaa.' },
  dzuhur: { nama: 'Dzuhur (4 rakaat)', teks: 'Ushalli fardhazh-zhuhri arba\'a raka\'aatin mustaqbilal-qiblati adaa\'an lillaahi ta\'aalaa.' },
  ashar: { nama: 'Ashar (4 rakaat)', teks: 'Ushalli fardhal-\'ashri arba\'a raka\'aatin mustaqbilal-qiblati adaa\'an lillaahi ta\'aalaa.' },
  maghrib: { nama: 'Maghrib (3 rakaat)', teks: 'Ushalli fardhal-maghribi tsalaatsa raka\'aatin mustaqbilal-qiblati adaa\'an lillaahi ta\'aalaa.' },
  isya: { nama: 'Isya (4 rakaat)', teks: 'Ushalli fardhal-\'isyaa\'i arba\'a raka\'aatin mustaqbilal-qiblati adaa\'an lillaahi ta\'aalaa.' },
  dhuha: { nama: 'Dhuha (2 rakaat)', teks: 'Ushalli sunnatadh-dhuhaa rak\'ataini lillaahi ta\'aalaa.' },
  tahajud: { nama: 'Tahajud (2 rakaat)', teks: 'Ushalli sunnatat-tahajjudi rak\'ataini lillaahi ta\'aalaa.' },
  witir: { nama: 'Witir (1 rakaat)', teks: 'Ushalli sunnatal-witri rak\'atan lillaahi ta\'aalaa.' }
}
const BACAAN = `📖 *BACAAN SHOLAT (ringkas)*

1. Takbiratul ihram: Allāhu Akbar.
2. Doa iftitah: "Allāhumma bā'id bainī wa baina khathāyāya kamā bā'adta bainal-masyriqi wal-maghrib..." (atau: Subhānakallāhumma wa bihamdika...)
3. Al-Fatihah (wajib tiap rakaat).
4. Rukuk: Subhāna rabbiyal-'azhīm (3x).
5. I'tidal: Sami'allāhu liman hamidah — Rabbana wa lakal-hamd.
6. Sujud: Subhāna rabbiyal-a'lā (3x).
7. Duduk di antara dua sujud: Rabbighfir lī, warhamnī, wajburnī, warfa'nī, warzuqnī, wahdinī, wa'āfinī, wa'fu 'annī.
8. Tasyahud akhir: At-tahiyyātul-mubārakātush-shalawātuth-thayyibātu lillāh... (dilanjut shalawat Nabi).
9. Salam: Assalāmu'alaikum wa rahmatullāh (kanan & kiri).

_Teks lengkap & tajwid mohon dicek dengan mushaf / guru ngaji._`
const PANDUAN_SHOLAT = `🕌 *PANDUAN SHOLAT*\n\n1. Bersuci (wudhu) & pastikan pakaian/tempat suci.\n2. Menghadap kiblat, niat dalam hati.\n3. Takbiratul ihram, lalu berdiri tegak membaca Al-Fatihah (+ surat pendek).\n4. Rukuk dengan tuma'ninah, i'tidal, sujud, duduk di antara dua sujud.\n5. Rakaat kedua: berdiri lagi, baca Al-Fatihah, rukuk, sujud.\n6. Duduk tasyahud (awal di sholat 3-4 rakaat, akhir di semua sholat).\n7. Salam ke kanan & kiri.\n\nJumlah rakaat wajib: Subuh 2, Dzuhur 4, Ashar 4, Maghrib 3, Isya 4.\n\n_Panduan ringkas — pelajari tata cara lengkap dari guru / kitab fikih._`
const PANDUAN_WUDHU = `💧 *PANDUAN WUDHU*\n\n1. Niat berwudhu.\n2. Cuci kedua telapak tangan 3x.\n3. Berkumur 3x.\n4. Membersihkan hidung (istinsyaq) 3x.\n5. Membasuh muka 3x (dari dahi sampai dagu, telinga ke telinga).\n6. Membasuh kedua tangan sampai siku 3x.\n7. Mengusap kepala 1x.\n8. Mengusap kedua telinga 1x.\n9. Membasuh kedua kaki sampai mata kaki 3x.\n10. Doa sesudah wudhu: "Asyhadu an lā ilāha illallāh wahdahū lā syarīka lah, wa asyhadu anna Muhammadan 'abduhū wa rasūluh. Allāhummaj'alnī minat-tawwābīn, waj'alnī minal-mutathahhirīn."\n\nWudhu batal oleh: buang air, kentut, tidur nyenyak, dan hilang akal.`
const JENAZAH = `🕌 *SHOLAT JENAZAH*\n\nSholat tanpa rukuk & sujud, 4x takbir, dilakukan berdiri:\n\n1. Takbir 1: baca Al-Fatihah.\n2. Takbir 2: baca shalawat Nabi.\n3. Takbir 3: doa untuk jenazah — "Allāhummaghfir lahū warhamhu wa'āfihī wa'fu 'anhu..." (untuk laki-laki; "lahā" untuk perempuan).\n4. Takbir 4: doa singkat, lalu salam.\n\n_Jenazah diletakkan menghadap kiblat di depan imam. Tata cara lengkap merujuk kitab fikih._`

const COMMANDS = ['jadwalsholat2', 'prayerschedule', 'jadwalsholatauto', 'sholatscheduler', 'niatshalat', 'niatsholat', 'bacaanshalat', 'bacaansholat', 'panduansholat', 'panduanwudhu', 'sholatjenazah', 'arahkabah', 'arahkiblat', 'qibladirection']
const config = { name: 'jadwalsholat2', alias: [...COMMANDS.slice(1), 'ja2', 'pray', 'jao', 'shol', 'ntsh', 'nit', 'bcn', 'bcns', 'pndn', 'pau', 'shl', 'rhk', 'rhkb', 'qi'], category: 'islami', description: 'Jadwal sholat, niat, bacaan, panduan & arah kiblat', usage: 'jadwalsholat2 <kota> · jadwalsholatauto <kota|status> · niatshalat <waktu> · bacaanshalat · panduansholat · panduanwudhu · sholatjenazah · arahkiblat <kota>' }

async function jadwalText(kota) {
  const j = await fetchJson(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(kota)}&country=Indonesia&method=20`)
  const t = j?.data?.timings
  const d = j?.data?.date?.gregorian?.date || ''
  const h = j?.data?.date?.hijri
  if (!t) throw new Error('AlAdhan kosong')
  return { text: `🕌 *JADWAL SHOLAT — ${kota}*\n${d}${h ? ` · ${h.day} ${h.month?.en} ${h.year} H` : ''}\n\nSubuh: ${t.Fajr}\nTerbit: ${t.Sunrise}\nDzuhur: ${t.Dhuhr}\nAshar: ${t.Asr}\nMaghrib: ${t.Maghrib}\nIsya: ${t.Isha}\n\n_Sumber: AlAdhan (metode Kemenag RI). Waktu setempat._`, timings: t }
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'bcn': 'bacaanshalat', 'bcns': 'bacaansholat', 'ja2': 'jadwalsholat2', 'jao': 'jadwalsholatauto', 'nit': 'niatsholat', 'ntsh': 'niatshalat', 'pau': 'panduanwudhu', 'pndn': 'panduansholat', 'pray': 'prayerschedule', 'qi': 'qibladirection', 'rhk': 'arahkabah', 'rhkb': 'arahkiblat', 'shl': 'sholatjenazah', 'shol': 'sholatscheduler' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()

  if (cmd === 'jadwalsholat2' || cmd === 'prayerschedule') {
    const kota = text || 'Jakarta'
    try {
      const { text: out } = await jadwalText(kota)
      await m.reply(out)
    } catch (e) { await m.reply(`❌ Gagal mengambil jadwal sholat: ${e?.message || e}`) }
    return
  }

  if (cmd === 'jadwalsholatauto' || cmd === 'sholatscheduler') {
    const low = text.toLowerCase()
    const key = 'auto:' + m.chat
    if (low === 'off' || low === 'matikan' || low === 'nonaktif') {
      delete st[key]
      await m.reply('🔕 Pengingat jadwal sholat untuk chat ini dimatikan.')
      return
    }
    if (low === 'status' || low === 'cek' || !text) {
      const cfg = st[key]
      if (!cfg) {
        await m.reply(`🕌 *JADWAL SHOLAT AUTO*\n\nBelum diaktifkan untuk chat ini.\n\nAktifkan: ${p}jadwalsholatauto <nama kota>\nContoh: ${p}jadwalsholatauto Bandung\nMatikan: ${p}jadwalsholatauto off\n\n_Catatan: plugin ini menyimpan kota & menampilkan jadwal hari ini saat diminta. Pengingat otomatis tiap waktu sholat membutuhkan penjadwal bot (cron) yang tidak tersedia untuk plugin asing — jadi pengingat berkala tidak bisa dijamin._`)
        return
      }
      try {
        const { text: out } = await jadwalText(cfg.kota)
        await m.reply(`🕌 *JADWAL SHOLAT AUTO — AKTIF (${cfg.kota})*\n\n${out.split('\n').slice(1).join('\n')}`)
      } catch (e) { await m.reply(`❌ Gagal mengambil jadwal: ${e?.message || e}`) }
      return
    }
    const kota = text
    st[key] = { kota }
    try {
      const { text: out } = await jadwalText(kota)
      await m.reply(`✅ Pengingat jadwal sholat diaktifkan untuk kota *${kota}*.\n\n${out}\n\n_Pengingat otomatis penuh membutuhkan cron bot; jadwal hari ini bisa dicek kapan saja dengan ${p}jadwalsholatauto status._`)
    } catch (e) { await m.reply(`❌ Gagal mengaktifkan (kota tidak ditemukan?): ${e?.message || e}`) }
    return
  }

  if (cmd === 'niatshalat' || cmd === 'niatsholat') {
    const key = text.toLowerCase()
    if (!NIAT[key]) {
      await m.reply(`🤲 *NIAT SHALAT*\n\nWaktu: ${Object.keys(NIAT).join(', ')}\n\nCara: ${p}niatshalat <waktu>\nContoh: ${p}niatshalat subuh\nContoh: ${p}niatshalat tahajud`)
      return
    }
    const n = NIAT[key]
    await m.reply(`🤲 *NIAT SHALAT ${n.nama.toUpperCase()}*\n\n"${n.teks}"\n\n_Niat cukup di dalam hati; lafaz di atas adalah tuntunan yang umum diajarkan._`)
    return
  }

  if (cmd === 'bacaanshalat' || cmd === 'bacaansholat') {
    await m.reply(BACAAN)
    return
  }
  if (cmd === 'panduansholat') { await m.reply(PANDUAN_SHOLAT); return }
  if (cmd === 'panduanwudhu') { await m.reply(PANDUAN_WUDHU); return }
  if (cmd === 'sholatjenazah') { await m.reply(JENAZAH); return }

  if (cmd === 'arahkabah' || cmd === 'arahkiblat' || cmd === 'qibladirection') {
    const kota = text || 'Jakarta'
    try {
      const g = await fetchJson('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(kota) + '&count=1&language=id')
      const loc = g?.results?.[0]
      if (!loc) { await m.reply(`❌ Kota "${kota}" tidak ditemukan. Coba nama kota lain.`); return }
      const bearing = qiblaBearing(loc.latitude, loc.longitude)
      await m.reply(`🧭 *ARAH KIBLAT — ${loc.name}, ${loc.country || ''}*\n\nKoordinat: ${loc.latitude}, ${loc.longitude}\nArah kiblat: *${bearing.toFixed(1)}°* dari utara (${compass(bearing)})\n\nArtinya: hadapkan badanmu ${bearing.toFixed(0)}° searah jarum jam dari arah utara (matahari terbit ≈ timur).\n\n_Ka'bah: 21.4225° LU, 39.8262° BT. Dihitung matematis (great-circle)._`)
    } catch (e) { await m.reply(`❌ Gagal menghitung arah kiblat: ${e?.message || e}`) }
    return
  }

  await m.reply(`🕌 *SHOLAT*\n\n${p}jadwalsholat2 <kota> — jadwal hari ini (AlAdhan)\n${p}jadwalsholatauto <kota> — atur kota pengingat\n${p}niatshalat <waktu> — niat sholat\n${p}bacaanshalat — bacaan sholat ringkas\n${p}panduansholat — panduan tata cara\n${p}panduanwudhu — panduan wudhu\n${p}sholatjenazah — tata cara sholat jenazah\n${p}arahkiblat <kota> — arah kiblat`)
}

handler.command = [...COMMANDS, "bcn", "bcns", "ja2", "jao", "nit", "ntsh", "pau", "pndn", "pray", "qi", "rhk", "rhkb", "shl", "shol"]
handler.help = ['jadwalsholat2 <kota>', 'jadwalsholatauto <kota>', 'niatshalat <waktu>', 'bacaanshalat', 'panduansholat', 'panduanwudhu', 'sholatjenazah', 'arahkiblat <kota>']
handler.tags = ['islami']

module.exports = handler