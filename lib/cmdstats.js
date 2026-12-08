// lib/cmdstats.js — hitung pemakaian perintah (untuk .topcmd dan .riwayat).
// Adaptasi dari xorizn-bot (ISC) src/lib/cmdstats.js + src/lib/store.js
// — Stage 7 Batch B (2026-11-29).
// Perubahan:
// - Store xorizn (createStore + global.__coreStore + database/*.json) diganti
//   store JSON mandiri target: data/cmdstats.json, tulis debounce 1 detik +
//   flush saat proses keluar (SIGINT/SIGTERM/exit).
// - Pencatatan dipanggil dari handler.js (satu baris, try/catch, setelah
//   plugin berhasil dieksekusi) — padanan src/lib/runtime.js:247 di xorizn.
// - userOf di-inline. Tanpa dependensi baru.
const fs = require('fs')
const path = require('path')

const file = path.join(__dirname, '..', 'data', 'cmdstats.json')

const defaults = { total: 0, cmds: {}, users: {} }
let data = JSON.parse(JSON.stringify(defaults))
try {
  Object.assign(data, JSON.parse(fs.readFileSync(file, 'utf8')))
} catch {}

let timer = null
function write() {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(data, null, 2))
  } catch (err) {
    console.log('[CMDSTATS] gagal menyimpan:', err.message)
  }
}
function save() {
  clearTimeout(timer)
  timer = setTimeout(write, 1000)
}
function flush() {
  clearTimeout(timer)
  write()
}

const userOf = (jid) => String(jid || '').split('@')[0].split(':')[0]

function hit(command, sender) {
  const cmd = String(command || '').toLowerCase()
  if (!cmd) return
  data.total++
  data.cmds[cmd] = (data.cmds[cmd] || 0) + 1
  const u = (data.users[userOf(sender)] ||= { n: 0, cmds: {} })
  u.n++
  u.cmds[cmd] = (u.cmds[cmd] || 0) + 1
  save()
}

const topCmds = (n = 10) => Object.entries(data.cmds).sort((a, b) => b[1] - a[1]).slice(0, n)
const userStat = (sender) => data.users[userOf(sender)] || { n: 0, cmds: {} }
const total = () => data.total

// Pastikan data tersimpan saat bot dimatikan/restart
process.once('exit', flush)
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.once(sig, () => { flush(); process.exit(0) })
}

module.exports = { hit, topCmds, userStat, total, flush }
