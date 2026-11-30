// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/tebakan.js
// Perubahan: Tombol lib/interactive.js + lib/richgame.js tidak ada di target; diganti teks: .tebakan tampilkan soal, .tebakan jawab lihat jawaban (+500), .tebakan <jawaban> menebak (+2000 bila benar). Daftar teka-teki disalin dari sumber.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const rp = (n) => 'Rp' + Math.floor(Number(n) || 0).toLocaleString('id-ID')
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
function parseAmount(raw, all) {
  const s = String(raw || '').toLowerCase().replace(/[.,_\s]/g, '')
  if (s === 'all' || s === 'semua') return all
  const m = s.match(/^(\d+)(k|rb|jt)?$/)
  if (!m) return null
  const n = Number(m[1]) * ({ k: 1e3, rb: 1e3, jt: 1e6 }[m[2]] || 1)
  return Number.isSafeInteger(n) ? n : null
}
function duration(ms) {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const d = s % 60
  return [h && `${h} jam`, m && `${m} menit`, (d || (!h && !m)) && `${d} detik`].filter(Boolean).join(' ')
}

const RIDDLES = [
  ['Punya kepala dan ekor, tapi tidak punya badan. Apa itu?', 'Koin'],
  ['Makin diambil makin besar. Apa itu?', 'Lubang'],
  ['Bisa pecah tanpa disentuh. Apa itu?', 'Janji'],
  ['Bisa bicara dalam semua bahasa tanpa belajar. Apa itu?', 'Gema (echo)'],
  ['Makin banyak kamu ambil, makin banyak yang kamu tinggalkan. Apa itu?', 'Jejak kaki'],
  ['Punya kota tapi tak ada rumah, punya sungai tapi tak ada air. Apa itu?', 'Peta'],
  ['Selalu naik tapi tidak pernah turun. Apa itu?', 'Umur'],
  ['Punya leher tapi tidak punya kepala. Apa itu?', 'Botol'],
  ['Basah saat mengeringkan sesuatu. Apa itu?', 'Handuk'],
  ['Punya banyak tuts tapi tidak bisa membuka pintu. Apa itu?', 'Piano'],
  ['Selalu datang tapi tidak pernah tiba. Apa itu?', 'Besok'],
  ['Punya tangan tapi tidak bisa bertepuk tangan. Apa itu?', 'Jam'],
  ['Punya mata tapi tidak bisa melihat. Apa itu?', 'Jarum'],
  ['Makin lama menyala, makin pendek. Apa itu?', 'Lilin'],
  ['Apa yang ada di tengah-tengah kata "PARIS"?', 'Huruf R'],
  ['Punya empat kaki tapi tidak bisa berjalan. Apa itu?', 'Meja'],
  ['Tidak bisa dipegang tapi bisa dipatahkan. Apa itu?', 'Hati']
]
const sessions = new Map() // chat -> { q, a }
let handler = async (m, { args, usedPrefix }) => {
  const s = sessions.get(m.chat)
  const a0 = (args[0] || '').toLowerCase()
  if (a0 === 'jawab') {
    if (!s) return m.reply(`Belum ada tebakan. Mulai dengan ${usedPrefix}tebakan`)
    sessions.delete(m.chat)
    const u = global.db.data.users[m.sender]
    u.money += 500
    return m.reply(`💡 *JAWABAN*\n\n${s.q}\n\n➡️ *${s.a}*\n\n@${String(m.sender).split('@')[0]} +${rp(500)} karena penasaran 😄`, m.chat, { mentions: [m.sender] })
  }
  if (args.length && s) {
    const guess = args.join(' ').toLowerCase().trim()
    const ans = s.a.toLowerCase().replace(/[^a-z ]/g, '').trim()
    if (guess === ans || ans.includes(guess) && guess.length >= 3) {
      sessions.delete(m.chat)
      const u = global.db.data.users[m.sender]
      u.money += 2000
      return m.reply(`✅ *Benar!* Jawabannya memang *${s.a}*.\n🎁 +${rp(2000)}`)
    }
    return m.reply('❌ Belum tepat. Coba lagi, atau lihat jawaban dengan `.tebakan jawab`.')
  }
  const [q, a] = pick(RIDDLES)
  sessions.set(m.chat, { q, a })
  await m.reply(`🤔 *TEBAK-TEBAKAN*\n\n${q}\n\nTebak dengan: ${usedPrefix}tebakan <jawaban>\nLihat jawaban: ${usedPrefix}tebakan jawab (+${rp(500)})\nGanti soal: ${usedPrefix}tebakan`)
}
handler.help = ['tebakan']
handler.tags = ['game']
handler.command = /^(riddle|tebakan|tebaktebakan|teba|ten)$/i
module.exports = handler
