// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/tools/jadwal.js -> plugins/tools/jadwal.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - Ditulis ulang penuh: sumber memakai kontrak engine xorizn (module.exports +
//   run({sender,args,prefix,reply}) + lib/store + lib/utils + lib/uitext) yang tak
//   ada di target. Versi ini handler ESM wabot-aq biasa + store JSON sendiri di
//   database/jadwal.json (per pengguna, maks 60 entri).
// - Command 'jadwal' BENTROK dengan plugins/group/jadwalbukatutup.js -> dipakai
//   'jadwalku' + 'schedule' saja.
const fs = require('node:fs');
const path = require('node:path');

const STORE_FILE = path.join(process.cwd(), 'database', 'jadwal.json')
const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const ALIAS = { senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6, minggu: 7, ahad: 7, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 }
const MAX = 60

function loadStore() {
  try {
    return JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8'))
  } catch {
    return { users: {} }
  }
}

function saveStore(data) {
  try {
    fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true })
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2))
  } catch (e) {
    console.error('[jadwal] gagal simpan:', e.message)
  }
}

function dayNow(offset = 0) {
  const w = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', weekday: 'short' }).format(new Date())
  const base = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[w]
  return ((base - 1 + offset) % 7) + 1
}

function parseTime(raw) {
  const m = String(raw || '').match(/^(\d{1,2})[:.](\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2])
  return h <= 23 && mi <= 59 ? `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}` : null
}

const sorted = (list) => [...list].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))

let handler = async (m, { args, usedPrefix }) => {
  const prefix = usedPrefix || '.'
  const store = loadStore()
  const me = m.sender
  const list = (store.users[me] ||= [])
  const sub = (args[0] || '').toLowerCase()

  if (['add', 'tambah', 'set'].includes(sub)) {
    const day = ALIAS[(args[1] || '').toLowerCase()]
    const time = parseTime(args[2])
    const title = args.slice(3).join(' ').trim()
    if (!day || !time || !title) {
      return m.reply(`Format: ${prefix}jadwalku add <hari> <jam> <kegiatan>\nContoh: ${prefix}jadwalku add senin 08:00 Kuliah Matematika`)
    }
    if (title.length > 80) return m.reply('Nama kegiatan maksimal 80 karakter.')
    if (list.length >= MAX) return m.reply(`Jadwal penuh (maks ${MAX}). Hapus sebagian dulu dengan ${prefix}jadwalku del <no>.`)
    list.push({ day, time, title })
    saveStore(store)
    return m.reply(`✅ Ditambahkan: *${DAYS[day - 1]} ${time}* — ${title}\nLihat semua: ${prefix}jadwalku semua`)
  }

  if (['del', 'hapus', 'delete', 'rm'].includes(sub)) {
    const all = sorted(list)
    const n = parseInt(args[1], 10)
    if (!(n >= 1 && n <= all.length)) return m.reply(`Nomor tidak ada. Lihat nomor lewat ${prefix}jadwalku semua, lalu ${prefix}jadwalku del <no>.`)
    const gone = all[n - 1]
    list.splice(list.indexOf(gone), 1)
    saveStore(store)
    return m.reply(`🗑️ Dihapus: *${DAYS[gone.day - 1]} ${gone.time}* — ${gone.title}`)
  }

  if (sub === 'reset') {
    if ((args[1] || '').toLowerCase() !== 'ya') return m.reply(`Ini akan menghapus ${list.length} jadwalmu. Ketik *${prefix}jadwalku reset ya* untuk melanjutkan.`)
    store.users[me] = []
    saveStore(store)
    return m.reply('Semua jadwalmu dihapus.')
  }

  if (!list.length) {
    return m.reply(`📖 *BELUM ADA JADWAL*\n\nTambah : ${prefix}jadwalku add senin 08:00 Kuliah\nHari ini : ${prefix}jadwalku\nBesok : ${prefix}jadwalku besok\nSemua : ${prefix}jadwalku semua\nHapus : ${prefix}jadwalku del <no>`)
  }
  const all = sorted(list)
  const idx = new Map(all.map((x, i) => [x, i + 1]))
  const line = (x) => `${idx.get(x)}. ${x.time} • ${x.title}`

  let days
  let title = 'JADWAL SAYA'
  if (sub === 'semua' || sub === 'all' || sub === 'minggu-ini') days = [1, 2, 3, 4, 5, 6, 7]
  else if (sub === 'besok') days = [dayNow(1)]
  else if (ALIAS[sub]) days = [ALIAS[sub]]
  else days = [dayNow(0)]
  if (days.length === 1) title = sub === 'besok' ? 'JADWAL BESOK' : ALIAS[sub] ? `JADWAL ${DAYS[days[0] - 1].toUpperCase()}` : 'JADWAL HARI INI'

  const sections = days
    .map((d) => ({ head: `🗓️ *${DAYS[d - 1].toUpperCase()}*`, lines: all.filter((x) => x.day === d).map(line) }))
    .filter((s) => s.lines.length)
  if (!sections.length) return m.reply(`Tidak ada jadwal untuk ${days.length === 1 ? DAYS[days[0] - 1] : 'minggu ini'}.\nTambah: ${prefix}jadwalku add <hari> <jam> <kegiatan>`)
  const out = [`*${title}*`, '']
  for (const s of sections) {
    out.push(s.head)
    out.push(...s.lines)
    out.push('')
  }
  out.push(`💡 ${prefix}jadwalku add • ${prefix}jadwalku del <no> • ${prefix}jadwalku semua`)
  await m.reply(out.join('\n'))
}

handler.help = ['jadwalku', 'schedule']
handler.tags = ['tools']
handler.command = ['jadwalku', 'schedule', 'jau', 'sche']

module.exports = handler;
