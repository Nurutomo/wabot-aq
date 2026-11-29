// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/engine/aurora/plugins/game/tebaknegara.js
// Perubahan: engine aurora (gameData/database/levelHelper/contextHelper) tidak ada di target; logika sesi + jawaban (checkAnswerAdvanced/getHint/progressive hint) di-port inline, data soal JSON sumber tidak ada di copy audit sehingga bank soal ditulis baru (teks).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const TIMEOUT = 60000
const POIN_MONEY = [500, 2000]
const POIN_EXP = [200, 500]
const sessions = new Map() // chat -> { q, a, attempts, start, timer }
const BANK = [
  ['Negara kepulauan terbesar di Asia Tenggara, ibu kotanya Jakarta', 'indonesia'],
  ['Negara dengan Menara Eiffel, ibu kotanya Paris', 'prancis'],
  ['Negara matahari terbit, ibu kotanya Tokyo', 'jepang'],
  ['Negara dengan piramida Giza, ibu kotanya Kairo', 'mesir'],
  ['Negara dengan kanguru dan koala, ibu kotanya Canberra', 'australia'],
  ['Negara terbesar di dunia, ibu kotanya Moskow', 'rusia'],
  ['Negara dengan Tembok Besar, ibu kotanya Beijing', 'cina'],
  ['Negara dengan patung Liberty, ibu kotanya Washington', 'amerika serikat'],
  ['Negara dengan Colosseum, ibu kotanya Roma', 'italia'],
  ['Negara dengan Big Ben, ibu kotanya London', 'inggris'],
  ['Negara dengan Taj Mahal, ibu kotanya New Delhi', 'india'],
  ['Negara dengan menara kembar Petronas, ibu kotanya Kuala Lumpur', 'malaysia'],
  ['Negara dengan keju dan kincir angin, ibu kotanya Amsterdam', 'belanda'],
  ['Negara penghasil cokelat dan jam, ibu kotanya Bern', 'swiss'],
  ['Negara dengan aurora dan fjord, ibu kotanya Oslo', 'norwegia'],
  ['Negara dengan piramida suku Maya Chichen Itza', 'meksiko'],
  ['Negara dengan festival Oktoberfest, ibu kotanya Berlin', 'jerman'],
  ['Negara dengan patung Kristus Penebus, ibu kotanya Brasilia', 'brasil'],
  ['Negara dengan pohon maple di benderanya, ibu kotanya Ottawa', 'kanada'],
  ['Negara dengan kota kuno Machu Picchu', 'peru'],
  ['Negara dengan gurun Sahara terluas, ibu kotanya Aljir', 'aljazair'],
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
  return `🌍 *🌍 TEBAK NEGARA*\n\n${q}\n\n💡 Hint: *${getHint(a, 2)}*\n⏱️ Waktu: *60 detik*\n🎁 Hadiah: *money + EXP*\n\n_Reply pesan ini dengan jawabanmu, atau ketik "nyerah"_`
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
  const isReply = m.quoted && (m.quoted.fromMe || m.quoted.isBaileys) && /TEBAK NEGARA/i.test(m.quoted.text || '')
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

handler.help = ['tebaknegara']
handler.tags = ['game']
handler.command = /^(guesscountry|tebaknegara|tn|gssc)$/i

module.exports = handler
