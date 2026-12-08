// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/engine/aurora/plugins/game/tebaklagu.js
// Perubahan: engine aurora tidak ada di target; data lagu diambil dari src/engine/lumen/json/tebaklagu.json (41 lagu, URL mp3 raw.githubusercontent) dan disematkan inline; audio dikirim via conn.sendFile; jawaban via reply + similarity (port checkAnswerAdvanced gameData).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const fetch = require('node-fetch')
const TIMEOUT = 60000
const sessions = new Map() // chat -> { judul, artis, attempts, start, timer }
const SONGS = [
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound4418.mp3', judul: 'Faded', artis: 'Alan Walker' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/pudar.mp3', judul: 'Pudar', artis: 'Rossa' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/after.mp3', judul: 'After School', artis: '[MV] Weeekly(위클리)' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/gatalgatal.mp3', judul: 'De Yang Gatal Gatal Sa', artis: 'Aldo Bz' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/takemyhand.mp3', judul: 'Take My Hand', artis: 'Klaas, Freischwimmer & Sary' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound4027.mp3', judul: 'I Need A Doctors', artis: 'Dr. Dre ft. Eminem, Skylar Grey' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/bitch.mp3', judul: 'Build a Bitch', artis: 'Bella Poarch' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/reason.mp3', judul: 'Just Give Me A Reason', artis: 'P!nk' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound2628.mp3', judul: 'Denyut Jantungku Berdebar', artis: 'Casablanca' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/remember.mp3', judul: 'Remember Out Summer', artis: 'Frogmonster' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/AUD-20220901-WA0015.mp3', judul: 'Feel Only Love', artis: 'Klaas & Mister Ruiz' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound5022.mp3', judul: 'Angel Baby', artis: 'Troye Sivan' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/atmyworst.mp3', judul: 'At My Worst', artis: 'Pink Sweats' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound9422.mp3', judul: 'Rip Love', artis: 'Faouzia' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound3221.mp3', judul: 'Dear Diary', artis: 'Els Warouw' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/kepastian.mp3', judul: 'Kepastian Rasa', artis: 'ZBI Crew' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/lily.mp3', judul: 'Lily', artis: 'Alan Walker' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/unravel.mp3', judul: 'Unravel', artis: 'Tokyo Ghoul' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/Grateful.mp3', judul: 'Grateful', artis: 'Neffex' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/SomethingJustLikeThis.mp3', judul: 'Something Just Like This', artis: 'Alan Walker' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/TroubleIsAFriend.mp3', judul: 'Trouble Is A Friend', artis: 'Lenka' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound7618.mp3', judul: 'Waka Waka', artis: 'Shakira' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound7890.mp3', judul: 'Numb', artis: 'Linkin Park' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/.mp3', judul: 'Die Young', artis: 'Kesha' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/playdate.mp3', judul: 'Play Date', artis: 'Melanie Martinez' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound6251.mp3', judul: 'So Am I', artis: 'Ava Max' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/legendsneverdie.mp3', judul: 'Legends Never Die', artis: 'League of Legends' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/tentangaku.mp3', judul: 'Tentang Aku Kau Dan Dia', artis: 'Kangen Band' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound3347.mp3', judul: 'Ruang Rindu', artis: 'Letto' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound2955.mp3', judul: 'Surat Cinta Untuk Starla', artis: 'Virgoun' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/kusimpan.mp3', judul: 'Kusimpan Rindu Di hati', artis: 'Punk Rock Jalanan' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/Merindukanmu.mp3', judul: 'Merindukanmu', artis: 'Dash Uciha' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound8820.mp3', judul: 'Takkan Terganti', artis: 'Kangen Band' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/DisaatAkuTersakiti.mp3', judul: 'Disaat Aku Tersakiti', artis: 'Dadali' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/Umbrella.mp3', judul: 'Umbrella', artis: 'Rihana' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/lathi.mp3', judul: 'Lathi', artis: 'Weird Genius' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/angan.mp3', judul: 'Angan', artis: 'FDM' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/LoveMeLikeYouDo.mp3', judul: 'Love Me Like You Do', artis: 'Ellie Goulding' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound.mp3', judul: 'Meraih Bintang', artis: 'Via Vallen' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound7782.mp3', judul: 'With You', artis: 'HOAPROX' },
  { lagu: 'https://raw.githubusercontent.com/Aiinne/scrape/main/song/sound8101.mp3', judul: 'Wonderland', artis: 'Axel Johansson' },
]

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
function normalizeAnswer(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9 ]/gi, '').replace(/\s+/g, ' ').trim()
}
function levenshtein(a, b) {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) => Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
  return dp[m][n]
}
function checkAnswer(correct, given) {
  const a = normalizeAnswer(correct), b = normalizeAnswer(given)
  if (!b) return { status: 'wrong', similarity: 0 }
  if (a === b) return { status: 'correct', similarity: 1 }
  if ((a.includes(b) || b.includes(a)) && b.length >= a.length * 0.8) return { status: 'correct', similarity: 0.95 }
  const maxLen = Math.max(a.length, b.length)
  const sim = maxLen ? (maxLen - levenshtein(a, b)) / maxLen : 1
  if (sim >= 0.85) return { status: 'correct', similarity: sim }
  if (sim >= 0.6) return { status: 'close', similarity: sim }
  return { status: 'wrong', similarity: sim }
}
function getHint(answer, reveal) {
  let n = 0
  return String(answer).split('').map((c) => {
    if (c === ' ') return ' '
    if (n < reveal) { n++; return c }
    return '_'
  }).join('')
}
const NYERAH = ['nyerah', 'aku nyerah', 'gw nyerah', 'gue nyerah', 'menyerah', 'aku menyerah', 'give up', 'skip']
function caption(s) {
  return `🎵 *TEBAK LAGU*\n\nDengarkan lagunya, tebak judulnya!\n🎤 Artis: *${s.artis}*\n💡 Hint judul: *${getHint(s.judul, 2)}*\n⏱️ Waktu: *60 detik*\n🎁 Hadiah: *money + EXP*\n\n_Reply pesan ini dengan jawabanmu, atau ketik "nyerah"_`
}

let handler = async (m, { conn }) => {
  const id = m.chat
  const s = sessions.get(id)
  if (s) return conn.reply(m.chat, `⚠️ *Masih ada soal belum terjawab di chat ini*\n\n${caption(s)}`, m)
  const song = pick(SONGS)
  const sess = { judul: song.judul, artis: song.artis, attempts: 0, start: Date.now(), timer: null }
  sess.timer = setTimeout(() => {
    if (sessions.get(id) !== sess) return
    sessions.delete(id)
    conn.reply(m.chat, `⏱️ *Waktu habis!*\n\nJudul lagunya adalah *${song.judul}* — ${song.artis}`, m).catch(() => {})
  }, TIMEOUT)
  if (sess.timer.unref) sess.timer.unref()
  sessions.set(id, sess)
  try {
    await conn.sendFile(m.chat, song.lagu, 'lagu.mp3', caption(sess), m)
  } catch (e) {
    // Audio gagal dikirim (URL mati dsb.) — soal tetap jalan sebagai tebak judul dari artis + hint
    await conn.reply(m.chat, caption(sess) + '\n\n_(Audio tidak bisa dikirim, tebak dari artis + hint)_', m)
  }
}

handler.before = async function (m, { match }) {
  const s = sessions.get(m.chat)
  if (!s) return
  if (m.isBaileys) return
  if (match && match[0] && match[0][0]) return
  const text = (m.text || '').trim()
  if (!text) return
  const low = text.toLowerCase()
  if (NYERAH.includes(low)) {
    clearTimeout(s.timer)
    sessions.delete(m.chat)
    await m.reply(`🏳️ *Menyerah!*\n\nJudul lagunya adalah *${s.judul}* — ${s.artis}`)
    return true
  }
  const isReply = m.quoted && (m.quoted.fromMe || m.quoted.isBaileys) && /TEBAK LAGU/i.test(m.quoted.text || '') && /Artis:/i.test(m.quoted.text || '')
  if (!isReply) return
  s.attempts++
  const res = checkAnswer(s.judul, text)
  if (res.status === 'correct') {
    clearTimeout(s.timer)
    sessions.delete(m.chat)
    const user = global.db.data.users[m.sender]
    const money = rand(500, 2000)
    const exp = rand(200, 500)
    user.money += money
    user.exp += exp
    await m.reply(`✅ *Benar!*\n\nJudul: *${s.judul}* — ${s.artis}\nPercobaan: *${s.attempts}x*\n\n🎁 +Rp${money.toLocaleString('id-ID')} money, +${exp} EXP`, m.chat, { mentions: [m.sender] })
    return true
  }
  if (res.status === 'close') {
    await m.reply(`🔥 *Hampir!* Jawabanmu *${Math.round(res.similarity * 100)}%* mirip!`)
    return true
  }
  if (s.attempts >= 10) {
    clearTimeout(s.timer)
    sessions.delete(m.chat)
    await m.reply(`❌ *Percobaan habis!*\n\nJudul lagunya adalah *${s.judul}* — ${s.artis}`)
    return true
  }
  await m.reply(`❌ *Belum benar!* Coba lagi. Hint judul: *${getHint(s.judul, 2 + Math.floor(s.attempts / 2))}*`)
  return true
}

handler.help = ['guesssong']
handler.tags = ['game']
handler.command = /^(guesssong|tl|gues)$/i

module.exports = handler
