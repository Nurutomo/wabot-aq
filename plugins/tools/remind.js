// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/remind.js
// Perubahan: lib/scheduler sumber (pengingat persisten + startScheduler di koneksi) tidak ada di
// target — diganti setTimeout in-memory per proses: pengingat HILANG bila bot restart (batas ini
// ditulis di balasan konfirmasi). parseDuration + formatUptime sumber di-port inline.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const MAX_PER_USER = 20
const MAX_MS = 30 * 24 * 60 * 60 * 1000

function parseDuration(raw) {
  const s = String(raw || '').toLowerCase()
  if (!/^(\d+[dhjms])+$/.test(s)) return null
  const unit = { d: 86400000, h: 3600000, j: 3600000, m: 60000, s: 1000 }
  let total = 0
  for (const [, n, u] of s.matchAll(/(\d+)([dhjms])/g)) total += Number(n) * unit[u]
  return total > 0 ? total : null
}
function formatUptime(sec) {
  sec = Math.floor(sec)
  const d = Math.floor(sec / 86400)
  const h = Math.floor((sec % 86400) / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return [d && `${d} hari`, h && `${h} jam`, m && `${m} menit`, `${s} detik`].filter(Boolean).join(' ')
}
const when = (at) =>
  new Date(at)
    .toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .replace(/(\d)\.(\d)/g, '$1:$2')

const userOf = (jid) => String(jid || '').split('@')[0].split(':')[0]
// daftar in-memory: user -> [{ text, at, timer, chat }]
const reminders = new Map()
let sockRef = null

let handler = async (m, { conn, args, usedPrefix }) => {
  if (conn) sockRef = conn
  const sub = (((args || [])[0] || '')).toLowerCase()
  const me = userOf(m.sender)
  const mine = reminders.get(me) || []

  if (sub === 'list' || sub === 'daftar') {
    if (!mine.length) return m.reply('Belum ada pengingat aktif.')
    return m.reply(
      ['*PENGINGAT AKTIF*', '', ...mine.map((r, i) => `${i + 1}. ${r.text}\n   ⏰ ${when(r.at)} WIB (${formatUptime((r.at - Date.now()) / 1000)} lagi)`)].join('\n')
    )
  }

  if (sub === 'del' || sub === 'hapus') {
    const n = parseInt((args || [])[1], 10)
    const item = mine[n - 1]
    if (!item) return m.reply(`Nomor tidak valid. Lihat daftar: ${usedPrefix}remind list`)
    clearTimeout(item.timer)
    mine.splice(n - 1, 1)
    return m.reply(`Pengingat #${n} dihapus.`)
  }

  const ms = parseDuration(sub)
  const text = (args || []).slice(1).join(' ').trim()
  if (!ms || !text) {
    return m.reply(`Contoh:\n${usedPrefix}remind 30m minum obat\n${usedPrefix}remind 2j rapat\n${usedPrefix}remind 1h30m masak nasi\n${usedPrefix}remind list\n\nSatuan: s (detik), m (menit), j/h (jam), d (hari).`)
  }
  if (ms > MAX_MS) return m.reply('Maksimal pengingat 30 hari.')
  if (mine.length >= MAX_PER_USER) return m.reply(`Maksimal ${MAX_PER_USER} pengingat aktif.`)

  const at = Date.now() + ms
  const item = { text, at, chat: m.chat, sender: m.sender, timer: null }
  item.timer = setTimeout(() => {
    const list = reminders.get(me) || []
    const i = list.indexOf(item)
    if (i >= 0) list.splice(i, 1)
    if (sockRef && sockRef.sendMessage) {
      sockRef.sendMessage(item.chat, { text: `⏰ *PENGINGAT*\n@${userOf(item.sender)} ${item.text}`, mentions: [item.sender] }).catch((e) => console.log('[REMIND]', e.message))
    }
  }, ms)
  mine.push(item)
  reminders.set(me, mine)
  m.reply(`✅ Oke, aku ingatkan pada ${when(at)} WIB (${formatUptime(ms / 1000)} lagi).\n_Pengingat ini hilang bila bot restart._`)
}
handler.help = ['remind <10m|2j|1d> <pesan> | list | del <no>', 'ingatkan <10m|2j|1d> <pesan> | list | del <no>', 'pengingat <10m|2j|1d> <pesan> | list | del <no>']
handler.tags = ['tools']
handler.command = /^(remind|ingatkan|pengingat|ing|pngn)$/i

module.exports = handler
