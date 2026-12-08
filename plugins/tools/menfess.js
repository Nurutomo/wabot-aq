// Menfess — pesan anonim + sistem balas (hanya DM).
// Diadaptasi Stage 8 Batch B (2026-11-29) dari ShiraoriBOT-V3 (MIT)
// plugins/menfess.js.
// Perbedaan dari sumber:
//   - Kontrak Shiraori (handler(m, {conn, text, usedPrefix, command})) sudah
//     dekat dengan wabot-aq; dipertahankan, ditambah `args` bila ada.
//   - lib/jidUtils sumber (jidToNum/numToJid/getDbUser, 563 baris, termasuk
//     logika @lid/lidMap + cache user) TIDAK di-port: menfess tidak memakai
//     getDbUser sama sekali, dan konversi nomor di sini cukup dengan
//     strip `@s.whatsapp.net` / tambah suffix — JID target sudah berupa
//     nomor@s.whatsapp.net. Sesi disimpan dengan kunci JID pengirim/target
//     (konvensi target: global.db.data keyed by JID), bukan nomor polos.
//   - Sesi tetap di global.db.data.menfessSessions (struktur sama: {from,
//     expiry}), TTL 24 jam, batas pesan 2–500 kata/karakter dipertahankan.
//   - Target bisa nomor (628xxx / 08xxx) atau @mention; kirim ke diri
//     sendiri ditolak; hanya DM (m.isGroup -> throw, pola target).
// Catatan penyalahgunaan: menfess anonim bisa dipakai untuk spam/pelecehan
// ke nomor acak. Batas 500 karakter + DM-only + sesi balas 24 jam
// dipertahankan dari sumber. Kuota harian per pengirim ditambahkan pada
// audit 2026-12-05 (lihat MENFESS_PER_HARI di bawah).
const SESSION_TTL = 24 * 60 * 60 * 1000 // 24 jam
// [Audit 2026-12-05] Batas harian per pengirim (A2): menfess anonim tanpa batas
// bisa dipakai spam/pelecehan ke nomor acak. Kuota disimpan di user DB
// (menfessHari + menfessCount), jadi bertahan setelah restart.
const MENFESS_PER_HARI = 5
const MENFESS_TZ_OFFSET = 7 * 3600 * 1000 // WIB

function ambilKuotaMenfess(sender) {
  try {
    const users = global.db && global.db.data && global.db.data.users
    if (!users) return true
    const u = users[sender] || (users[sender] = {})
    const hari = new Date(Date.now() + MENFESS_TZ_OFFSET).toISOString().slice(0, 10)
    if (u.menfessHari !== hari) { u.menfessHari = hari; u.menfessCount = 0 }
    if ((u.menfessCount || 0) >= MENFESS_PER_HARI) return false
    u.menfessCount = (u.menfessCount || 0) + 1
    return true
  } catch (e) {
    return true // jangan gagalkan fitur hanya karena DB tak siap
  }
}

const ROMANTIC_KEYS = ['sayang', 'cinta', 'suka', 'kangen', 'rindu', 'romantis', 'naksir', 'crush', 'gebetan', 'heart', 'hati', 'jatuh hati', 'perasaan', 'love', 'baper', 'soulmate']
const FUNNY_KEYS = ['wkwk', 'haha', 'lol', 'ngakak', 'lucu', 'jahil', 'iseng', 'gokil', 'kocak', 'absurd', 'cringe', 'santai', 'random']
const SAD_KEYS = ['sedih', 'nangis', 'susah', 'capek', 'lelah', 'down', 'galau', 'hancur', 'putus', 'kehilangan', 'ditinggal', 'pergi', 'hopeless', 'menyerah', 'berat']

function detectMood(pesan) {
  const lower = pesan.toLowerCase()
  if (ROMANTIC_KEYS.some(k => lower.includes(k))) return 'romantic'
  if (FUNNY_KEYS.some(k => lower.includes(k))) return 'funny'
  if (SAD_KEYS.some(k => lower.includes(k))) return 'sad'
  return 'default'
}

function getFooter(mood) {
  const footers = {
    romantic: ['✨ pengirim menyembunyikan identitasnya', '🌷 pengirim menyembunyikan identitasnya', '🫶 pengirim menyembunyikan identitasnya'],
    funny: ['😼 pengirim menyembunyikan identitasnya', '✨ pengirim menyembunyikan identitasnya', '🫶 pengirim menyembunyikan identitasnya'],
    sad: ['🫂 pengirim menyembunyikan identitasnya', '✨ pengirim menyembunyikan identitasnya', '🌷 pengirim menyembunyikan identitasnya'],
    default: ['✨ pengirim menyembunyikan identitasnya', '🫶 pengirim menyembunyikan identitasnya', '🌷 pengirim menyembunyikan identitasnya']
  }
  const arr = footers[mood] || footers.default
  return arr[Math.floor(Math.random() * arr.length)]
}

function formatMenfess(targetNum, pesan, mood, usedPrefix) {
  const footer = getFooter(mood)
  return (
`╭──〔 💌 MENFESS 〕──╮\n\nto: @${targetNum}\n\n${pesan}\n\n╰────────────────╯\n${footer}\n\n💬 _Balas dengan: ${usedPrefix}menfess balas <pesan>_\n⏳ _Sesi balas berlaku 24 jam_`
  )
}

function formatBalasan(pesan, mood) {
  const footer = getFooter(mood)
  return (
`╭──〔 💌 BALASAN MENFESS 〕──╮\n\n${pesan}\n\n╰────────────────╯\n${footer}\n\n💬 _Balas lagi dengan: .menfess balas <pesan>_`
  )
}

function numToJid(num) {
  if (!num) return num
  if (num.includes('@')) return num
  return num + '@s.whatsapp.net'
}

function parseTarget(raw, mentionedJid = []) {
  if (mentionedJid && mentionedJid.length > 0) return mentionedJid[0]
  let num = String(raw || '').replace(/[^0-9]/g, '')
  if (num.startsWith('0')) num = '62' + num.slice(1)
  if (/^62\d{8,15}$/.test(num)) return numToJid(num)
  return null
}

function getSessionDB() {
  if (!global.db?.data) return {}
  if (!global.db.data.menfessSessions) global.db.data.menfessSessions = {}
  return global.db.data.menfessSessions
}

function setSession(targetJid, senderJid) {
  const db = getSessionDB()
  db[targetJid] = { from: senderJid, expiry: Date.now() + SESSION_TTL }
}

function getSession(jid) {
  const db = getSessionDB()
  const sess = db[jid]
  if (!sess) return null
  if (Date.now() > sess.expiry) {
    delete db[jid]
    return null
  }
  return sess
}

let handler = async function (m, { conn, text, usedPrefix, command }) {
  // Harus DM
  if (m.isGroup) throw `❌ Fitur ini cuma bisa dipakai lewat *DM* ke bot ya~`

  if (!text || !text.trim()) {
    throw (
      `💌 *Cara pakai menfess:*\n\n` +
      `*Kirim menfess:*\n` +
      `  ${usedPrefix + command} <nomor/mention> <pesan>\n\n` +
      `*Balas menfess:*\n` +
      `  ${usedPrefix + command} balas <pesan>\n\n` +
      `Contoh:\n` +
      `• _${usedPrefix + command} 628xxxx haii, semangat ya! 🌷_\n` +
      `• _${usedPrefix + command} balas makasih kamu juga ya! 😊_\n\n` +
      `_Identitasmu 100% aman, gak ada yang tau siapa kamu_ ✨`
    )
  }

  const parts = text.trim().split(/\s+/)

  if (!ambilKuotaMenfess(m.sender)) {
    throw (
      `⏳ *Kuota menfess harian habis* (${MENFESS_PER_HARI}/hari)\n\n` +
      `Coba lagi besok ya. Batas ini mencegah menfess dipakai untuk spam ke nomor acak.`
    )
  }

  // ── MODE BALAS ──
  if (parts[0].toLowerCase() === 'balas') {
    const pesanBalas = parts.slice(1).join(' ').trim()
    if (!pesanBalas || pesanBalas.split(/\s+/).length < 2) {
      throw `❌ Pesannya terlalu pendek dong~ minimal 2 kata ya 😅`
    }
    if (pesanBalas.length > 500) {
      throw `❌ Pesannya kepanjangan! Maksimal 500 karakter aja~`
    }
    const sess = getSession(m.sender)
    if (!sess) {
      throw (
        `❌ *Tidak ada menfess yang bisa dibalas*\n\n` +
        `Kamu belum menerima menfess, atau waktu balasnya sudah habis _(24 jam)_ 😢`
      )
    }
    const mood = detectMood(pesanBalas)
    const balasan = formatBalasan(pesanBalas, mood)
    try {
      await conn.sendMessage(sess.from, { text: balasan })
    } catch (e) {
      console.error('[MENFESS] Gagal kirim balasan:', e.message)
      throw `❌ Gagal kirim balasan. Mungkin pengirim sudah gak aktif?`
    }
    return m.reply(
      `✅ *Balasan menfess terkirim!*\n\n` +
      `_Identitasmu tetap aman, tenang aja_ 🤫✨`
    )
  }

  // ── MODE KIRIM MENFESS ──
  if (parts.length < 2) {
    throw (
      `💌 *Cara kirim menfess:*\n\n` +
      `*${usedPrefix + command} <nomor/mention> <pesan>*\n\n` +
      `Contoh:\n` +
      `• _${usedPrefix + command} 628xxxx haii, semangat ya! 🌷_\n` +
      `• _${usedPrefix + command} @628xxxx kangen banget nih 😭_\n\n` +
      `_Identitasmu 100% aman, gak ada yang tau siapa kamu_ ✨`
    )
  }

  const rawTarget = parts[0]
  const pesan = parts.slice(1).join(' ').trim()
  if (pesan.split(/\s+/).length < 2) {
    throw `❌ Pesannya terlalu pendek dong~ minimal 2 kata ya 😅`
  }
  if (pesan.length > 500) {
    throw `❌ Pesannya kepanjangan! Maksimal 500 karakter aja~`
  }

  const targetJid = parseTarget(rawTarget, m.mentionedJid || [])
  if (!targetJid) {
    throw (
      `❌ Nomor target gak valid nih!\n\n` +
      `Gunakan format:\n` +
      `• *628xxxxxxxxxx* (nomor lengkap)\n` +
      `• *08xxxxxxxxxx* (format lokal)\n` +
      `• *@mention* (tag langsung di pesan)`
    )
  }
  if (targetJid === m.sender) {
    throw `😅 Menfess ke diri sendiri? Kayaknya kamu butuh ngobrol sama orang lain deh~`
  }

  const targetNum = targetJid.split('@')[0]
  const mood = detectMood(pesan)
  const menfess = formatMenfess(targetNum, pesan, mood, usedPrefix)

  try {
    await conn.sendMessage(targetJid, { text: menfess, mentions: [targetJid] })
  } catch (e) {
    console.error('[MENFESS] Gagal kirim ke target:', e.message)
    throw `❌ Gagal kirim menfess. Mungkin nomor gak aktif atau blokir bot?`
  }

  setSession(targetJid, m.sender)

  m.reply(
    `✅ *Menfess berhasil terkirim!*\n\n` +
    `_Target bisa membalas menfessmu selama 24 jam_ ⏳\n` +
    `_Identitasmu tetap aman, tenang aja_ 🤫✨`
  )
}

handler.help = ['menfess <nomor/mention> <pesan>', 'menfess balas <pesan>']
handler.tags = ['tools', 'fun']
handler.command = /^menfess$|^menf$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = true
handler.admin = false
handler.botAdmin = false
handler.register = false
handler.limit = true

module.exports = handler
