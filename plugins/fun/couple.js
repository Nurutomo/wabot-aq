// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-couple.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-couple.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-couple.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: couple (pasangkan 2 user), cerainikah (putuskan pasangan),
// cintagram (kartu pesan cinta), cintaquiz (kuis cinta), cintatips (tips cinta).
// Semua konten ditulis ulang dari nol; skor kecocokan deterministik dari nama.
const MEM = {}

function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.couple = db.data.raraOtherFun.couple || {}
      return db.data.raraOtherFun.couple
    }
  } catch {}
  MEM.couple = MEM.couple || {}
  return MEM.couple
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function seedPct(s) {
  let h = 2166136261
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) }
  return Math.abs(h % 101)
}
function nameOf(m, jid) {
  if (!jid) return 'Kamu'
  if (jid === m.sender) return m.pushName || 'Kamu'
  return '@' + String(jid).split('@')[0]
}
function targetJid(m, ctx) {
  const men = m.mentionedJid || []
  if (men.length) return men[0]
  const t = String(ctx.text || '').trim()
  const num = t.replace(/[^0-9]/g, '')
  if (num.length >= 9) return num.replace(/^0/, '62') + '@s.whatsapp.net'
  return null
}

const TIPS = [
  'Dengarkan dulu sebelum menanggapi — kadang pasangan cuma butuh didengar, bukan dinasihati.',
  'Rayakan hal kecil: ucapan terima kasih tiap hari lebih awet daripada hadiah besar setahun sekali.',
  'Jangan bahas masalah saat lapar atau lelah. Makan dulu, tidur cukup, baru bicara.',
  'Beri ruang me-time. Rindu itu butuh jarak sedikit, bukan 24 jam menempel.',
  'Minta maaf itu bukan kalah. Yang menang adalah hubungan kalian, bukan ego masing-masing.',
  'Buat ritual kecil berdua: kopi pagi, jalan sore, atau telepon 10 menit sebelum tidur.',
  'Jujur soal uang sejak awal. Banyak ribut besar berawal dari rahasia kecil soal dompet.',
  'Puji di depan orang, kritik berdua saja. Itu aturan emas menjaga harga diri pasangan.',
  'Ingat tanggal penting — tapi kalau lupa, jangan panik: minta maaf tulus + buat momen pengganti.',
  'Tertawa bareng setiap hari. Pasangan yang bisa ketawa bareng, awet bertengkarnya pun singkat.'
]
const QUIZ = [
  { q: 'Bahasa cinta mana yang paling kamu suka?', opts: ['A. Kata-kata pujian', 'B. Waktu berkualitas', 'C. Hadiah kecil', 'D. Sentuhan & pelukan'], ans: null },
  { q: 'Pasanganmu sedang sedih. Apa yang pertama kamu lakukan?', opts: ['A. Peluk dulu, tanya belakangan', 'B. Langsung cari solusi', 'C. Beri dia waktu sendiri', 'D. Ajak makan enak'], ans: null },
  { q: 'Kencan ideal menurutmu?', opts: ['A. Makan malam romantis', 'B. Jalan santai + ngobrol', 'C. Nonton film bareng', 'D. Petualangan / traveling'], ans: null },
  { q: 'Kalau bertengkar, kamu biasanya?', opts: ['A. Diam dulu sampai tenang', 'B. Langsung dibahas sampai selesai', 'C. Minta maaf duluan', 'D. Bikin lelucon biar cair'], ans: null },
  { q: 'Hal kecil apa yang paling bikin kamu merasa dicintai?', opts: ['A. Diingat hal-hal kecil tentangku', 'B. Dibalas chat dengan cepat', 'C. Dibawakan makanan favorit', 'D. Didoakan diam-diam'], ans: null }
]
const GRAMS = [
  'Untukmu yang selalu jadi alasan aku tersenyum tanpa sebab. 💌',
  'Kalau rindu itu lagu, kamu adalah nada yang tak pernah selesai. 🎵',
  'Aku tidak butuh alasan untuk menyayangimu — kehadiranmu saja sudah cukup. ❤️',
  'Semoga harimu sehangat kopi pagi dan semanis senyummu sendiri. ☕',
  'Jarak boleh jauh, tapi doaku selalu sampai duluan sebelum pesanku. 🤲',
  'Kamu itu seperti WiFi: tidak terlihat, tapi tanpamu semuanya terasa putus. 📶',
  'Terima kasih sudah jadi rumah, meski kita belum punya atap yang sama. 🏡',
  'Aku menulis ini bukan karena pandai merangkai kata, tapi karena kamu pantas dibacakan. ✉️'
]

const COMMANDS = ['couple', 'cerainikah', 'cintagram', 'cintaquiz', 'cintatips']
const config = { name: 'couple', alias: [...COMMANDS.slice(1), 'cera', 'cint', 'cntq', 'cntt'], category: 'fun', description: 'Pasangan, kuis & tips cinta', usage: 'couple @user · cerainikah · cintagram <nama> · cintaquiz · cintatips' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'cera': 'cerainikah', 'cint': 'cintagram', 'cntq': 'cintaquiz', 'cntt': 'cintatips' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()

  if (cmd === 'cintatips') {
    await m.reply(`💡 *TIPS CINTA*\n\n${pick(TIPS)}\n\n_Ketik ${p}cintatips lagi untuk tips lain._`)
    return
  }
  if (cmd === 'cintagram') {
    const nama = text.split(/\s+/)[0] || 'Sayang'
    await m.reply(`💌 *CINTAGRAM — untuk ${nama}*\n\n${pick(GRAMS)}\n\n_Dari seseorang yang diam-diam memperhatikanmu._`)
    return
  }
  if (cmd === 'cintaquiz') {
    const key = 'quiz:' + m.chat
    const low = text.toLowerCase()
    if (/^[a-d]$/.test(low) && st[key]) {
      const cur = st[key]
      const letters = ['a', 'b', 'c', 'd']
      const chosen = QUIZ[cur.idx].opts[letters.indexOf(low)]
      delete st[key]
      await m.reply(`💘 *CINTA QUIZ*\n\nKamu memilih: ${chosen}\n\nTidak ada jawaban salah dalam cinta — yang penting kamu jujur pada perasaanmu sendiri. Ketik ${p}cintaquiz untuk soal berikutnya.`)
      return
    }
    const idx = Math.floor(Math.random() * QUIZ.length)
    st[key] = { idx }
    const q = QUIZ[idx]
    await m.reply(`💘 *CINTA QUIZ*\n\n${q.q}\n\n${q.opts.join('\n')}\n\n_Jawab dengan ${p}cintaquiz <a/b/c/d>._`)
    return
  }
  if (cmd === 'couple') {
    const other = targetJid(m, ctx)
    const me = m.sender
    if (!other) {
      await m.reply(`💑 *COUPLE*\n\nPasangkan dirimu dengan seseorang.\n\nCara: ${p}couple @user\nContoh: ${p}couple @teman\n\nPasangan tersimpan dan bisa diputus dengan ${p}cerainikah.`)
      return
    }
    if (other === me) { await m.reply('💑 Mencintai diri sendiri itu bagus, tapi couple butuh dua orang. 😄'); return }
    const pct = seedPct([me, other].sort().join('|'))
    st['pair:' + me] = other
    st['pair:' + other] = me
    const verdict = pct >= 80 ? 'Pasangan serasi! 💖' : pct >= 50 ? 'Cocok, tinggal dijaga. 💕' : 'Butuh usaha ekstra, tapi cinta tak kenal angka. 💪'
    await m.reply(`💑 *COUPLE*\n\n${nameOf(m, me)} ❤️ ${nameOf(m, other)}\nKecocokan: *${pct}%*\n${verdict}\n\n_Pasangan tersimpan. Putuskan dengan ${p}cerainikah._`)
    return
  }
  if (cmd === 'cerainikah') {
    const me = m.sender
    const other = st['pair:' + me]
    if (!other) { await m.reply(`💔 *CERAI NIKAH*\n\nKamu sedang tidak punya pasangan di bot ini. Cari dulu dengan ${p}couple @user.`); return }
    delete st['pair:' + me]
    delete st['pair:' + other]
    await m.reply(`💔 *CERAI NIKAH*\n\nPasangan ${nameOf(m, me)} & ${nameOf(m, other)} resmi diputus (di bot ini).\n\nSemoga masing-masing menemukan yang lebih baik. Ketik ${p}couple @user untuk pasangan baru.`)
    return
  }
  await m.reply(`💑 *COUPLE & CINTA*\n\n${p}couple @user — pasangkan dirimu\n${p}cerainikah — putuskan pasangan\n${p}cintagram <nama> — kartu pesan cinta\n${p}cintaquiz — kuis cinta\n${p}cintatips — tips cinta acak`)
}

handler.command = [...COMMANDS, "cera", "cint", "cntq", "cntt"]
handler.help = ['couple @user', 'cerainikah', 'cintagram <nama>', 'cintaquiz', 'cintatips']
handler.tags = ['fun']

module.exports = handler