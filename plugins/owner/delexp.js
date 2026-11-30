// Diadaptasi dari ShiraoriBOT-V3 (MIT) plugins/delexp.js — Stage 5 Batch A, 2026-11-29.
// Perubahan: kontrak handler wabot-aq; helper Shiraori (../lib/resolveTarget,
// ../lib/jidUtils — tidak ada di target) di-inline; pencarian user memakai kunci
// JID target (cocokkan digit); user yang belum ada di database ditolak (sumber
// juga menolak); EXP tidak bisa minus (dipotong di 0).
// PERBAIKAN BUG SUMBER: jumlah diambil dari argumen angka yang BUKAN nomor target.
// Maksimal -999.999 sekali jalan. Owner-only.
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
  const targetNum = targetJid ? digitsOf(targetJid) : ''
  const amountArgs = list.filter(a => /^\d+$/.test(a) && a.replace(/[^0-9]/g, '') !== targetNum)
  const amount = parseInt(amountArgs[amountArgs.length - 1] || '', 10) || 0
  if (!targetJid) {
    return m.reply(
      `❌ Tag/reply/nomor siapa yang mau dikurangi EXP!\nContoh:\n` +
      `• *${usedPrefix}delexp @user 100*\n• *${usedPrefix}delexp 6281xxxx 100*\n` +
      `• reply pesan user lalu *${usedPrefix}delexp 100*`
    )
  }
  if (!amount || amount <= 0) return m.reply(`❌ Masukkan jumlah EXP yang valid!\nContoh: *${usedPrefix}delexp @user 100*`)
  if (amount > 999999) return m.reply('❌ Maksimal kurangi EXP 999.999 sekaligus!')
  const num = digitsOf(targetJid)
  const userKey = findUserKey(num)
  if (!userKey) return m.reply('❌ User tidak ditemukan di database!')
  const user = global.db.data.users[userKey]
  const expLama = user.exp || 0
  user.exp = Math.max(expLama - amount, 0)
  if (global.db.write) await global.db.write()
  const berkurang = expLama - user.exp
  const name = (conn.getName && conn.getName(targetJid)) || num
  m.reply(
    `✅ *Berhasil kurangi EXP!*\n\n👤 User  : ${name}\n` +
    `📉 EXP   : ${expLama.toLocaleString('id-ID')} -> ${user.exp.toLocaleString('id-ID')}\n` +
    `➖ Kurang: -${berkurang.toLocaleString('id-ID')} EXP${expLama < amount ? '\n⚠️ EXP tidak bisa minus, di-set ke 0' : ''}`
  )
}
handler.help = ['delexp [@user/reply/nomor] [jumlah]']
handler.tags = ['owner']
handler.command = /^delexp$/i
handler.rowner = true

module.exports = handler
