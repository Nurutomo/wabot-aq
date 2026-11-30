// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-funtextB.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-funtextB.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-funtextB.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: puisi, roastme, santet (roleplay candaan), senja, sulap
// (trik sulap teks), timecapsule (kapsul waktu), voodoodoll (roleplay candaan),
// yesno (orakel ya/tidak), spinwheel (roda hadiah).
// Catatan: puisi/senja sumber memakai API neoxr dengan key hardcoded milik
// Rara (tidak boleh disalin) — diganti konten orisinal yang ditulis sendiri.
// Santet & voodoodoll hanya teks roleplay lucu, tanpa klaim kekuatan nyata.
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.funB = db.data.raraOtherFun.funB || {}
      return db.data.raraOtherFun.funB
    }
  } catch {}
  MEM.funB = MEM.funB || {}
  return MEM.funB
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function seedPct(s) {
  let h = 2166136261
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) }
  return Math.abs(h % 101)
}
function todayKey() {
  const d = new Date(Date.now() + 7 * 3600 * 1000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}
const PUISI = [
  { title: 'Senja di Ujung Hari', body: 'Senja turun perlahan di ujung hari,\nmembawa pulang cahaya yang lelah berseri.\nLangit menulis pesan dengan warna jingga:\n"Besok kita bertemu lagi, jangan lupa bahagia."' },
  { title: 'Kopi Pagi', body: 'Kopi pagi mengepul pelan,\nmenemani mimpi yang belum selesai semalam.\nSeteguk hangat, sejenak tenang —\nhari dimulai bukan dengan tergesa, tapi dengan doa yang tenang.' },
  { title: 'Hujan', body: 'Hujan turun tanpa permisi,\nmengetuk atap dengan irama sendiri.\nDi balik jendela, aku belajar:\nbahwa rindu pun bisa jatuh seperti air —\ntanpa suara, tapi membasahi segalanya.' },
  { title: 'Jalan Pulang', body: 'Jalan pulang tak selalu lurus,\nkadang berbelok, kadang menanjak.\nTapi setiap langkah yang setia\nakan sampai juga pada pintu yang sama:\nrumah, dan orang-orang yang menunggu.' },
  { title: 'Bintang Kecil', body: 'Bintang kecil di langit malam,\nterangmu tak sebesar rembulan.\nTapi kau tetap menyala,\nmengajarkan bahwa kecil pun berarti,\nasal tidak berhenti bersinar.' },
  { title: 'Surat untuk Ibu', body: 'Ibu, doamu adalah kompas yang tak pernah salah arah.\nSaat dunia terasa berat, aku ingat suaramu:\n"Pelan-pelan saja, Nak. Yang penting sampai."\nDan aku sampai — sampai hari ini.' }
]
const SENJA = [
  'Senja mengajarkan: perpisahan pun bisa indah, asal dijalani dengan ikhlas. 🌇',
  'Langit jingga sore ini seperti surat cinta dari hari yang akan berakhir. 🧡',
  'Di ujung senja, semua lelah terasa lebih ringan. Besok adalah halaman baru. 🌅',
  'Matahari terbenam bukan kalah — ia hanya pulang untuk terbit lagi esok hari. ☀️',
  'Senja adalah jeda: antara apa yang sudah lewat dan apa yang belum datang. 🌇',
  'Kalau senja saja bisa pamit dengan indah, kenapa kita takut pada perpisahan? 🌆',
  'Duduklah sebentar. Lihat langit berubah warna. Tidak semua hal harus dikejar. 🧡',
  'Senja di kotamu dan senja di kotaku — langitnya sama, rindunya yang beda. 🌇'
]
const ROASTS = [
  'Kamu itu seperti WiFi lemot: semua orang berharap padamu, tapi ujung-ujungnya kecewa.',
  'Wajahmu mengingatkan aku pada hari Senin: tidak ada yang menantikannya, tapi selalu datang juga.',
  'Kamu bilang mau diet, tapi yang kurus cuma niatmu.',
  'Otakmu seperti browser dengan 100 tab terbuka — dan tidak ada satu pun yang sedang dibaca.',
  'Kamu itu bukti nyata bahwa charger HP lebih setia daripada janji.',
  'Kalau malas itu olahraga, kamu sudah jadi atlet nasional.',
  'Kamu tidur jam 3 pagi lalu heran kenapa bangun siang. Misteri yang belum terpecahkan.',
  'Dompetmu lebih sering kosong daripada kulkas anak kos akhir bulan.'
]
const WHEEL = [
  { text: '🎉 JACKPOT! 100 poin!', pts: 100 }, { text: '✨ 50 poin!', pts: 50 },
  { text: '🙂 20 poin!', pts: 20 }, { text: '😅 10 poin!', pts: 10 },
  { text: '💨 Zonk! Tidak dapat apa-apa.', pts: 0 }, { text: '🍀 30 poin!', pts: 30 },
  { text: '🎁 Bonus misteri: 40 poin!', pts: 40 }, { text: '😢 Zonk lagi. Coba putar lagi!', pts: 0 }
]
const YESNO = [
  { a: 'Ya. ✅', w: 'Sepertinya ya — semesta mengangguk.' },
  { a: 'Tidak. ❌', w: 'Sepertinya tidak — bukan waktunya.' },
  { a: 'Mungkin. 🤔', w: 'Bisa ya, bisa tidak. Tergantung usahamu.' },
  { a: 'Tentu saja! 🎉', w: 'Sangat ya! Jangan ragu lagi.' },
  { a: 'Jangan dulu. ⏳', w: 'Tunggu momen yang lebih tepat.' },
  { a: 'Tanyakan lagi nanti. 🔮', w: 'Jawabannya masih kabur seperti sinyal hujan.' }
]
const SULAP_TRICKS = [
  { name: 'Kartu Pikiran', desc: 'Pikirkan satu kartu remi (mis. As Sekop). Sekarang bayangkan aku mengambilnya dari dek... dan... kartu yang kamu pikirkan adalah As Sekop! (Kalau salah, berarti kamu tidak fokus. 😄)' },
  { name: 'Koin Menghilang', desc: 'Aku meletakkan koin di tangan, meniupnya... dan koin itu menghilang! Ke mana? Ke dalam sakumu — coba cek saku celanamu. (Kalau tidak ada, berarti triknya berhasil terlalu jauh.)' },
  { name: 'Tebak Angka', desc: 'Pikirkan angka 1-10, kalikan 2, tambah 10, bagi 2, kurangi angka awalmu. Hasilnya... 5! Selalu 5. Matematika adalah sulap paling jujur. 🎩' },
  { name: 'Membaca Pikiran', desc: 'Kamu sedang berpikir: "Ah, paling juga bohong." — Benar kan? Aku bisa membaca pikiran. (Atau mungkin aku hanya menebak hal yang paling mungkin.)' }
]

const COMMANDS = ['puisi', 'roastme', 'santet', 'senja', 'sulap', 'timecapsule', 'voodoodoll', 'yesno']
const SPIN_CMDS = ['spinwheel']
const ALL = [...COMMANDS, ...SPIN_CMDS]
const config = { name: 'puisi', alias: [...ALL.slice(1), 'rstm', 'tmc', 'voo', 'spnw'], category: 'fun', description: 'Puisi, roast, santet & voodoo (candaan), senja, sulap, kapsul waktu, yes/no & roda hadiah', usage: 'puisi · roastme · santet @user · senja · sulap · timecapsule · voodoodoll @user · yesno <pertanyaan> · spinwheel' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'rstm': 'roastme', 'spnw': 'spinwheel', 'tmc': 'timecapsule', 'voo': 'voodoodoll' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()

  if (cmd === 'puisi') {
    const q = text.toLowerCase()
    const found = PUISI.find((x) => x.title.toLowerCase().includes(q)) || pick(PUISI)
    await m.reply(`📜 *PUISI — ${found.title}*\n\n${found.body}\n\n_(Puisi orisinal, ditulis untuk bot ini. Ketik ${p}puisi lagi untuk puisi lain.)_`)
    return
  }
  if (cmd === 'senja') {
    await m.reply(`🌇 *SENJA*\n\n${pick(SENJA)}\n\n_Ketik ${p}senja lagi untuk kalimat senja lain._`)
    return
  }
  if (cmd === 'roastme') {
    await m.reply(`🔥 *ROAST ME*\n\nKamu minta di-roast, jadi jangan baper ya:\n\n${pick(ROASTS)}\n\n_(Roast ringan & bercanda. Ketik ${p}roastme lagi untuk roast lain.)_`)
    return
  }
  if (cmd === 'santet') {
    const target = (m.mentionedJid || [])[0]
    const name = target ? '@' + target.split('@')[0] : (text || 'seseorang')
    await m.reply(`🧙‍♂️ *SANTET (CANDAAN)*\n\n${name} baru saja "disantet"... dengan doa baik! ✨\n\nEfeknya: semoga harimu lancar, rezeki lancar, dan tidak diganggu hal aneh-aneh.\n\n_(Ini roleplay lucu — santet sungguhan tidak ada di sini. Yang ada hanya doa baik.)_`)
    return
  }
  if (cmd === 'voodoodoll') {
    const target = (m.mentionedJid || [])[0]
    const name = target ? '@' + target.split('@')[0] : (text || 'seseorang')
    await m.reply(`🎎 *VOODOO DOLL (CANDAAN)*\n\nBoneka voodoo untuk ${name} sudah dibuat... dari kain perca dan benang warna-warni. 🧵\n\nSaat bonekanya dicubit, ${name} cuma merasa... geli sedikit. Tidak ada efek lain, tenang saja.\n\n_(Roleplay lucu — boneka ini tidak punya kekuatan apa-apa.)_`)
    return
  }
  if (cmd === 'sulap') {
    const t = pick(SULAP_TRICKS)
    await m.reply(`🎩 *SULAP — ${t.name}*\n\n${t.desc}\n\n_Ketik ${p}sulap lagi untuk trik lain._`)
    return
  }
  if (cmd === 'yesno') {
    if (!text) { await m.reply(`🔮 *YES / NO*\n\nCara: ${p}yesno <pertanyaan>\nContoh: ${p}yesno Apakah aku harus tidur sekarang?`); return }
    const r = YESNO[seedPct('yn:' + text.toLowerCase()) % YESNO.length]
    await m.reply(`🔮 *YES / NO*\n\nPertanyaan: "${text}"\nJawaban: *${r.a}*\n${r.w}\n\n_Hiburan saja — keputusan tetap di tanganmu._`)
    return
  }
  if (cmd === 'spinwheel') {
    const r = pick(WHEEL)
    const key = 'spin:' + m.sender
    st.points = st.points || {}
    st.points[m.sender] = (st.points[m.sender] || 0) + r.pts
    await m.reply(`🎡 *SPIN WHEEL*\n\nRoda berputar... berputar... dan berhenti di:\n\n${r.text}\nTotal poinmu: ${st.points[m.sender]}\n\n_Putar lagi: ${p}spinwheel_`)
    return
  }
  if (cmd === 'timecapsule') {
    const key = 'tc:' + m.sender
    const low = text.toLowerCase()
    if (low.startsWith('tulis ') || low.startsWith('simpan ')) {
      const rest = text.replace(/^(tulis|simpan)\s+/i, '').trim()
      const [dateS, ...msgParts] = rest.split(/\s+/)
      const msg = msgParts.join(' ')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateS || '') || !msg) {
        await m.reply(`Cara: ${p}timecapsule tulis <YYYY-MM-DD> <pesan>\nContoh: ${p}timecapsule tulis 2027-06-01 Halo aku dari masa lalu!`)
        return
      }
      st[key] = st[key] || []
      st[key].push({ date: dateS, msg })
      await m.reply(`⏳ Kapsul waktu tersimpan. Akan terbuka pada *${dateS}*.\n\nBuka kapsul yang sudah waktunya: ${p}timecapsule buka`)
      return
    }
    if (low === 'buka' || low === 'list' || !text) {
      const list = st[key] || []
      const today = todayKey()
      const due = list.filter((x) => x.date <= today)
      const waiting = list.filter((x) => x.date > today)
      let out = '⏳ *TIME CAPSULE*\n'
      if (due.length) out += `\n*Terbuka:*\n${due.map((x) => `• [${x.date}] ${x.msg}`).join('\n')}`
      if (waiting.length) out += `\n\n*Masih tersegel (${waiting.length}):*\n${waiting.map((x) => `• ${x.date}`).join('\n')}`
      if (!list.length) out += `\nBelum ada kapsul.\n\nSimpan: ${p}timecapsule tulis <YYYY-MM-DD> <pesan>`
      await m.reply(out)
      return
    }
    await m.reply(`⏳ *TIME CAPSULE*\n\n${p}timecapsule tulis <YYYY-MM-DD> <pesan>\n${p}timecapsule buka — buka kapsul yang sudah waktunya`)
    return
  }

  await m.reply(`🎭 *FUN*\n\n${p}puisi — puisi orisinal\n${p}roastme — roast ringan (kamu yang minta)\n${p}santet @user — roleplay candaan\n${p}senja — kalimat senja\n${p}sulap — trik sulap teks\n${p}timecapsule — kapsul waktu\n${p}voodoodoll @user — roleplay candaan\n${p}yesno <pertanyaan> — orakel ya/tidak\n${p}spinwheel — roda hadiah`)
}

handler.command = [...ALL, "rstm", "spnw", "tmc", "voo"]
handler.help = ['puisi', 'roastme', 'santet @user', 'senja', 'sulap', 'timecapsule', 'voodoodoll @user', 'yesno <pertanyaan>', 'spinwheel']
handler.tags = ['fun']

module.exports = handler