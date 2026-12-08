// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-games.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-games.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-games.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: escape (escape room), gachapull (gacha), guessnum (tebak
// angka), memorygame (latih memori), mysterybox (kotak misteri), hotseat
// (pertanyaan hot seat), isekai (generator isekai), futureme (surat untuk diri
// di masa depan), hallfame (papan kehormatan poin), gkarma (poin karma).
// Poin disimpan di global.db.data.raraOtherFun.games dengan fallback memori.
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.games = db.data.raraOtherFun.games || {}
      return db.data.raraOtherFun.games
    }
  } catch {}
  MEM.games = MEM.games || {}
  return MEM.games
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function points(st, jid) {
  st.points = st.points || {}
  return st.points[jid] || 0
}
function addPoints(st, jid, n) {
  st.points = st.points || {}
  st.points[jid] = (st.points[jid] || 0) + n
  return st.points[jid]
}
function todayKey() {
  const d = new Date(Date.now() + 7 * 3600 * 1000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}
const ESCAPE_ROOMS = [
  { title: 'Ruang 1: Perpustakaan Tua', desc: 'Kamu terkunci di perpustakaan tua. Di meja ada buku dengan halaman yang hilang. Petunjuk: "Aku adalah angka yang kalau dikali diriku sendiri hasilnya 49."', answer: '7', hint: 'Akar kuadrat dari 49.' },
  { title: 'Ruang 2: Dapur Misterius', desc: 'Pintu dapur terkunci dengan gembok kata. Petunjuk: "Benda yang selalu datang tapi tidak pernah tiba."', answer: 'besok', hint: 'Hari setelah hari ini.' },
  { title: 'Ruang 3: Lorong Terakhir', desc: 'Di ujung lorong ada brankas dengan kode 3 huruf. Petunjuk: "Aku bersinar di malam hari dan memantulkan cahaya matahari."', answer: 'bulan', hint: 'Benda langit yang terlihat saat malam.' }
]
const HOTSEAT_Q = [
  'Apa hal paling memalukan yang pernah kamu alami di sekolah?',
  'Kalau bisa bertukar hidup dengan siapa pun sehari, siapa dan kenapa?',
  'Rahasia apa yang belum pernah kamu ceritakan ke siapa pun di grup ini?',
  'Apa makanan aneh yang diam-diam kamu suka?',
  'Siapa orang yang paling kamu kagumi, dan kenapa?',
  'Kalau diberi uang 1 miliar tapi harus berhenti main HP selamanya, mau?',
  'Apa kebohongan putih terakhir yang kamu katakan?',
  'Lagu apa yang kamu nyanyikan saat mandi?',
  'Apa ketakutan terbesarmu yang tidak banyak orang tahu?',
  'Kalau bisa menghapus satu kenangan, kenangan apa itu?'
]
const ISEKAI_CLASS = ['Ksatria Pedang Suci', 'Penyihir Api', 'Pemburu Bayangan', 'Tabib Ajaib', 'Pemanah Elf', 'Alkemis Gila', 'Bard Pengembara', 'Koki Kerajaan']
const ISEKAI_WORLD = ['Kerajaan Eldoria yang diserang naga', 'Dunia bawah tanah penuh kristal', 'Pulau terapung di atas awan', 'Hutan terlarang para peri', 'Gurun es abadi', 'Kota langit yang runtuh']
const ISEKAI_QUEST = ['menyelamatkan putri yang diculik', 'menemukan pedang legendaris yang hilang', 'mengalahkan raja iblis', 'memecahkan kutukan 100 tahun', 'menjadi pahlawan turnamen sihir', 'menyelamatkan desa dari wabah aneh']
const GACHA_POOL = [
  { name: 'Pedang Excalibur Mini', rarity: 'SSR', pts: 100 }, { name: 'Mahkota Raja Slime', rarity: 'SSR', pts: 100 },
  { name: 'Jubah Penyihir', rarity: 'SR', pts: 50 }, { name: 'Perisai Naga', rarity: 'SR', pts: 50 }, { name: 'Cincin Keberuntungan', rarity: 'SR', pts: 50 },
  { name: 'Ramuan HP', rarity: 'R', pts: 10 }, { name: 'Roti Bakar', rarity: 'R', pts: 10 }, { name: 'Batu Biasa', rarity: 'R', pts: 5 }, { name: 'Koin Tua', rarity: 'R', pts: 10 }
]
const BOX_REWARDS = [
  { text: 'Kamu dapat 50 poin! 🎉', pts: 50 }, { text: 'Kamu dapat 20 poin! ✨', pts: 20 },
  { text: 'Kotak kosong... hanya ada debu dan penyesalan. 😅', pts: 0 },
  { text: 'Kamu dapat 100 poin! JACKPOT! 🏆', pts: 100 }, { text: 'Kamu dapat 10 poin. Lumayan! 🙂', pts: 10 },
  { text: 'Kamu menemukan peta harta karun palsu. 🗺️', pts: 15 }
]

const COMMANDS = ['escape', 'gachapull', 'guessnum', 'memorygame', 'mysterybox', 'hotseat', 'isekai', 'futureme', 'hallfame', 'gkarma']
const config = { name: 'escape', alias: [...COMMANDS.slice(1), 'gc', 'gum', 'memo', 'mys', 'hots', 'fut', 'hall'], category: 'fun', description: 'Mini game: escape room, gacha, tebak angka, memori, kotak misteri, hotseat, isekai, surat masa depan, hall of fame & karma', usage: 'escape · gachapull · guessnum · memorygame · mysterybox · hotseat · isekai · futureme · hallfame · gkarma' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'fut': 'futureme', 'gc': 'gachapull', 'gum': 'guessnum', 'hall': 'hallfame', 'hots': 'hotseat', 'memo': 'memorygame', 'mys': 'mysterybox' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()
  const low = text.toLowerCase()

  if (cmd === 'escape') {
    const key = 'escape:' + m.chat
    if (low.startsWith('jawab ')) {
      const s = st[key]
      if (!s) { await m.reply(`🚪 Belum ada permainan. Ketik ${p}escape untuk mulai.`); return }
      const ans = text.slice(6).trim().toLowerCase()
      const room = ESCAPE_ROOMS[s.room]
      if (ans === room.answer) {
        if (s.room + 1 >= ESCAPE_ROOMS.length) {
          delete st[key]
          const total = addPoints(st, m.sender, 100)
          await m.reply(`🎉 *KAMU LOLOS!* Kamu berhasil keluar dari semua ruangan!\n\n+100 poin (total: ${total})\n\nMain lagi: ${p}escape`)
        } else {
          s.room++
          const next = ESCAPE_ROOMS[s.room]
          await m.reply(`✅ *BENAR!* Pintu terbuka...\n\n🚪 *${next.title}*\n${next.desc}\n\n_Jawab: ${p}escape jawab <jawaban> · Petunjuk: ${p}escape petunjuk_`)
        }
      } else {
        await m.reply(`❌ Salah. Coba lagi!\n\n_Petunjuk: ${p}escape petunjuk_`)
      }
      return
    }
    if (low === 'petunjuk' || low === 'hint') {
      const s = st[key]
      if (!s) { await m.reply(`🚪 Belum ada permainan. Ketik ${p}escape untuk mulai.`); return }
      await m.reply(`💡 Petunjuk: ${ESCAPE_ROOMS[s.room].hint}`)
      return
    }
    st[key] = { room: 0 }
    const room = ESCAPE_ROOMS[0]
    await m.reply(`🚪 *ESCAPE ROOM*\n\n*${room.title}*\n${room.desc}\n\nJawab: ${p}escape jawab <jawaban>\nPetunjuk: ${p}escape petunjuk\n\n_Ada 3 ruangan. Selesaikan semuanya untuk +100 poin._`)
    return
  }

  if (cmd === 'gachapull') {
    const pityKey = 'pity:' + m.sender
    st[pityKey] = (st[pityKey] || 0) + 1
    let item
    if (st[pityKey] >= 10) { item = pick(GACHA_POOL.filter((x) => x.rarity === 'SSR')); st[pityKey] = 0 }
    else {
      const r = Math.random()
      const pool = r < 0.05 ? GACHA_POOL.filter((x) => x.rarity === 'SSR') : r < 0.30 ? GACHA_POOL.filter((x) => x.rarity === 'SR') : GACHA_POOL.filter((x) => x.rarity === 'R')
      item = pick(pool)
      if (item.rarity === 'SSR') st[pityKey] = 0
    }
    const total = addPoints(st, m.sender, item.pts)
    const stars = item.rarity === 'SSR' ? '🌟🌟🌟' : item.rarity === 'SR' ? '⭐⭐' : '⭐'
    await m.reply(`🎰 *GACHA PULL* ${stars}\n\nKamu mendapatkan: *${item.name}* [${item.rarity}]\n+${item.pts} poin (total: ${total})\n\n_Pity: ${st[pityKey]}/10 — pull ke-10 dijamin SSR._`)
    return
  }

  if (cmd === 'guessnum') {
    const key = 'guess:' + m.chat
    const n = parseInt(text, 10)
    if (!isNaN(n)) {
      const g = st[key]
      if (!g) { await m.reply(`🔢 Belum ada permainan. Ketik ${p}guessnum untuk mulai.`); return }
      g.tries++
      if (n === g.num) {
        delete st[key]
        const total = addPoints(st, m.sender, 30)
        await m.reply(`🎉 *BENAR!* Angkanya memang ${g.num}!\nKamu menebak dalam ${g.tries} percobaan. +30 poin (total: ${total})`)
      } else if (n < g.num) await m.reply(`🔼 Terlalu kecil! Coba angka lebih besar. (Percobaan: ${g.tries})`)
      else await m.reply(`🔽 Terlalu besar! Coba angka lebih kecil. (Percobaan: ${g.tries})`)
      return
    }
    st[key] = { num: 1 + Math.floor(Math.random() * 100), tries: 0 }
    await m.reply(`🔢 *TEBAK ANGKA*\n\nAku sudah memilih angka 1-100.\nTebak dengan: ${p}guessnum <angka>\n\n+30 poin kalau benar!`)
    return
  }

  if (cmd === 'memorygame') {
    const key = 'mem:' + m.sender
    if (low.startsWith('jawab ')) {
      const s = st[key]
      if (!s) { await m.reply(`🧠 Belum ada permainan. Ketik ${p}memorygame untuk mulai.`); return }
      const ans = text.slice(6).trim()
      const correct = ans.replace(/[^0-9]/g, '') === s.seq
      delete st[key]
      if (correct) {
        const total = addPoints(st, m.sender, 40)
        await m.reply(`🎉 *BENAR!* Ingatanmu tajam! +40 poin (total: ${total})`)
      } else {
        await m.reply(`❌ Salah. Urutan yang benar: *${s.seq.split('').join(' ')}*\n\nCoba lagi: ${p}memorygame`)
      }
      return
    }
    const len = 4 + Math.floor(Math.random() * 3)
    const seq = Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('')
    st[key] = { seq }
    await m.reply(`🧠 *MEMORY GAME*\n\nHafalkan urutan angka ini:\n\n*${seq.split('').join('  ')}*\n\nLalu jawab dengan: ${p}memorygame jawab <angka tanpa spasi>\nContoh: ${p}memorygame jawab ${seq}\n\n_(Jangan scroll ke atas ya — jujur itu bagian dari permainan!)_`)
    return
  }

  if (cmd === 'mysterybox') {
    const r = pick(BOX_REWARDS)
    const total = addPoints(st, m.sender, r.pts)
    await m.reply(`🎁 *MYSTERY BOX*\n\nKamu membuka kotak...\n\n${r.text}\nTotal poinmu: ${total}\n\n_Buka lagi: ${p}mysterybox_`)
    return
  }

  if (cmd === 'hotseat') {
    await m.reply(`🔥 *HOT SEAT*\n\n${pick(HOTSEAT_Q)}\n\n_Giliran siapa menjawab? Tag temanmu dan biarkan mereka menjawab dengan jujur! Ketik ${p}hotseat lagi untuk pertanyaan lain._`)
    return
  }

  if (cmd === 'isekai') {
    await m.reply(`🌍 *ISEKAI*\n\nKamu terlempar ke dunia lain dan menjadi *${pick(ISEKAI_CLASS)}* di *${pick(ISEKAI_WORLD)}*.\n\nMisi pertamamu: ${pick(ISEKAI_QUEST)}.\n\n_Semoga beruntung, pahlawan! Ketik ${p}isekai lagi untuk takdir baru._`)
    return
  }

  if (cmd === 'futureme') {
    const key = 'fm:' + m.sender
    if (low.startsWith('tulis ')) {
      const rest = text.slice(6).trim()
      const [dateS, ...msgParts] = rest.split(/\s+/)
      const msg = msgParts.join(' ')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateS || '') || !msg) {
        await m.reply(`Cara: ${p}futureme tulis <YYYY-MM-DD> <pesan>\nContoh: ${p}futureme tulis 2027-01-01 Semoga tahun ini aku sudah lulus!`)
        return
      }
      st[key] = st[key] || []
      st[key].push({ date: dateS, msg })
      await m.reply(`✉️ Surat untuk dirimu di masa depan tersimpan.\nAkan bisa dibuka pada: *${dateS}*\n\nBuka surat yang sudah waktunya: ${p}futureme baca`)
      return
    }
    if (low === 'baca' || low === 'list' || !text) {
      const list = st[key] || []
      const today = todayKey()
      const due = list.filter((x) => x.date <= today)
      const waiting = list.filter((x) => x.date > today)
      let out = '✉️ *FUTURE ME*\n'
      if (due.length) out += `\n*Sudah bisa dibuka:*\n${due.map((x) => `• [${x.date}] ${x.msg}`).join('\n')}`
      if (waiting.length) out += `\n\n*Masih menunggu (${waiting.length}):*\n${waiting.map((x) => `• ${x.date}`).join('\n')}`
      if (!list.length) out += `\nBelum ada surat.\n\nTulis: ${p}futureme tulis <YYYY-MM-DD> <pesan>`
      await m.reply(out)
      return
    }
    await m.reply(`✉️ *FUTURE ME*\n\n${p}futureme tulis <YYYY-MM-DD> <pesan>\n${p}futureme baca — buka surat yang sudah waktunya`)
    return
  }

  if (cmd === 'hallfame') {
    const pts = st.points || {}
    const entries = Object.entries(pts).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 10)
    if (!entries.length) {
      await m.reply(`🏆 *HALL OF FAME*\n\nBelum ada yang mengumpulkan poin.\n\nKumpulkan poin lewat: ${p}gachapull, ${p}mysterybox, ${p}escape, ${p}guessnum, ${p}memorygame`)
      return
    }
    const medals = ['🥇', '🥈', '🥉']
    await m.reply(`🏆 *HALL OF FAME*\n\n${entries.map(([jid, v], i) => `${medals[i] || `${i + 1}.`} ${jid === m.sender ? (m.pushName || 'Kamu') : '@' + jid.split('@')[0]} — ${v} poin`).join('\n')}\n\n_Poinmu: ${points(st, m.sender)}_`)
    return
  }

  if (cmd === 'gkarma') {
    const key = 'karma:' + m.sender
    if (low.startsWith('beri ') || low.startsWith('kasih ')) {
      const men = m.mentionedJid || []
      const target = men[0] || null
      if (!target) { await m.reply(`Cara: ${p}gkarma beri @user\n\nBeri 1 poin karma ke seseorang (maks 1x sehari per orang).`); return }
      if (target === m.sender) { await m.reply('😄 Karma untuk diri sendiri tidak dihitung.'); return }
      const dayKey = 'karmaDay:' + m.sender + ':' + todayKey()
      st[dayKey] = st[dayKey] || []
      if (st[dayKey].includes(target)) { await m.reply('⏳ Kamu sudah memberi karma ke orang ini hari ini. Coba besok lagi.'); return }
      st[dayKey].push(target)
      st.karma = st.karma || {}
      st.karma[target] = (st.karma[target] || 0) + 1
      await m.reply(`💫 Kamu memberi +1 karma ke @${target.split('@')[0]}! Karma mereka sekarang: ${st.karma[target]}.`)
      return
    }
    const mine = (st.karma || {})[m.sender] || 0
    await m.reply(`💫 *KARMA*\n\nKarmamu: *${mine}*\n\nBeri karma: ${p}gkarma beri @user (1x sehari per orang)\nLihat papan: ${p}hallfame`)
    return
  }

  await m.reply(`🎮 *GAMES*\n\n${p}escape — escape room (3 ruangan)\n${p}gachapull — gacha (+poin)\n${p}guessnum — tebak angka 1-100\n${p}memorygame — latih memori\n${p}mysterybox — buka kotak misteri\n${p}hotseat — pertanyaan hot seat\n${p}isekai — generator isekai\n${p}futureme — surat untuk masa depan\n${p}hallfame — papan poin\n${p}gkarma — poin karma`)
}

handler.command = [...COMMANDS, "fut", "gc", "gum", "hall", "hots", "memo", "mys"]
handler.help = ['escape', 'gachapull', 'guessnum', 'memorygame', 'mysterybox', 'hotseat', 'isekai', 'futureme', 'hallfame', 'gkarma']
handler.tags = ['fun', 'game']

module.exports = handler