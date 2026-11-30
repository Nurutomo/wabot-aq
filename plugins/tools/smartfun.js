// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-smartfun.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-smartfun.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-smartfun.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: personacard (smart/personacard.js) — kartu persona dari
// nama; rizzmeter (smart/rizzmeter.js) — skor gombal deterministik dari nama;
// sleepcoach (smart/sleepcoach.js) — status & saran tidur dari jam saat ini;
// sentiment (smart/sentiment.js) — analisis mood teks yang di-reply/ditulis;
// smartmoderation (smart/smartmoderation.js) — toggle moderasi anti-toxic grup.
// Semua logika lokal, tanpa API/key. Daftar kata & persona ditulis dari nol.
// CATATAN: smartmoderation hanya menyimpan status; penegakan otomatis butuh
// hook dispatcher bot yang tidak tersedia untuk plugin asing.
const MEM = (globalThis.__raraOtherTools || (globalThis.__raraOtherTools = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherTools || typeof d.raraOtherTools !== 'object') d.raraOtherTools = {}
      return d.raraOtherTools
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const phone = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')
function hashStr(s) {
  let h = 2166136261
  for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) }
  return Math.abs(h)
}
function pickTarget(m, ctx) {
  const men = Array.isArray(m.mentionedJid) ? m.mentionedJid : []
  if (men.length) return men[0]
  const q = m.quoted
  if (q && q.sender) return q.sender
  return m.sender
}

const config = {
  name: 'personacard',
  alias: ['personacard', 'rizzmeter', 'sleepcoach', 'sentiment', 'smartmoderation', 'prsn', 'riz', 'slee', 'sent', 'smn'],
  category: 'other',
  description: 'Persona card, rizz meter, sleep coach, sentiment, smart moderation',
  usage: '.personacard [@user] | .rizzmeter [@user] | .sleepcoach | .sentiment (reply teks) | .smartmoderation on|off'
}

const PERSONAS = [
  { type: 'Sang Pemikir', trait: 'Tenang, analitis, suka memikirkan hal dalam-dalam sebelum bicara.', color: 'Biru tua', num: 7 },
  { type: 'Sang Petualang', trait: 'Penasaran, berani coba hal baru, susah diam di satu tempat.', color: 'Oranye', num: 3 },
  { type: 'Sang Penjaga', trait: 'Setia, protektif pada orang dekat, bisa diandalkan kapan saja.', color: 'Hijau', num: 9 },
  { type: 'Sang Kreator', trait: 'Imajinatif, suka bikin sesuatu dari nol, idenya nggak pernah habis.', color: 'Ungu', num: 5 },
  { type: 'Sang Penghibur', trait: 'Humoris, gampang bikin suasana cair, teman curhat terbaik.', color: 'Kuning', num: 2 },
  { type: 'Sang Pemimpin', trait: 'Tegas, berani ambil keputusan, orang lain gampang mengikutinya.', color: 'Merah', num: 1 },
  { type: 'Sang Penenang', trait: 'Sabar, pendengar yang baik, kehadirannya bikin adem.', color: 'Biru langit', num: 8 },
  { type: 'Sang Penantang', trait: 'Kompetitif, suka tantangan, pantang menyerah sebelum menang.', color: 'Hitam', num: 4 }
]
const PICKUP = [
  'Kamu tahu nggak bedanya kamu sama WiFi? WiFi bisa disconnect, kamu nggak bisa lepas dari pikiranku.',
  'Kalau kamu jadi kopi, kamu pasti kopi susu — manisnya pas, bikin nagih.',
  'Aku nggak percaya zodiak, tapi kayaknya bintang-bintang sengaja mempertemukan kita.',
  'Kamu itu kayak charger — tanpa kamu, hariku lowbat terus.',
  'Kalau senyum itu pajak, kamu pasti sudah jadi orang terkaya di sini.',
  'Aku kira hari ini biasa aja, sampai kamu muncul.'
]
const ROASTS = [
  'Rizz kamu kayak sinyal di basement — ada, tapi susah banget dicari.',
  'Gombalanmu itu kayak lagu yang diputar terbalik: niatnya keren, hasilnya bikin bingung.',
  'Kamu itu bukti bahwa percaya diri dan kemampuan kadang jalan sendiri-sendiri.',
  'Kalau gombal itu olahraga, kamu masih pemanasan dari tahun lalu.'
]
const POS_WORDS = ['senang', 'bahagia', 'suka', 'cinta', 'mantap', 'keren', 'bagus', 'hebat', 'asyik', 'seru', 'lucu', 'baik', 'terima kasih', 'makasih', 'semangat', 'berhasil', 'menang', 'indah', 'damai', 'lega', 'bangga', 'sayang', 'gemas', 'top', 'jos', 'oke banget']
const NEG_WORDS = ['sedih', 'marah', 'kesal', 'kecewa', 'benci', 'buruk', 'jelek', 'gagal', 'kalah', 'capek', 'lelah', 'stres', 'pusing', 'sakit', 'susah', 'sulit', 'bosan', 'sepi', 'takut', 'khawatir', 'parah', 'payah', 'ngeselin', 'baper', 'galau', 'patah hati', 'ditolak', 'rugi']
const TOXIC_WORDS = ['anjing', 'bangsat', 'bajingan', 'tolol', 'goblok', 'idiot', 'kampret', 'babi', 'setan', 'jancuk', 'kontol', 'memek', 'ngentot', 'asu', 'bego']

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'prsn': 'personacard', 'riz': 'rizzmeter', 'sent': 'sentiment', 'slee': 'sleepcoach', 'smn': 'smartmoderation' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')
  const s = store()

  if (cmd === 'personacard') {
    const target = pickTarget(m, ctx)
    const nm = target === m.sender ? (m.pushName || phone(target)) : phone(target)
    const per = PERSONAS[hashStr(nm.toLowerCase()) % PERSONAS.length]
    const day = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })
    return m.reply('🎴 *Persona Card*\n\nNama: ' + nm + '\nPersona: *' + per.type + '*\nSifat: ' + per.trait + '\nWarna hoki: ' + per.color + ' • Angka hoki: ' + per.num + '\nTanggal: ' + day + '\n\n_Hanya untuk hiburan._')
  }

  if (cmd === 'rizzmeter') {
    const target = pickTarget(m, ctx)
    const nm = target === m.sender ? (m.pushName || phone(target)) : phone(target)
    const score = hashStr(nm.toLowerCase() + new Date().toLocaleDateString('id-ID')) % 101
    const bar = '█'.repeat(Math.round(score / 10)) + '░'.repeat(10 - Math.round(score / 10))
    const verdict = score >= 80 ? 'RIZZ GOD 👑' : score >= 60 ? 'Cukup Memikat 😎' : score >= 40 ? 'Biasa Aja 🙂' : score >= 20 ? 'Butuh Latihan 😅' : 'Rizz Minus 💀'
    const line = score >= 50
      ? '\n\nPickup line kamu:\n"' + PICKUP[hashStr(nm) % PICKUP.length] + '"'
      : '\n\nRoast:\n"' + ROASTS[hashStr(nm) % ROASTS.length] + '"'
    return m.reply('😏 *Rizz Meter — ' + nm + '*\n\nSkor: *' + score + '/100* — ' + verdict + '\n[' + bar + ']' + line + '\n\n_Hanya untuk hiburan._')
  }

  if (cmd === 'sleepcoach') {
    const hour = new Date(Date.now() + 7 * 3600 * 1000).getUTCHours()
    let status, advice
    if (hour >= 0 && hour < 5) { status = '🦉 Begadang'; advice = 'Kamu masih aktif jam segini. Usahakan tidur sebelum subuh biar badan nggak drop.' }
    else if (hour >= 5 && hour < 9) { status = '🌅 Pagi'; advice = 'Sudah bangun pagi, mantap! Sarapan dulu, jangan langsung mantengin layar.' }
    else if (hour >= 9 && hour < 17) { status = '☀️ Aktif'; advice = 'Jam produktif. Kalau ngantuk, tidur siang 15-20 menit cukup.' }
    else if (hour >= 17 && hour < 22) { status = '🌇 Sore'; advice = 'Mulai winding down: kurangi kafein & cahaya layar sebelum tidur.' }
    else { status = '🌙 Malam'; advice = 'Sudah waktunya tidur. Idealnya tidur sebelum jam 23:00.' }
    const bed = hour < 5 ? 'sekarang' : '22:30-23:00'
    return m.reply('😴 *Sleep Coach*\n\nJam sekarang (WIB): ' + String(hour).padStart(2, '0') + ':00\nStatus: ' + status + '\nSaran: ' + advice + '\nJam tidur ideal: ' + bed + '\n\n_Tips umum, bukan saran medis._')
  }

  if (cmd === 'sentiment') {
    let t = text
    if (!t && m.quoted) t = esc(m.quoted.text || m.quoted.caption || '')
    if (!t) return m.reply('📊 *Sentiment*\n\nReply sebuah pesan atau tulis teksnya.\n\nContoh: ' + p + 'sentiment aku senang banget hari ini')
    const low = ' ' + t.toLowerCase() + ' '
    let pos = 0; let neg = 0
    for (const w of POS_WORDS) if (low.includes(w)) pos++
    for (const w of NEG_WORDS) if (low.includes(w)) neg++
    const total = pos + neg
    const score = total === 0 ? 50 : Math.round((pos / total) * 100)
    const mood = score >= 70 ? '😊 Positif' : score >= 45 ? '😐 Netral' : '😞 Negatif'
    return m.reply('📊 *Sentiment Analysis*\n\nTeks: "' + t.slice(0, 120) + '"\nKata positif: ' + pos + ' • Kata negatif: ' + neg + '\nSkor: ' + score + '/100 — ' + mood + '\n\n_Analisis kata kunci sederhana._')
  }

  if (cmd === 'smartmoderation') {
    if (!m.isGroup) return m.reply('🛡️ Smart Moderation hanya untuk grup.')
    if (!s.smartMod) s.smartMod = {}
    const arg = text.toLowerCase()
    if (arg === 'on' || arg === 'off') {
      if (!ctx.isAdmin && !ctx.isOwner) return m.reply('🛡️ Hanya admin grup yang bisa mengatur moderasi.')
      s.smartMod[m.chat] = arg === 'on'
      saveDb()
      return m.reply('🛡️ *Smart Moderation*\n\nStatus: *' + (arg === 'on' ? 'ON' : 'OFF') + '*\n' + (arg === 'on' ? 'Kata toxic akan dideteksi (butuh hook dispatcher untuk penindakan otomatis).' : 'Moderasi dimatikan.'))
    }
    const st = s.smartMod[m.chat] ? 'ON' : 'OFF'
    const toxic = TOXIC_WORDS.slice(0, 10).join(', ')
    return m.reply('🛡️ *Smart Moderation*\n\nStatus grup ini: *' + st + '*\nAtur: ' + p + 'smartmoderation on | off\n\nKata yang dideteksi antara lain: ' + toxic + ', dll.')
  }

  return m.reply('✨ *Smart Fun*\n\n' + p + 'personacard [@user] — kartu persona\n' + p + 'rizzmeter [@user] — skor gombal\n' + p + 'sleepcoach — saran tidur dari jam saat ini\n' + p + 'sentiment (reply teks) — analisis mood\n' + p + 'smartmoderation on|off — moderasi grup')
}

handler.command = ['personacard', 'rizzmeter', 'sleepcoach', 'sentiment', 'smartmoderation', 'prsn', 'riz', 'sent', 'slee', 'smn']
handler.help = ['personacard [@user]', 'rizzmeter [@user]', 'sleepcoach', 'sentiment (reply teks)', 'smartmoderation on|off']
handler.tags = ['other']
module.exports = handler