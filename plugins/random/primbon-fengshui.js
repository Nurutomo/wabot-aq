// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-primbon.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-primbon.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-primbon.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: fengshui, haribaik, keberuntungan, masasubur, nagahari,
// kepribadianwarna. API sumber (api.siputzx.my.id) mati dari VPS (404 "Route not
// found on upstream nodes", dicek 2026-11-29) — semua dihitung lokal dari
// tanggal/nama dengan rumus umum yang dijelaskan di output. HIBURAN, bukan
// ramalan pasti.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function seedPct(s) {
  let h = 2166136261
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) }
  return Math.abs(h % 101)
}
function parseDate(s) {
  const m = String(s || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return isNaN(d) ? null : d
}
const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon']
const NEPTU_HARI = { Minggu: 5, Senin: 4, Selasa: 3, Rabu: 7, Kamis: 8, Jumat: 6, Sabtu: 9 }
const NEPTU_PASAR = { Legi: 5, Pahing: 9, Pon: 7, Wage: 4, Kliwon: 8 }
// 1 Jan 1970 (Kamis) pasaran Wage — acuan hitung pasaran Jawa.
function pasaranOf(date) {
  const ref = Date.UTC(1970, 0, 1)
  const diff = Math.floor((date.getTime() - ref) / 86400000)
  return PASARAN[((diff + 3) % 5 + 5) % 5]
}
const WARNA = {
  merah: { sifat: 'Berani, bersemangat, dan penuh energi. Pemimpin alami yang tidak takut tampil di depan.', cocok: 'Pekerjaan yang butuh keberanian & kecepatan.', angka: 9 },
  biru: { sifat: 'Tenang, setia, dan bisa dipercaya. Pendengar yang baik dan berpikir sebelum bertindak.', cocok: 'Pekerjaan yang butuh ketelitian & kepercayaan.', angka: 4 },
  hijau: { sifat: 'Seimbang, penyayang, dan dekat dengan alam. Suka harmoni dan tidak suka konflik.', cocok: 'Pekerjaan sosial, kesehatan, & lingkungan.', angka: 5 },
  kuning: { sifat: 'Ceria, optimis, dan kreatif. Pembawa suasana yang gampang berteman dengan siapa saja.', cocok: 'Pekerjaan kreatif & komunikasi.', angka: 3 },
  ungu: { sifat: 'Imajinatif, intuitif, dan sedikit misterius. Suka hal-hal mendalam dan bermakna.', cocok: 'Seni, spiritual, & penulisan.', angka: 7 },
  pink: { sifat: 'Lembut, romantis, dan penuh kasih. Peduli pada perasaan orang lain.', cocok: 'Pekerjaan yang butuh empati.', angka: 6 },
  hitam: { sifat: 'Tegas, misterius, dan berwibawa. Punya standar tinggi dan tidak gampang dipengaruhi.', cocok: 'Pekerjaan yang butuh ketegasan.', angka: 8 },
  putih: { sifat: 'Jujur, bersih, dan suka kesederhanaan. Damai dan tidak suka drama.', cocok: 'Pekerjaan yang butuh kejujuran.', angka: 1 },
  oranye: { sifat: 'Hangat, antusias, dan suka bersosialisasi. Energinya menular ke sekitar.', cocok: 'Pekerjaan yang butuh semangat tim.', angka: 2 },
  coklat: { sifat: 'Membumi, sabar, dan dapat diandalkan. Pekerja keras yang konsisten.', cocok: 'Pekerjaan yang butuh ketekunan.', angka: 10 }
}
const ELEMEN = [
  { nama: 'Kayu', tahun: [2024, 2025, 1934, 1935, 1944, 1945, 1954, 1955, 1964, 1965, 1974, 1975, 1984, 1985, 1994, 1995, 2004, 2005, 2014, 2015], sifat: 'Tumbuh, fleksibel, dan berwawasan luas. Suka belajar dan berkembang.', tips: 'Letakkan tanaman hijau di sudut timur ruangan; warna hijau & cokelat mendukungmu.' },
  { nama: 'Api', tahun: [2026, 2027, 1936, 1937, 1946, 1947, 1956, 1957, 1966, 1967, 1976, 1977, 1986, 1987, 1996, 1997, 2006, 2007, 2016, 2017], sifat: 'Penuh gairah, karismatik, dan ekspresif. Mudah menginspirasi orang lain.', tips: 'Cahaya hangat di ruangan & warna merah/oranye mendukung energimu.' },
  { nama: 'Tanah', tahun: [2028, 2029, 1938, 1939, 1948, 1949, 1958, 1959, 1968, 1969, 1978, 1979, 1988, 1989, 1998, 1999, 2008, 2009, 2018, 2019], sifat: 'Stabil, sabar, dan bisa diandalkan. Pondasi yang kuat untuk orang lain.', tips: 'Warna kuning & cokelat tanah, keramik, dan batu alam cocok untukmu.' },
  { nama: 'Logam', tahun: [2030, 2031, 1940, 1941, 1950, 1951, 1960, 1961, 1970, 1971, 1980, 1981, 1990, 1991, 2000, 2001, 2010, 2011, 2020, 2021], sifat: 'Tegas, disiplin, dan berprinsip. Suka keteraturan dan keadilan.', tips: 'Warna putih, abu-abu, dan emas; benda logam di meja kerja mendukung fokusmu.' },
  { nama: 'Air', tahun: [2032, 2033, 1942, 1943, 1952, 1953, 1962, 1963, 1972, 1973, 1982, 1983, 1992, 1993, 2002, 2003, 2012, 2013, 2022, 2023], sifat: 'Fleksibel, intuitif, dan bijaksana. Mengalir tapi dalam.', tips: 'Warna biru & hitam; elemen air (akuarium kecil / air mancur mini) menenangkanmu.' }
]
const NAGA = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut']

const COMMANDS = ['fengshui', 'haribaik', 'keberuntungan', 'masasubur', 'nagahari', 'kepribadianwarna']
const config = { name: 'fengshui', alias: [...COMMANDS.slice(1), 'fen', 'hrb', 'kebe', 'mss', 'nag', 'kp'], category: 'primbon', description: 'Primbon hiburan: fengshui, hari baik, keberuntungan, masa subur, naga hari & warna', usage: 'fengshui <nama>|<tahun lahir> · haribaik <YYYY-MM-DD> · keberuntungan <nama> · masasubur <YYYY-MM-DD> [siklus] · nagahari <YYYY-MM-DD> · kepribadianwarna <warna>' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'fen': 'fengshui', 'hrb': 'haribaik', 'kebe': 'keberuntungan', 'kp': 'kepribadianwarna', 'mss': 'masasubur', 'nag': 'nagahari' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const foot = '\n\n_Ini hiburan primbon, bukan ramalan pasti — keputusan tetap di tanganmu._'

  if (cmd === 'fengshui') {
    const [nama, tahunS] = text.split('|').map((s) => s?.trim())
    const tahun = parseInt(tahunS || text.match(/\d{4}/)?.[0] || '', 10)
    if (!nama || !tahun || tahun < 1900 || tahun > 2100) {
      await m.reply(`🏮 *FENGSHUI*\n\nCara: ${p}fengshui <nama>|<tahun lahir>\nContoh: ${p}fengshui Budi|1998\n\nElemen dihitung dari tahun lahir (siklus 5 elemen).`)
      return
    }
    const el = ELEMEN.find((e) => e.tahun.includes(tahun)) || ELEMEN[(tahun % 5 + 5) % 5]
    await m.reply(`🏮 *FENGSHUI — ${nama} (${tahun})*\n\nElemen: *${el.nama}*\nSifat: ${el.sifat}\n\nTips: ${el.tips}${foot}`)
    return
  }

  if (cmd === 'haribaik') {
    const d = parseDate(text.split(/\s+/)[0] || '')
    const now = new Date(Date.now() + 7 * 3600 * 1000)
    const target = d || new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    const hari = HARI_ID[target.getUTCDay()]
    const pasar = pasaranOf(target)
    const neptu = NEPTU_HARI[hari] + NEPTU_PASAR[pasar]
    const baik = neptu % 2 === 1
    const tgl = `${String(target.getUTCDate()).padStart(2, '0')}/${String(target.getUTCMonth() + 1).padStart(2, '0')}/${target.getUTCFullYear()}`
    await m.reply(`📅 *HARI BAIK — ${tgl}*\n\nHari: ${hari} ${pasar}\nNeptu: ${neptu} (${NEPTU_HARI[hari]} + ${NEPTU_PASAR[pasar]})\n\n${baik ? '✅ Hari ini tergolong *baik* untuk memulai usaha, hajatan, atau perjalanan.' : '⚠️ Hari ini tergolong *kurang baik* untuk memulai hal besar — lebih cocok untuk evaluasi & persiapan.'}\n\nKegiatan disarankan: ${baik ? 'memulai usaha, lamaran, pindah rumah' : 'bersih-bersih, menata rencana, istirahat'}${foot}`)
    return
  }

  if (cmd === 'keberuntungan') {
    const nama = text || m.pushName || 'Kamu'
    const pct = seedPct(nama + todayStr())
    const warna = pick(Object.keys(WARNA))
    const angka = (seedPct(nama + 'angka') % 99) + 1
    await m.reply(`🍀 *KEBERUNTUNGAN — ${nama}*\n\nSkor keberuntungan hari ini: *${pct}%*\nWarna hoki: ${warna}\nAngka hoki: ${angka}\n\n${pct >= 70 ? 'Hari bagus — berani ambil peluang!' : pct >= 40 ? 'Hari biasa — tetap semangat, peluang datang dari usaha.' : 'Hari tenang — fokus pada hal kecil yang bisa diselesaikan.'}${foot}`)
    return
  }

  if (cmd === 'masasubur') {
    const parts = text.split(/\s+/)
    const d = parseDate(parts[0] || '')
    const siklus = parseInt(parts[1] || '28', 10) || 28
    if (!d || siklus < 21 || siklus > 35) {
      await m.reply(`🌸 *MASA SUBUR*\n\nCara: ${p}masasubur <YYYY-MM-DD> [panjang siklus]\nContoh: ${p}masasubur 2026-11-01 28\n\n_Tanggal = hari pertama haid terakhir. Siklus normal 21-35 hari (default 28)._`)
      return
    }
    const ovulasi = new Date(d.getTime() + (siklus - 14) * 86400000)
    const awal = new Date(ovulasi.getTime() - 5 * 86400000)
    const akhir = new Date(ovulasi.getTime() + 1 * 86400000)
    const nextHaid = new Date(d.getTime() + siklus * 86400000)
    const f = (x) => `${String(x.getUTCDate()).padStart(2, '0')}/${String(x.getUTCMonth() + 1).padStart(2, '0')}/${x.getUTCFullYear()}`
    await m.reply(`🌸 *MASA SUBUR*\n\nHaid terakhir: ${f(d)} (siklus ${siklus} hari)\nPerkiraan ovulasi: *${f(ovulasi)}*\nJendela subur: *${f(awal)} — ${f(akhir)}*\nPerkiraan haid berikutnya: ${f(nextHaid)}\n\n_Ini perkiraan umum (ovulasi = siklus − 14 hari), bukan pengganti saran medis. Siklus yang tidak teratur sebaiknya dikonsultasikan ke dokter._`)
    return
  }

  if (cmd === 'nagahari') {
    const d = parseDate(text.split(/\s+/)[0] || '')
    const now = new Date(Date.now() + 7 * 3600 * 1000)
    const target = d || new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    const idx = ((Math.floor(target.getTime() / 86400000) % 8) + 8) % 8
    const arah = NAGA[idx]
    const tgl = `${String(target.getUTCDate()).padStart(2, '0')}/${String(target.getUTCMonth() + 1).padStart(2, '0')}/${target.getUTCFullYear()}`
    await m.reply(`🐉 *NAGA HARI — ${tgl}*\n\nHari: ${HARI_ID[target.getUTCDay()]} ${pasaranOf(target)}\nNaga hari menghadap: *${arah}*\n\nMenurut primbon Jawa, arah hadap naga dipakai sebagai patokan arah baik untuk memulai perjalanan / hajatan hari itu.${foot}`)
    return
  }

  if (cmd === 'kepribadianwarna') {
    const warna = text.toLowerCase().split(/\s+/)[0]
    if (!WARNA[warna]) {
      await m.reply(`🎨 *KEPRIBADIAN WARNA*\n\nCara: ${p}kepribadianwarna <warna>\nWarna: ${Object.keys(WARNA).join(', ')}\nContoh: ${p}kepribadianwarna biru`)
      return
    }
    const w = WARNA[warna]
    await m.reply(`🎨 *KEPRIBADIAN WARNA — ${warna.toUpperCase()}*\n\n${w.sifat}\n\nCocok: ${w.cocok}\nAngka terkait: ${w.angka}${foot}`)
    return
  }

  await m.reply(`🔮 *PRIMBON*\n\n${p}fengshui <nama>|<tahun lahir>\n${p}haribaik <YYYY-MM-DD>\n${p}keberuntungan <nama>\n${p}masasubur <YYYY-MM-DD> [siklus]\n${p}nagahari <YYYY-MM-DD>\n${p}kepribadianwarna <warna>\n\n_Semuanya hiburan, bukan ramalan pasti._`)
}

function todayStr() {
  const d = new Date(Date.now() + 7 * 3600 * 1000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

handler.command = [...COMMANDS, "fen", "hrb", "kebe", "kp", "mss", "nag"]
handler.help = ['fengshui <nama>|<tahun>', 'haribaik <YYYY-MM-DD>', 'keberuntungan <nama>', 'masasubur <YYYY-MM-DD> [siklus]', 'nagahari <YYYY-MM-DD>', 'kepribadianwarna <warna>']
handler.tags = ['primbon']

module.exports = handler