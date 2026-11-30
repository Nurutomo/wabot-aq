// Migrated from plugins-foreign/rara-rewrite/rara-otherB-alarm.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-alarm.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-alarm.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/utility/alarm.js): Alarm pengingat pribadi: <HH:MM> <pesan> (WIB, tiap hari), list, del <nomor>; alarm disimpan dan dibunyikan oleh timer proses.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Referensi memakai live-ticker edit pesan; rewrite ini mengirim pengingat lewat timer in-process (tetap jalan selama bot hidup; timer dipersenjatai ulang tiap perintah alarm).

// Penyimpanan di global.db bot (lowdb, ditulis berkala oleh main.js); bila
// tidak ada (mis. smoke test), jatuh ke memori proses.
const MEM = (globalThis.__raraOtherB || (globalThis.__raraOtherB = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherB || typeof d.raraOtherB !== 'object') d.raraOtherB = {}
      return d.raraOtherB
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const config = {
  name: 'alarm',
  alias: ['alarm'],
  category: 'utility',
  description: 'Alarm pengingat pribadi (WIB)',
  usage: '.alarm <HH:MM> <pesan>'
}

let lastSock = null
let timerOn = false
function alarms() {
  const s = store()
  if (!s.alarms) s.alarms = {}
  return s.alarms
}
function armTimer() {
  if (timerOn) return
  timerOn = true
  setInterval(async () => {
    try {
      if (!lastSock) return
      const now = new Date(Date.now() + 7 * 3600 * 1000)
      const hhmm = String(now.getUTCHours()).padStart(2, '0') + ':' + String(now.getUTCMinutes()).padStart(2, '0')
      const today = now.toISOString().slice(0, 10)
      const all = alarms()
      let changed = false
      for (const [jid, list] of Object.entries(all)) {
        for (const a of list) {
          if (a.active && a.time === hhmm && a.lastFired !== today) {
            a.lastFired = today
            changed = true
            try { await lastSock.sendMessage(a.chat, { text: '⏰ *ALARM ' + a.time + ' WIB*\n\n' + a.message }, { quoted: null }) } catch {}
          }
        }
      }
      if (changed) saveDb()
    } catch {}
  }, 30000).unref?.()
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  lastSock = sock
  try { armTimer() } catch {}
  const p = ctx.usedPrefix || '.'
  const input = esc(ctx.text ?? '')
  const args = input.split(/\s+/).filter(Boolean)
  const all = alarms()
  if (!all[m.sender]) all[m.sender] = []
  const mine = all[m.sender]
  if (!input) {
    return m.reply('⏰ *Alarm*\n\nCara pakai: ' + p + 'alarm <HH:MM> <pesan>\nContoh: ' + p + 'alarm 07:30 bangun sekolah\n\nLihat: ' + p + 'alarm list\nHapus: ' + p + 'alarm del <nomor>\n\nAlarm bunyi tiap hari di jam WIB.')
  }
  if (args[0] === 'list') {
    if (!mine.length) return m.reply('⏰ Tidak ada alarm aktif.')
    let text = '⏰ *Alarm Aktif*\n\n'
    mine.forEach((a, i) => { text += (i + 1) + '. *' + a.time + '* — ' + a.message + '\n' })
    return m.reply(text)
  }
  if (args[0] === 'del') {
    const idx = (parseInt(args[1] || '0', 10) || 0) - 1
    if (!mine[idx]) return m.reply('❌ Alarm nomor itu tidak ada.')
    const gone = mine.splice(idx, 1)[0]
    saveDb()
    return m.reply('🗑️ Alarm ' + gone.time + ' dihapus.')
  }
  const time = args[0]
  const message = args.slice(1).join(' ') || 'Alarm!'
  if (!/^\d{1,2}:\d{2}$/.test(time)) return m.reply('❌ Format waktu: HH:MM\nContoh: ' + p + 'alarm 07:30 bangun sekolah')
  const [h, min] = time.split(':').map(Number)
  if (h > 23 || min > 59) return m.reply('❌ Jam tidak valid (00:00-23:59).')
  const norm = String(h).padStart(2, '0') + ':' + String(min).padStart(2, '0')
  mine.push({ time: norm, message, active: true, chat: m.chat, lastFired: '' })
  saveDb()
  const now = new Date(Date.now() + 7 * 3600 * 1000)
  let diffMin = (h * 60 + min) - (now.getUTCHours() * 60 + now.getUTCMinutes())
  if (diffMin <= 0) diffMin += 1440
  const hh = Math.floor(diffMin / 60); const mm = diffMin % 60
  return m.reply('⏰ *Alarm disetel*\n\nWaktu: *' + norm + '* WIB\nPesan: ' + message + '\nBunyi dalam: ' + (hh ? hh + ' jam ' : '') + mm + ' menit\nTotal alarm kamu: ' + mine.length)
}

handler.command = ['alarm']
handler.help = ['.alarm <HH:MM> <pesan>']
handler.tags = ['utility']
module.exports = handler