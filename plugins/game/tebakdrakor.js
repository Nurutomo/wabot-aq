// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/engine/aurora/plugins/game/tebakdrakor.js
// Perubahan: engine aurora (gameData/database/levelHelper/contextHelper) tidak ada di target; logika sesi + jawaban (checkAnswerAdvanced/getHint/progressive hint) di-port inline, data soal JSON sumber tidak ada di copy audit sehingga bank soal ditulis baru (teks). Sumber memakai gambar (question.img) — versi target teks saja.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const TIMEOUT = 60000
const POIN_MONEY = [500, 2000]
const POIN_EXP = [200, 500]
const sessions = new Map() // chat -> { q, a, attempts, start, timer }
const BANK = [
  ['Drama tentang tentara dan dokter di negara fiksi Urk', 'descendants of the sun'],
  ['Goblin abadi yang mencari pengantin manusianya', 'goblin'],
  ['Drama tentang jaksa dan wanita yang memimpikan masa depan', 'while you were sleeping'],
  ['Kisah cinta CEO dingin dan sekretarisnya yang resign', 'what\'s wrong with secretary kim'],
  ['Drama tentang game survival berhadiah 45,6 miliar won', 'squid game'],
  ['Kisah wanita yang terdampar di Korea Utara', 'crash landing on you'],
  ['Drama zombie di era Joseon', 'kingdom'],
  ['Drama tentang pengacara cerdas dengan spektrum autisme', 'extraordinary attorney woo'],
  ['Drama tentang alien yang tinggal di Bumi selama 400 tahun', 'my love from the star'],
  ['Kisah cinta antara putri duyung dan penipu ulung', 'the legend of the blue sea'],
  ['Drama tentang koki dan juru masak istana di era Joseon', 'jewel in the palace'],
  ['Drama tentang wanita yang bisa melihat hantu setelah kecelakaan', 'oh my ghost'],
  ['Kisah cinta chaebol dan wanita miskin yang tertukar nasibnya', 'the heirs'],
  ['Drama tentang keluarga kaya yang tinggal di apartemen mewah Hera Palace', 'the penthouse'],
  ['Drama tentang wanita karier yang kembali ke kampung halaman dan bertemu petani', 'hometown cha-cha-cha'],
  ['Drama tentang pelajar yang membalas dendam pada pembully-nya sebagai orang dewasa', 'the glory'],
  ['Drama tentang dua orang yang bertukar tubuh setelah kecelakaan', 'secret garden'],
  ['Kisah jaksa muda yang memburu penjahat dengan cara brutal', 'vincenzo'],
  ['Drama tentang tim medis darurat di rumah sakit', 'dr. romantic'],
  ['Kisah cinta antara manusia dan rubah berekor sembilan', 'tale of the nine tailed'],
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
// Port checkAnswerAdvanced dari src/engine/aurora/src/lib/gameData.js (xorizn-bot)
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
function progressiveHint(answer, attempts) {
  const total = String(answer).replace(/ /g, '').length
  const reveal = Math.min(total, 2 + Math.floor(attempts / 2))
  let n = 0
  return String(answer).split('').map((c) => {
    if (c === ' ') return ' '
    if (n < reveal) { n++; return c }
    return '_'
  }).join('')
}
const fmtSisa = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return s < 60 ? s + ' detik' : Math.floor(s / 60) + 'm ' + (s % 60) + 's'
}
const NYERAH = ['nyerah', 'aku nyerah', 'gw nyerah', 'gue nyerah', 'menyerah', 'aku menyerah', 'give up', 'skip']

function questionText(q, a) {
  return `🎬 *🎬 TEBAK DRAKOR*\n\n${q}\n\n💡 Hint: *${getHint(a, 2)}*\n⏱️ Waktu: *60 detik*\n🎁 Hadiah: *money + EXP*\n\n_Reply pesan ini dengan jawabanmu, atau ketik "nyerah"_`
}

let handler = async (m, { conn, usedPrefix }) => {
  const id = m.chat
  const s = sessions.get(id)
  if (s) {
    return conn.reply(m.chat, `⚠️ *Masih ada soal belum terjawab di chat ini*\n\n${questionText(s.q, s.a)}\n⏱️ Sisa: *${fmtSisa(s.start + TIMEOUT - Date.now())}*`, m)
  }
  const [q, a] = pick(BANK)
  const sess = { q, a, attempts: 0, start: Date.now(), timer: null }
  sess.timer = setTimeout(() => {
    if (sessions.get(id) !== sess) return
    sessions.delete(id)
    conn.reply(m.chat, `⏱️ *Waktu habis!*\n\nJawabannya adalah *${a}*`, m).catch(() => {})
  }, TIMEOUT)
  if (sess.timer.unref) sess.timer.unref()
  sessions.set(id, sess)
  await conn.reply(m.chat, questionText(q, a), m)
}

handler.before = async function (m, { match }) {
  const s = sessions.get(m.chat)
  if (!s) return
  if (m.isBaileys) return
  if (match && match[0] && match[0][0]) return // pesan command, bukan jawaban
  const text = (m.text || '').trim()
  if (!text) return
  const low = text.toLowerCase()
  const isReply = m.quoted && (m.quoted.fromMe || m.quoted.isBaileys) && /TEBAK DRAKOR/i.test(m.quoted.text || '')
  if (NYERAH.includes(low)) {
    clearTimeout(s.timer)
    sessions.delete(m.chat)
    await m.reply(`🏳️ *Menyerah!*\n\nJawabannya adalah *${s.a}*`)
    return true
  }
  if (!isReply) return
  s.attempts++
  const res = checkAnswer(s.a, text)
  if (res.status === 'correct') {
    clearTimeout(s.timer)
    sessions.delete(m.chat)
    const user = global.db.data.users[m.sender]
    const money = rand(POIN_MONEY[0], POIN_MONEY[1])
    const exp = rand(POIN_EXP[0], POIN_EXP[1])
    let bonus = ''
    if (Date.now() - s.start < 10000) { user.limit += 2; bonus = '\n⚡ *Bonus kilat:* +2 Limit' }
    user.money += money
    user.exp += exp
    await m.reply(`✅ *Benar!*\n\nJawaban: *${s.a}*\nPercobaan: *${s.attempts}x*\n\n🎁 +Rp${money.toLocaleString('id-ID')} money, +${exp} EXP${bonus}`, m.chat, { mentions: [m.sender] })
    return true
  }
  if (res.status === 'close') {
    await m.reply(`🔥 *Hampir!* Jawabanmu *${Math.round(res.similarity * 100)}%* mirip!\n_Sisa waktu: *${fmtSisa(s.start + TIMEOUT - Date.now())}*_`)
    return true
  }
  if (s.attempts >= 10) {
    clearTimeout(s.timer)
    sessions.delete(m.chat)
    await m.reply(`❌ *Percobaan habis!*\n\nJawabannya adalah *${s.a}*`)
    return true
  }
  await m.reply(`❌ *Belum benar!* Coba lagi, ini hint: *${progressiveHint(s.a, s.attempts)}*\n_Sisa waktu: *${fmtSisa(s.start + TIMEOUT - Date.now())}*_`)
  return true
}

handler.help = ['tebakdrakor']
handler.tags = ['game']
handler.command = /^(drakor|kdrama|tebakdrakor|tor)$/i

module.exports = handler
