// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-doa.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-doa.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-doa.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: caridoa (cari doa via API doa-doa publik), doaharian
// (doa harian), niatdoa, niatpuasa, hajat, istikhara, kalimatthoyyibah.
// Teks doa: teks standar yang umum diketahui; dicek seperlunya dan mohon
// verifikasi dengan sumber tepercaya bila ragu.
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
const DOA_LOCAL = [
  { slug: 'sebelum makan', arab: 'Allāhumma bārik lanā fīmā razaqtanā wa qinā \'adzāban-nār.', arti: 'Ya Allah, berkahilah rezeki yang Engkau berikan kepada kami dan peliharalah kami dari siksa api neraka.' },
  { slug: 'sesudah makan', arab: 'Alhamdulillāhil-ladzī ath\'amanā wa saqānā wa ja\'alanā minal-muslimīn.', arti: 'Segala puji bagi Allah yang telah memberi kami makan dan minum serta menjadikan kami termasuk orang-orang Islam.' },
  { slug: 'bangun tidur', arab: 'Alhamdulillāhil-ladzī ahyānā ba\'da mā amātanā wa ilaihin-nusyūr.', arti: 'Segala puji bagi Allah yang telah menghidupkan kami setelah mematikan kami, dan kepada-Nya kami dibangkitkan.' },
  { slug: 'sebelum tidur', arab: 'Bismika Allāhumma amūtu wa ahyā.', arti: 'Dengan nama-Mu ya Allah, aku mati dan aku hidup.' },
  { slug: 'masuk rumah', arab: 'Allāhumma innī as\'aluka khairol-maulaji wa khairol-makhraji, bismillāhi walajnā wa bismillāhi kharajnā wa \'alallāhi rabbinā tawakkalnā.', arti: 'Ya Allah, aku memohon kepada-Mu kebaikan saat masuk dan kebaikan saat keluar. Dengan nama Allah kami masuk dan keluar, dan kepada Allah Tuhan kami, kami bertawakal.' },
  { slug: 'keluar rumah', arab: 'Bismillāhi tawakkaltu \'alallāh, lā haula wa lā quwwata illā billāh.', arti: 'Dengan nama Allah aku bertawakal kepada Allah, tidak ada daya dan kekuatan kecuali dengan pertolongan Allah.' },
  { slug: 'masuk masjid', arab: 'Allāhummaghfir lī dzunūbī waftah lī abwāba rahmatik.', arti: 'Ya Allah, ampunilah dosa-dosaku dan bukakanlah pintu-pintu rahmat-Mu.' },
  { slug: 'keluar masjid', arab: 'Allāhummaghfir lī dzunūbī waftah lī abwāba fadhlik.', arti: 'Ya Allah, ampunilah dosa-dosaku dan bukakanlah pintu-pintu karunia-Mu.' },
  { slug: 'naik kendaraan', arab: 'Subhānalladzī sakhkhara lanā hādzā wa mā kunnā lahū muqrinīn, wa innā ilā rabbinā lamunqalibūn.', arti: 'Maha Suci Allah yang telah menundukkan kendaraan ini untuk kami, padahal kami sebelumnya tidak mampu menguasainya. Dan sesungguhnya kami akan kembali kepada Tuhan kami.' },
  { slug: 'belajar', arab: 'Allāhummaftah \'alainā hikmataka wansyur \'alainā min khazā\'ini rahmatik, yā arhamar-rāhimīn.', arti: 'Ya Allah, bukakanlah hikmah-Mu kepada kami dan limpahkanlah rahmat-Mu kepada kami, wahai Yang Maha Penyayang.' }
]
const NIAT_PUASA = {
  ramadhan: { nama: 'Puasa Ramadhan', teks: 'Nawaitu shauma ghadin \'an adā\'i fardhi syahri Ramadhāna hādzihis-sanati lillāhi ta\'ālā.' },
  senin: { nama: 'Puasa Senin', teks: 'Nawaitu shauma yaumil-itsnaini sunnatan lillāhi ta\'ālā.' },
  kamis: { nama: 'Puasa Kamis', teks: 'Nawaitu shauma yaumil-khamīsi sunnatan lillāhi ta\'ālā.' },
  syawal: { nama: 'Puasa Syawal', teks: 'Nawaitu shauma ghadin \'an adā\'i sunnati Syawwāl lillāhi ta\'ālā.' },
  arafah: { nama: 'Puasa Arafah', teks: 'Nawaitu shauma \'Arafata sunnatan lillāhi ta\'ālā.' },
  asyura: { nama: 'Puasa Asyura', teks: 'Nawaitu shauma \'Āsyūrā\'a sunnatan lillāhi ta\'ālā.' },
  daud: { nama: 'Puasa Daud', teks: 'Nawaitu shauma Dāwūda sunnatan lillāhi ta\'ālā.' }
}
const KALIMAT = [
  { t: 'Subhānallāh', arti: 'Maha Suci Allah', pakai: 'Saat melihat sesuatu yang menakjubkan / bertasbih.' },
  { t: 'Alhamdulillāh', arti: 'Segala puji bagi Allah', pakai: 'Saat bersyukur / setelah bersin / mendapat nikmat.' },
  { t: 'Allāhu Akbar', arti: 'Allah Maha Besar', pakai: 'Saat takjub, dalam sholat, dan mengagungkan Allah.' },
  { t: 'Lā ilāha illallāh', arti: 'Tiada Tuhan selain Allah', pakai: 'Dzikir utama, pengingat tauhid.' },
  { t: 'Lā haula wa lā quwwata illā billāh', arti: 'Tiada daya dan kekuatan kecuali dengan Allah', pakai: 'Saat menghadapi kesulitan / memulai pekerjaan.' },
  { t: 'Astaghfirullāh', arti: 'Aku memohon ampun kepada Allah', pakai: 'Saat menyadari kesalahan / beristighfar.' },
  { t: 'Māsyā Allāh', arti: 'Atas kehendak Allah (sungguh menakjubkan)', pakai: 'Saat mengagumi sesuatu agar terhindar dari hasad.' },
  { t: 'Insyā Allāh', arti: 'Jika Allah menghendaki', pakai: 'Saat berjanji / merencanakan sesuatu.' },
  { t: 'Bismillāhir-rahmānir-rahīm', arti: 'Dengan nama Allah Yang Maha Pengasih lagi Maha Penyayang', pakai: 'Pembuka segala perbuatan baik.' },
  { t: 'Hasbunallāhu wa ni\'mal-wakīl', arti: 'Cukuplah Allah sebagai penolong kami', pakai: 'Saat menghadapi ujian / ketakutan.' }
]
const ISTIKHARA = `🤲 *SHOLAT & DOA ISTIKHARA*\n\nSholat sunnah 2 rakaat di luar waktu terlarang, lalu berdoa:\n\n"Allāhumma innī astakhīruka bi'ilmika, wa astaqdiruka biqudratika, wa as'aluka min fadhlikal-'azhīm, fa innaka taqdiru wa lā aqdiru, wa ta'lamu wa lā a'lamu, wa anta 'allāmul-ghuyūb. Allāhumma in kunta ta'lamu anna hādzal-amra khairun lī fī dīnī wa ma'āsyī wa 'āqibati amrī, faqdurhu lī wa yassirhu lī, tsumma bārik lī fīh. Wa in kunta ta'lamu anna hādzal-amra syarrun lī fī dīnī wa ma'āsyī wa 'āqibati amrī, fashrifhu 'annī wash-rifnī 'anhu, waqdur liyal-khaira haitsu kāna, tsumma ardhinī bih."\n\nArtinya: Ya Allah, aku memohon pilihan terbaik dengan ilmu-Mu, memohon kemampuan dengan kuasa-Mu, dan memohon karunia-Mu yang besar... (doa istikharah, HR. Bukhari).\n\n_Lakukan dengan hati tenang; jawaban datang lewat kemudahan jalan, ketetapan hati, atau petunjuk keadaan._`
const HAJAT = `🤲 *SHOLAT HAJAT*\n\nSholat sunnah 2 rakaat (boleh lebih, hingga 12 rakaat) di waktu luang — umumnya malam hari — untuk memohon hajat kepada Allah.\n\nTata cara singkat:\n1. Niat: "Ushalli sunnatal-hājati rak'ataini lillāhi ta'ālā."\n2. Rakaat 1: Al-Fatihah + Ayat Kursi (atau surat pendek).\n3. Rakaat 2: Al-Fatihah + Al-Ikhlas.\n4. Setelah salam: perbanyak istighfar, shalawat, lalu sampaikan hajatmu dengan doa yang tulus.\n\nDoa hajat yang umum: "Lā ilāha illallāhul-halīmul-karīm, subhānallāhi rabbil-'arsyil-'azhīm. Alhamdulillāhi rabbil-'ālamīn. As'aluka mūjibāti rahmatik, wa 'azā'ima maghfiratik..." (HR. Tirmidzi).\n\n_Sebutkan hajatmu dengan jelas dan yakinlah Allah Maha Mendengar._`

const COMMANDS = ['caridoa', 'doacari', 'doadoa', 'doaharian', 'niatdoa', 'niatpuasa', 'hajat', 'istikhara', 'kalimatthoyyibah']
const config = { name: 'caridoa', alias: [...COMMANDS.slice(1), 'crd', 'doac', 'doah', 'nia', 'niat', 'ist', 'kali'], category: 'islami', description: 'Cari doa, doa harian, niat puasa, hajat, istikharah & kalimat thayyibah', usage: 'caridoa <nama doa> · doaharian · niatpuasa <jenis> · hajat · istikhara · kalimatthoyyibah' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'crd': 'caridoa', 'doac': 'doacari', 'doah': 'doaharian', 'ist': 'istikhara', 'kali': 'kalimatthoyyibah', 'nia': 'niatdoa', 'niat': 'niatpuasa' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()

  if (cmd === 'caridoa' || cmd === 'doacari' || cmd === 'doadoa') {
    if (!text) {
      await m.reply(`🤲 *CARI DOA*\n\nCara: ${p}caridoa <nama doa>\nContoh: ${p}caridoa sebelum makan\nContoh: ${p}caridoa bangun tidur\n\nDoa yang tersedia (lokal): ${DOA_LOCAL.map((d) => d.slug).join(', ')}`)
      return
    }
    const slug = text.toLowerCase().replace(/\s+/g, '-')
    try {
      const j = await fetchJson('https://doa-doa-api-ahmadramadhan.fly.dev/api/doa/' + encodeURIComponent(slug))
      const d = Array.isArray(j) ? j[0] : j
      const arab = d?.arab || d?.teksArab || d?.doa
      const arti = d?.arti || d?.teksIndonesia || d?.terjemahan
      const judul = d?.judul || d?.nama || text
      if (arab || arti) {
        await m.reply(`🤲 *DOA — ${judul}*\n\n${arab ? arab + '\n\n' : ''}${arti ? `Artinya: "${arti}"` : ''}\n\n_Sumber: doa-doa-api._`)
        return
      }
      throw new Error('tidak ditemukan di API')
    } catch {
      const found = DOA_LOCAL.find((d) => d.slug.includes(text.toLowerCase()) || text.toLowerCase().includes(d.slug))
      if (found) {
        await m.reply(`🤲 *DOA — ${found.slug.toUpperCase()}*\n\n${found.arab}\n\nArtinya: "${found.arti}"\n\n_(Dari daftar lokal — API tidak menjawab.)_`)
        return
      }
      await m.reply(`❌ Doa "${text}" tidak ditemukan.\n\nCoba: ${DOA_LOCAL.map((d) => d.slug).join(', ')}`)
    }
    return
  }

  if (cmd === 'doaharian') {
    const q = text.toLowerCase()
    if (q) {
      const found = DOA_LOCAL.find((d) => d.slug.includes(q))
      if (found) { await m.reply(`🤲 *DOA HARIAN — ${found.slug.toUpperCase()}*\n\n${found.arab}\n\nArtinya: "${found.arti}"`); return }
    }
    await m.reply(`🤲 *DOA HARIAN*\n\n${DOA_LOCAL.map((d, i) => `${i + 1}. ${d.slug}`).join('\n')}\n\nLihat teks: ${p}doaharian <nama doa>\nContoh: ${p}doaharian sebelum tidur\nAtau cari: ${p}caridoa <nama doa>`)
    return
  }

  if (cmd === 'niatdoa') {
    await m.reply(`🤲 *NIAT DOA*\n\nNiat berdoa cukup di dalam hati: berdoa dengan ikhlas, menghadap kiblat bila memungkinkan, mengangkat kedua tangan, memulai dengan pujian kepada Allah & shalawat, lalu menyampaikan permohonan.\n\nDoa yang sering dibaca:\n• Doa sapu jagat: "Rabbanā ātinā fid-dunyā hasanah, wa fil-ākhirati hasanah, wa qinā 'adzāban-nār."\n• Doa mohon ampun: "Rabbanā zhalamnā anfusanā, wa in lam taghfir lanā wa tarhamnā lanakūnanna minal-khāsirīn."\n• Doa untuk orang tua: "Rabbirhamhumā kamā rabbayānī shaghīrā."\n\n_Lihat doa lain: ${p}caridoa <nama doa>_`)
    return
  }

  if (cmd === 'niatpuasa') {
    const key = text.toLowerCase()
    if (!NIAT_PUASA[key]) {
      await m.reply(`🌙 *NIAT PUASA*\n\nJenis: ${Object.keys(NIAT_PUASA).join(', ')}\n\nCara: ${p}niatpuasa <jenis>\nContoh: ${p}niatpuasa ramadhan\nContoh: ${p}niatpuasa senin`)
      return
    }
    const n = NIAT_PUASA[key]
    await m.reply(`🌙 *NIAT PUASA ${n.nama.toUpperCase()}*\n\n"${n.teks}"\n\n_Niat puasa wajib (Ramadhan) diucapkan sebelum fajar; puasa sunnah boleh niat di pagi hari sebelum makan/minum._`)
    return
  }

  if (cmd === 'hajat') { await m.reply(HAJAT); return }
  if (cmd === 'istikhara') { await m.reply(ISTIKHARA); return }

  if (cmd === 'kalimatthoyyibah') {
    const q = text.toLowerCase()
    if (q) {
      const found = KALIMAT.find((k) => k.t.toLowerCase().includes(q) || q.includes(k.t.toLowerCase().slice(0, 6)))
      if (found) { await m.reply(`✨ *KALIMAT THAYYIBAH*\n\n${found.t}\nArtinya: ${found.arti}\nDipakai: ${found.pakai}`); return }
    }
    await m.reply(`✨ *KALIMAT THAYYIBAH*\n\n${KALIMAT.map((k) => `• ${k.t} — ${k.arti}`).join('\n')}\n\nDetail: ${p}kalimatthoyyibah <kalimat>`)
    return
  }

  await m.reply(`🤲 *DOA*\n\n${p}caridoa <nama doa> — cari doa\n${p}doaharian — daftar doa harian\n${p}niatdoa — tuntunan niat berdoa\n${p}niatpuasa <jenis> — niat puasa\n${p}hajat — panduan sholat hajat\n${p}istikhara — panduan sholat & doa istikharah\n${p}kalimatthoyyibah — kalimat thayyibah`)
}

handler.command = [...COMMANDS, "crd", "doac", "doah", "ist", "kali", "nia", "niat"]
handler.help = ['caridoa <nama doa>', 'doaharian', 'niatdoa', 'niatpuasa <jenis>', 'hajat', 'istikhara', 'kalimatthoyyibah']
handler.tags = ['islami']

module.exports = handler