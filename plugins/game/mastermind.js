// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/plugins/game/mastermind.js
// Perubahan: lib/game.js + lib/utils.js + lib/gamesession.js sumber tidak ada di target; helper di-port inline, storage memakai global.db.data.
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


// Port ringkas lib/gamesession.js sumber (sesi per chat+pemain, kedaluwarsa otomatis)
function makeSessions(ttlMs = 30 * 60 * 1000, max = 500) {
  const map = new Map()
  const key = (from, sender) => `${from}|${String(sender).split('@')[0].split(':')[0]}`
  const sweep = () => { const now = Date.now(); for (const [k, v] of map) if (now - v.at > ttlMs) map.delete(k) }
  return {
    get(from, sender) { sweep(); const v = map.get(key(from, sender)); if (v) v.at = Date.now(); return v ? v.state : null },
    set(from, sender, state) { sweep(); if (map.size >= max) map.delete(map.keys().next().value); map.set(key(from, sender), { state, at: Date.now() }); return state },
    del(from, sender) { map.delete(key(from, sender)) }
  }
}

const S = makeSessions()
const MAX = 10
const rnd = () => Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)).join('')
function feedback(code, guess) {
  let exact = 0
  const cc = Array(7).fill(0)
  const gc = Array(7).fill(0)
  for (let i = 0; i < 4; i++) {
    if (code[i] === guess[i]) exact++
    else { cc[+code[i]]++; gc[+guess[i]]++ }
  }
  let part = 0
  for (let d = 1; d <= 6; d++) part += Math.min(cc[d], gc[d])
  return { exact, part }
}
const pegs = (f) => `${'⚫'.repeat(f.exact)}${'⚪'.repeat(f.part)}${'▫️'.repeat(4 - f.exact - f.part)}`
const board = (st) => st.history.map((h, i) => `${String(i + 1).padStart(2, ' ')}. ${h.guess.split('').join(' ')}  ${pegs(h.fb)}`).join('\n')
let handler = async (m, { args, usedPrefix }) => {
  const a = (args[0] || '').toLowerCase()
  let st = S.get(m.chat, m.sender)
  if (a === 'menyerah' || a === 'stop') {
    if (!st) return m.reply('Tidak ada game Mastermind yang berjalan.')
    S.del(m.chat, m.sender)
    return m.reply(`🏳️ Menyerah. Kodenya adalah *${st.code}*.`)
  }
  if (!st || a === 'baru') {
    st = S.set(m.chat, m.sender, { code: rnd(), history: [] })
    return m.reply(`🧠 *MASTERMIND*\nBot menyimpan kode rahasia 4 angka (tiap angka 1-6, boleh berulang). Kamu punya ${MAX} percobaan.\n\n⚫ = angka benar & posisi benar\n⚪ = angka benar tapi posisi salah\n\nTebak: ${usedPrefix}mm 1234`)
  }
  if (!/^[1-6]{4}$/.test(a)) return m.reply(`${st.history.length ? `${board(st)}\n\n` : ''}Tebakan harus 4 angka dari 1 sampai 6, contoh: ${usedPrefix}mm 1234\nSisa percobaan: ${MAX - st.history.length}`)
  const fb = feedback(st.code, a)
  st.history.push({ guess: a, fb })
  if (fb.exact === 4) {
    S.del(m.chat, m.sender)
    const prize = Math.max(2000, 20000 - (st.history.length - 1) * 1800)
    const u = global.db.data.users[m.sender]
    u.money += prize
    return m.reply(`${board(st)}\n\n🎉 *BENAR!* Kode *${st.code}* terpecahkan dalam ${st.history.length} percobaan.\nHadiah: ${rp(prize)} (saldo ${rp(u.money)})`)
  }
  if (st.history.length >= MAX) {
    S.del(m.chat, m.sender)
    return m.reply(`${board(st)}\n\n💀 Percobaan habis. Kodenya *${st.code}*. Main lagi: ${usedPrefix}mm baru`)
  }
  return m.reply(`${board(st)}\n\nSisa percobaan: ${MAX - st.history.length}`)
}
handler.help = ['mastermind']
handler.tags = ['game']
handler.command = /^(mastermind|mm|tebakkode|mast|teb)$/i
module.exports = handler
