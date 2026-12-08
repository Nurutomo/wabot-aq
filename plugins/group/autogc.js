// Adaptasi dari xorizn-bot (ISC) — src/plugins/group/autogc.js + src/lib/groupguard.js — 2026-11-28.
// Perubahan: config groupguard (file JSON store 'groupguard') diganti
// penyimpanan di global.db.data.chats[m.chat].autogc
// ({ open, close, lastOpen, lastClose }); helper panel() diganti teks biasa.
// Penjadwalan: sumber memakai scheduler.js + setInterval 20 detik dari main
// framework-nya; target TIDAK punya scheduler plugin, jadi tick dijalankan
// lewat hook handler.all yang didukung target (handler.js memanggil
// plugin.all tiap pesan) — interval 60 detik yang malas (lazy) dan di-unref
// supaya tidak menahan proses, memakai socket terbaru yang terlihat.
// Batas eksekusi dipertahankan seperti sumber: jadwal dieksekusi bila sudah
// tiba dan belum lewat 15 menit (toleransi restart), sekali per hari.
// Buka/tutup memakai socket Baileys mentah (conn.sock).groupSettingUpdate
// karena LegacyClient target tidak menyediakan groupSettingChange.
// Catatan: interval baru mulai setelah pesan pertama masuk sesudah bot
// dimuat; jadwal tetap tersimpan di database dan jalan walau bot restart.
const rawSock = (conn) => (conn && conn.sock) || conn

const parseTime = (raw) => {
  const m = String(raw || '').match(/^(\d{1,2})[:.](\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2])
  return h <= 23 && mi <= 59 ? `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}` : null
}

function nowWib(now = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(now)
  const v = (t) => p.find((x) => x.type === t).value
  return { date: `${v('year')}-${v('month')}-${v('day')}`, hm: `${v('hour')}:${v('minute')}` }
}
const mins = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5))

function getAuto(chat) {
  if (!chat.autogc || typeof chat.autogc !== 'object') chat.autogc = { open: null, close: null, lastOpen: '', lastClose: '' }
  return chat.autogc
}

let sockRef = null
let timer = null

async function tick(now = new Date()) {
  const sock = sockRef
  if (!sock || typeof sock.groupSettingUpdate !== 'function') return
  const chats = (global.db && global.db.data && global.db.data.chats) || {}
  const { date, hm } = nowWib(now)
  for (const [gid, chat] of Object.entries(chats)) {
    if (!gid.endsWith('@g.us') || !chat || !chat.autogc) continue
    const g = getAuto(chat)
    if (!g.open && !g.close) continue
    for (const kind of ['close', 'open']) {
      const t = g[kind]
      const last = kind === 'close' ? 'lastClose' : 'lastOpen'
      if (!t || g[last] === date) continue
      const diff = mins(hm) - mins(t)
      if (diff < 0 || diff >= 15) continue
      g[last] = date // tandai dulu supaya tidak mengulang kalau gagal
      try {
        await sock.groupSettingUpdate(gid, kind === 'close' ? 'announcement' : 'not_announcement')
        const other = kind === 'close' ? g.open : g.close
        await sock.sendMessage(gid, {
          text:
            kind === 'close'
              ? `🔒 *GRUP DITUTUP OTOMATIS*\nJadwal tutup ${t} WIB. Hanya admin yang bisa mengirim pesan.${other ? `\nDibuka lagi pukul ${other} WIB.` : ''}`
              : `🔓 *GRUP DIBUKA OTOMATIS*\nJadwal buka ${t} WIB. Semua member bisa mengirim pesan.${other ? `\nDitutup lagi pukul ${other} WIB.` : ''}`,
        })
      } catch (err) {
        console.log(`[AUTOGC] gagal ${kind} ${gid}:`, err.message)
      }
    }
  }
}

let handler = async (m, { conn, args, usedPrefix }) => {
  const chat = global.db.data.chats[m.chat] || (global.db.data.chats[m.chat] = {})
  const a = getAuto(chat)
  const sub = (args[0] || 'status').toLowerCase()

  if (sub === 'off' || sub === 'hapus' || sub === 'reset') {
    chat.autogc = { open: null, close: null, lastOpen: '', lastClose: '' }
    return m.reply('Jadwal buka-tutup otomatis dihapus.')
  }

  if (['tutup', 'close', 'buka', 'open'].includes(sub)) {
    const set = {}
    for (let i = 0; i < args.length; i += 2) {
      const key = String(args[i]).toLowerCase()
      const kind = ['tutup', 'close'].includes(key) ? 'close' : ['buka', 'open'].includes(key) ? 'open' : null
      const t = parseTime(args[i + 1])
      if (!kind || !t) {
        throw `Format salah.\nContoh: ${usedPrefix}autogc tutup 22:00 buka 06:00\nAtau salah satu: ${usedPrefix}autogc tutup 22:00`
      }
      set[kind] = t
    }
    if (set.close) a.close = set.close
    if (set.open) a.open = set.open
    a.lastClose = ''
    a.lastOpen = ''
    let botAdmin = false
    try {
      const sock = rawSock(conn)
      const meta = await (sock.groupMetadata ? sock.groupMetadata(m.chat) : conn.groupMetadata(m.chat))
      const mine = [sock.user && sock.user.id, sock.user && sock.user.lid].filter(Boolean).map((x) => String(x).split('@')[0].split(':')[0])
      botAdmin = (meta.participants || []).some((p) => p.admin && mine.includes(String(p.jid || p.id || '').split('@')[0].split(':')[0]))
    } catch (e) {}
    return m.reply(`✅ Jadwal disimpan.\nTutup : ${a.close ? a.close + ' WIB' : '-'}\nBuka : ${a.open ? a.open + ' WIB' : '-'}${botAdmin ? '' : '\n⚠️ Jadikan bot admin supaya jadwal bisa berjalan.'}`)
  }

  return m.reply(
    '⏰ *JADWAL BUKA-TUTUP*\n\n' +
      `Tutup : ${a.close ? a.close + ' WIB' : '-'}\n` +
      `Buka : ${a.open ? a.open + ' WIB' : '-'}\n\n` +
      '📖 *PERINTAH*\n' +
      `${usedPrefix}autogc tutup 22:00 buka 06:00\n` +
      `${usedPrefix}autogc tutup 23:30  (hanya tutup)\n` +
      `${usedPrefix}autogc off  (hapus jadwal)\n\n` +
      '💡 Jam WIB. Bot harus admin. Jadwal tetap jalan walau bot restart.'
  )
}
handler.help = ['autogc tutup 22:00 buka 06:00', 'autogc off', 'jadwalgc', 'autoclose']
handler.tags = ['group']
handler.command = /^(autogc|jadwalgc|autoclose|ja|au)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true

// Hook yang didukung target (handler.js: plugin.all dipanggil tiap pesan).
// Hanya menyimpan socket terbaru dan memulai interval tick sekali.
handler.all = async function (m) {
  try {
    if (!m || !m.isGroup) return
    const sock = rawSock(this)
    if (sock) sockRef = sock
    const chats = (global.db && global.db.data && global.db.data.chats) || {}
    const chat = chats[m.chat]
    if (!chat || !chat.autogc || (!chat.autogc.open && !chat.autogc.close)) return
    if (!timer) {
      timer = setInterval(() => { tick().catch((e) => console.log('[AUTOGC]', e.message)) }, 60000)
      if (timer.unref) timer.unref()
    }
  } catch (e) {
    console.log('[AUTOGC] all:', e.message)
  }
}

module.exports = handler
