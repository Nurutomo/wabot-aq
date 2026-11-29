// Diadaptasi dari ShiraoriBOT-V3 (MIT) plugins/addexp.js — Stage 5 Batch A, 2026-11-29.
// Perubahan: kontrak handler wabot-aq; helper Shiraori (../lib/resolveTarget,
// ../lib/jidUtils — tidak ada di target) di-inline di bawah; pencarian user
// memakai kunci JID target (global.db.data.users keyed by JID, cocokkan digit);
// entri baru dibuat dengan kunci JID penuh (bukan angka polos seperti sumber).
// PERBAIKAN BUG SUMBER: jumlah diambil dari argumen angka yang BUKAN nomor target
// (sumber memakai args.find(/^\d+$/) sehingga `.addexp 6281xxx 100` bisa
// membaca 6281xxx sebagai jumlah). Maksimal +999.999 sekali jalan. Owner-only.
function digitsOf(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '')
}

function normalizeNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}

function resolveTarget(m, args) {
  if (m.isGroup) {
    if (m.mentionedJid && m.mentionedJid[0]) return m.mentionedJid[0]
    if (m.quoted) return m.quoted.sender
    const numArg = (args || []).find(a => /^\+?\d[\d\s-]{7,14}$/.test(a))
    if (numArg) return normalizeNum(numArg) + '@s.whatsapp.net'
    return null
  }
  const numArg = (args || []).find(a => /^\+?\d[\d\s-]{7,14}$/.test(a))
  if (numArg) return normalizeNum(numArg) + '@s.whatsapp.net'
  return m.sender
}

function findUserKey(num) {
  const users = global.db.data.users || {}
  for (const key of Object.keys(users)) {
    if (digitsOf(key) === num) return key
  }
  return null
}

let handler = async (m, { conn, text = '', args, usedPrefix }) => {
  const list = args && args.length ? args : text.trim().split(/\s+/).filter(Boolean)
  const targetJid = resolveTarget(m, list)
  // jumlah = argumen angka murni yang digitnya bukan nomor target
  const targetNum = targetJid ? digitsOf(targetJid) : ''
  const amountArgs = list.filter(a => /^\d+$/.test(a) && a.replace(/[^0-9]/g, '') !== targetNum)
  const amount = parseInt(amountArgs[amountArgs.length - 1] || '', 10) || 0
  if (!targetJid) {
    return m.reply(
      `❌ Tag/reply/nomor siapa yang mau ditambah EXP!\nContoh:\n` +
      `• *${usedPrefix}addexp @user 100*\n• *${usedPrefix}addexp 6281xxxx 100*\n` +
      `• reply pesan user lalu *${usedPrefix}addexp 100*`
    )
  }
  if (!amount || amount <= 0) return m.reply(`❌ Masukkan jumlah EXP yang valid!\nContoh: *${usedPrefix}addexp @user 100*`)
  if (amount > 999999) return m.reply('❌ Maksimal tambah EXP 999.999 sekaligus!')
  if (!global.db.data.users) global.db.data.users = {}
  const num = digitsOf(targetJid)
  let userKey = findUserKey(num)
  if (!userKey) {
    userKey = num + '@s.whatsapp.net'
    global.db.data.users[userKey] = { exp: 0, level: 0, money: 0, limit: 10, registered: false }
  }
  const user = global.db.data.users[userKey]
  const expLama = user.exp || 0
  user.exp = expLama + amount
  if (global.db.write) await global.db.write()
  const name = (conn.getName && conn.getName(targetJid)) || num
  m.reply(
    `✅ *Berhasil tambah EXP!*\n\n👤 User  : ${name}\n` +
    `📈 EXP   : ${expLama.toLocaleString('id-ID')} -> ${user.exp.toLocaleString('id-ID')}\n` +
    `➕ Tambah: +${amount.toLocaleString('id-ID')} EXP`
  )
}
handler.help = ['addexp [@user/reply/nomor] [jumlah]']
handler.tags = ['owner']
handler.command = /^addexp$/i
handler.rowner = true

module.exports = handler
