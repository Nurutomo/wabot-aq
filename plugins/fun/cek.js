// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-cek.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-cek.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-cek.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: cekowner, cekpartner (cek kecocokan), honesty (skor jujur),
// detektifbohong (game detektif kebohongan), lovecalc (kalkulator cinta),
// moodcheck (cek mood dari teks), moodmeter (meter mood), namavibes (vibes nama),
// ramalancinta (ramalan cinta). Semua skor deterministik dari input (seeded)
// dan berlabel hiburan. moodcheck memakai analisis kata kunci lokal.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function seedPct(s) {
  let h = 2166136261
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) }
  return Math.abs(h % 101)
}
function todayStr() {
  const d = new Date(Date.now() + 7 * 3600 * 1000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}
function bar(pct) {
  const filled = Math.round(pct / 10)
  return '█'.repeat(filled) + '░'.repeat(10 - filled)
}
function nameOf(m, jid) {
  if (!jid) return m.pushName || 'Kamu'
  if (jid === m.sender) return m.pushName || 'Kamu'
  return '@' + String(jid).split('@')[0]
}
const MOOD_WORDS = {
  senang: ['senang', 'bahagia', 'gembira', 'happy', 'asik', 'seru', 'mantap', 'hebat', 'suka', 'cinta', 'sayang', 'lega', 'bangga'],
  sedih: ['sedih', 'kecewa', 'galau', 'patah', 'nangis', 'menangis', 'sepi', 'rindu', 'capek hati', 'down'],
  marah: ['marah', 'kesal', 'sebel', 'benci', 'jengkel', 'dongkol', 'geram'],
  cemas: ['cemas', 'khawatir', 'takut', 'was-was', 'panik', 'deg-degan', 'bingung', 'stres', 'stress'],
  lelah: ['lelah', 'capek', 'cape', 'letih', 'ngantuk', 'lemas', 'pegal'],
  tenang: ['tenang', 'damai', 'santai', 'rileks', 'adem', 'nyaman']
}
const VIBES = ['Misterius', 'Ceria', 'Kalem', 'Berwibawa', 'Hangat', 'Petualang', 'Kreatif', 'Bijaksana', 'Jenaka', 'Elegan']
const RAMAL_CINTA = [
  'Seseorang yang kamu kenal diam-diam memperhatikanmu. Beranikan diri menyapa duluan.',
  'Minggu ini cocok untuk memperbaiki hubungan yang sempat renggang. Minta maaf duluan tidak ada ruginya.',
  'Jodohmu mungkin lebih dekat dari yang kamu kira — bisa jadi teman satu grup ini.',
  'Fokus dulu pada dirimu sendiri. Cinta yang sehat datang saat kamu sudah utuh.',
  'Ada kabar baik soal perasaanmu minggu ini. Siap-siap tersenyum sendiri.',
  'Jangan terburu-buru. Yang tepat akan datang di waktu yang tepat.',
  'Seseorang akan menyatakan perasaan — entah padamu, atau kamulah yang harus menyatakan.',
  'Hubunganmu sedang diuji kecil-kecilan. Komunikasi adalah kuncinya.'
]

const COMMANDS = ['cekowner', 'cekpartner', 'honesty', 'honestycheck', 'skorjujur', 'zhonesty', 'detektifbohong', 'lovecalc', 'moodcheck', 'moodmeter', 'namavibes', 'ramalancinta']
const config = { name: 'cekowner', alias: [...COMMANDS.slice(1), 'ckw', 'hns', 'hnst', 'sko', 'zho', 'dtk', 'lov', 'mood', 'md', 'nmv', 'raa'], category: 'fun', description: 'Cek-cek lucu: owner, partner, jujur, cinta, mood & vibes nama', usage: 'cekowner · cekpartner @user · honesty · lovecalc <nama1>|<nama2> · moodcheck <teks> · namavibes <nama> · ramalancinta <nama>' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ckw': 'cekowner', 'dtk': 'detektifbohong', 'hns': 'honesty', 'hnst': 'honestycheck', 'lov': 'lovecalc', 'md': 'moodmeter', 'mood': 'moodcheck', 'nmv': 'namavibes', 'raa': 'ramalancinta', 'sko': 'skorjujur', 'zho': 'zhonesty' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const isOwner = !!(ctx.isOwner || ctx.isROwner)

  if (cmd === 'cekowner') {
    if (isOwner) { await m.reply('👑 *CEK OWNER*\n\nHasil: 100% — kamu memang owner bot ini. 👑'); return }
    const pct = seedPct(m.sender)
    await m.reply(`👑 *CEK OWNER*\n\nSkor "owner-like" kamu: *${pct}%*\n${bar(pct)}\n\n${pct >= 70 ? 'Hampir mirip owner! Tapi tetap bukan owner. 😄' : pct >= 40 ? 'Ada bakat jadi owner, tapi belum. 🙂' : 'Jauh dari owner — tetap semangat! 😅'}`)
    return
  }

  if (cmd === 'cekpartner') {
    const other = (m.mentionedJid || [])[0] || null
    if (!other) { await m.reply(`💞 *CEK PARTNER*\n\nCara: ${p}cekpartner @user\n\nBot menilai kecocokanmu dengan orang yang ditandai.`); return }
    const pct = seedPct([m.sender, other].sort().join('|') + todayStr())
    await m.reply(`💞 *CEK PARTNER*\n\n${nameOf(m, m.sender)} ❤️ ${nameOf(m, other)}\nKecocokan hari ini: *${pct}%*\n${bar(pct)}\n\n${pct >= 80 ? 'Serasi banget! 💖' : pct >= 50 ? 'Lumayan cocok. 💕' : 'Butuh usaha ekstra. 💪'}\n\n_Hiburan saja — kecocokan asli dibangun lewat komunikasi._`)
    return
  }

  if (cmd === 'honesty' || cmd === 'honestycheck' || cmd === 'skorjujur' || cmd === 'zhonesty') {
    const target = (m.mentionedJid || [])[0] || m.sender
    const pct = seedPct('jujur:' + target + ':' + todayStr())
    const verdict = pct >= 85 ? 'Sangat jujur — sulit berbohong, wajahmu langsung ketahuan.' : pct >= 60 ? 'Cukup jujur — kadang bohong putih demi kebaikan.' : pct >= 35 ? 'Sering menutupi sesuatu — tapi masih dalam batas wajar.' : 'Hmm... detektor kami mendeteksi banyak rahasia. 🤨'
    await m.reply(`🕵️ *HONESTY CHECK*\n\n${nameOf(m, target)}\nSkor kejujuran hari ini: *${pct}%*\n${bar(pct)}\n\n${verdict}\n\n_Hiburan saja, bukan alat ukur sungguhan._`)
    return
  }

  if (cmd === 'detektifbohong') {
    const statement = text
    if (!statement) {
      await m.reply(`🕵️ *DETEKTIF BOHONG*\n\nTulis sebuah pernyataan, bot akan "menganalisisnya".\n\nCara: ${p}detektifbohong <pernyataan>\nContoh: ${p}detektifbohong Aku sudah makan tadi pagi`)
      return
    }
    const pct = seedPct('bohong:' + statement.toLowerCase())
    const verdict = pct >= 70 ? '🚨 TERDETEKSI BOHONG! Detektor kami bergetar hebat.' : pct >= 45 ? '🤔 MERAGUKAN. Ada yang disembunyikan di kalimat ini.' : '✅ Kelihatannya JUJUR. Detektor tenang.'
    await m.reply(`🕵️ *DETEKTIF BOHONG*\n\nPernyataan: "${statement}"\nSkor kebohongan: *${pct}%*\n${bar(pct)}\n\n${verdict}\n\n_Ini permainan — detektor sungguhan tidak ada di sini._`)
    return
  }

  if (cmd === 'lovecalc') {
    const [n1, n2] = text.split('|').map((s) => s?.trim())
    if (!n1 || !n2) {
      await m.reply(`❤️ *LOVE CALC*\n\nCara: ${p}lovecalc <nama1>|<nama2>\nContoh: ${p}lovecalc Budi|Ani`)
      return
    }
    const pct = seedPct('love:' + n1.toLowerCase() + '|' + n2.toLowerCase())
    await m.reply(`❤️ *LOVE CALC*\n\n${n1} ❤️ ${n2}\nKecocokan: *${pct}%*\n${bar(pct)}\n\n${pct >= 85 ? 'Pasangan soulmate! 💖' : pct >= 65 ? 'Serasi! 💕' : pct >= 40 ? 'Butuh perjuangan. 💪' : 'Mungkin lebih cocok jadi teman. 🙂'}\n\n_Hiburan saja._`)
    return
  }

  if (cmd === 'moodcheck' || cmd === 'moodmeter') {
    if (!text) {
      await m.reply(`😊 *${cmd === 'moodmeter' ? 'MOOD METER' : 'MOOD CHECK'}*\n\nCara: ${p}${cmd} <ceritakan harimu>\nContoh: ${p}${cmd} hari ini aku senang karena lulus ujian`)
      return
    }
    const t = text.toLowerCase()
    const scores = {}
    for (const [mood, words] of Object.entries(MOOD_WORDS)) {
      scores[mood] = words.filter((w) => t.includes(w)).length
    }
    const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0]
    const mood = best[1] > 0 ? best[0] : 'biasa'
    const emoji = { senang: '😊', sedih: '😢', marah: '😠', cemas: '😟', lelah: '😴', tenang: '😌', biasa: '😐' }[mood]
    const intensity = Math.min(100, 40 + (best[1] * 15) + (text.length > 60 ? 10 : 0))
    const advice = {
      senang: 'Pertahankan energimu — bagikan kebahagiaanmu ke orang lain hari ini.',
      sedih: 'Tidak apa-apa merasa sedih. Ceritakan ke seseorang yang kamu percaya.',
      marah: 'Tarik napas dulu. Jangan kirim pesan saat emosi masih panas.',
      cemas: 'Tulis apa yang kamu khawatirkan — biasanya lebih kecil dari bayanganmu.',
      lelah: 'Istirahat yang cukup adalah investasi, bukan kemalasan.',
      tenang: 'Nikmati ketenangan ini. Momen damai itu berharga.',
      biasa: 'Hari yang biasa-biasa saja juga punya tempatnya. Semangat!'
    }[mood]
    await m.reply(`${emoji} *${cmd === 'moodmeter' ? 'MOOD METER' : 'MOOD CHECK'}*\n\nMood terdeteksi: *${mood}*\nIntensitas: *${intensity}%*\n${bar(intensity)}\n\n${advice}\n\n_Dideteksi dari kata-kata dalam teksmu (analisis lokal, bukan diagnosis)._`)
    return
  }

  if (cmd === 'namavibes') {
    const nama = text.split(/\s+/)[0] || m.pushName || 'Kamu'
    const vibe = VIBES[seedPct('vibe:' + nama.toLowerCase()) % VIBES.length]
    const energy = seedPct('energy:' + nama.toLowerCase())
    await m.reply(`✨ *NAMA VIBES — ${nama}*\n\nVibes: *${vibe}*\nEnergi: *${energy}%* ${bar(energy)}\n\nNama "${nama}" memancarkan aura ${vibe.toLowerCase()} — orang pertama kali bertemu kamu cenderung merasa ${vibe.toLowerCase() === 'misterius' ? 'penasaran' : vibe.toLowerCase() === 'ceria' ? 'langsung nyaman' : 'terkesan'}.\n\n_Hiburan saja._`)
    return
  }

  if (cmd === 'ramalancinta') {
    const nama = text || m.pushName || 'Kamu'
    const idx = seedPct('ramal:' + nama.toLowerCase() + ':' + todayStr()) % RAMAL_CINTA.length
    await m.reply(`🔮 *RAMALAN CINTA — ${nama}*\n\n${RAMAL_CINTA[idx]}\n\n_Hiburan saja — masa depan cintamu ditentukan oleh tindakanmu, bukan ramalan._`)
    return
  }

  await m.reply(`🔍 *CEK-CEK LUCU*\n\n${p}cekowner — seberapa "owner" dirimu\n${p}cekpartner @user — kecocokan dengan seseorang\n${p}honesty — skor kejujuran\n${p}detektifbohong <pernyataan> — detektor bohong mainan\n${p}lovecalc <nama1>|<nama2> — kalkulator cinta\n${p}moodcheck <teks> — cek mood dari teks\n${p}moodmeter <teks> — meter mood\n${p}namavibes <nama> — vibes namamu\n${p}ramalancinta <nama> — ramalan cinta hari ini`)
}

handler.command = [...COMMANDS, "ckw", "dtk", "hns", "hnst", "lov", "md", "mood", "nmv", "raa", "sko", "zho"]
handler.help = ['cekowner', 'cekpartner @user', 'honesty', 'detektifbohong <pernyataan>', 'lovecalc <nama1>|<nama2>', 'moodcheck <teks>', 'moodmeter <teks>', 'namavibes <nama>', 'ramalancinta <nama>']
handler.tags = ['fun']

module.exports = handler