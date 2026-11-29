// Diadaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/setkoin.js — Stage 5 Batch A, 2026-11-29.
// Set/reset koin & EXP user langsung: .setkoin/.setcoin, .setexp/.setxp,
// .resetkoin, .resetexp. Perubahan: kontrak xorizn ({config, handler}, db
// getDatabase()/getUser/setUser) diganti kontrak handler wabot-aq +
// global.db.data.users target.
// PEMETAAN FIELD (penting): sumber memakai field `koin`; target TIDAK punya
// field koin — uang target adalah `money`. Jadi setkoin/setcoin/resetkoin
// membaca-menulis `money`. EXP tetap `exp`. Batas: koin/money maks 9T, EXP maks 9B.
// Target dari reply / @mention / nomor / kosong = diri sendiri. Owner-only.
function digitsOf(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '')
}

function normalizeNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}

function extractTarget(m, args) {
  if (m.quoted) return m.quoted.sender
  if (m.mentionedJid && m.mentionedJid.length) return m.mentionedJid[0]
  const numArg = (args || []).find(a => /^\d{8,15}$/.test(a.replace(/[^0-9]/g, '')))
  if (numArg) return normalizeNum(numArg) + '@s.whatsapp.net'
  return null
}

const MAX_KOIN = 9000000000000 // 9T
const MAX_EXP = 9000000000 // 9B

function formatKoin(num) {
  if (num >= 1000000000000) return (num / 1000000000000).toFixed(2) + 'T'
  if (num >= 1000000000) return (num / 1000000000).toFixed(2) + 'B'
  if (num >= 1000000) return (num / 1000000).toFixed(2) + 'M'
  if (num >= 1000) return (num / 1000).toFixed(2) + 'K'
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function formatExp(num) {
  if (num >= 1000000000) return (num / 1000000000).toFixed(2) + 'B'
  if (num >= 1000000) return (num / 1000000).toFixed(2) + 'M'
  if (num >= 1000) return (num / 1000).toFixed(2) + 'K'
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const _ALIASMAP = { 'setk': 'setkoin', 'setc': 'setcoin', 'rstk': 'resetkoin', 'rstx': 'resetexp' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const cmd = (command || '').toLowerCase()
  const isKoin = ['setkoin', 'setcoin'].includes(cmd)
  const isExp = ['setexp', 'setxp'].includes(cmd)
  const isResetK = cmd === 'resetkoin'
  const isResetE = cmd === 'resetexp'
  const targetJid = extractTarget(m, args) || m.sender
  const num = digitsOf(targetJid)
  if (!global.db.data.users) global.db.data.users = {}
  let userKey = null
  for (const key of Object.keys(global.db.data.users)) {
    if (digitsOf(key) === num) { userKey = key; break }
  }
  if (!userKey) {
    userKey = num + '@s.whatsapp.net'
    global.db.data.users[userKey] = { exp: 0, level: 0, money: 0, limit: 10, registered: false }
  }
  const user = global.db.data.users[userKey]
  const mention = (txt) => m.reply(txt, m.chat, { contextInfo: { mentionedJid: [targetJid] } })

  if (isResetK) {
    const old = user.money || 0
    user.money = 0
    if (global.db.write) await global.db.write()
    return mention(`✅ *KOOIN DI-RESET (money → 0)*\n\n👤 User: @${num}\n💰 Sebelum: *${formatKoin(old)}*\n💰 Sekarang: *0*`)
  }
  if (isResetE) {
    const old = user.exp || 0
    user.exp = 0
    if (global.db.write) await global.db.write()
    return mention(`✅ *EXP DI-RESET*\n\n👤 User: @${num}\n🆙 Sebelum: *${formatExp(old)}*\n🆙 Sekarang: *0*`)
  }
  const numArg = (args || []).find(a => /^\d+$/.test(a))
  const amount = parseInt(numArg, 10) || 0
  if (amount <= 0) {
    return m.reply(
      `${isKoin ? '💰' : '🆙'} *SET ${isKoin ? 'KOIN (money)' : 'EXP'}*\n\n` +
      `• \`${usedPrefix}setkoin <jml> @user\` — Set koin (money)\n` +
      `• \`${usedPrefix}setexp <jml> @user\` — Set exp\n` +
      `• \`${usedPrefix}resetkoin @user\` — Reset koin ke 0\n` +
      `• \`${usedPrefix}resetexp @user\` — Reset exp ke 0\n\n` +
      `> Target: reply / @mention / nomor / kosong = diri sendiri`
    )
  }
  if (isKoin) {
    const finalAmount = Math.min(amount, MAX_KOIN)
    const old = user.money || 0
    user.money = finalAmount
    if (global.db.write) await global.db.write()
    return mention(
      `✅ *KOIN DI-SET (money)*\n\n👤 User: @${num}\n💰 Sebelum: *${formatKoin(old)}*\n💰 Sekarang: *${formatKoin(finalAmount)}*` +
      (finalAmount < amount ? '\n⚠️ Dicap: *9T (max)*' : '')
    )
  }
  if (isExp) {
    const finalAmount = Math.min(amount, MAX_EXP)
    const old = user.exp || 0
    user.exp = finalAmount
    if (global.db.write) await global.db.write()
    return mention(
      `✅ *EXP DI-SET*\n\n👤 User: @${num}\n🆙 Sebelum: *${formatExp(old)}*\n🆙 Sekarang: *${formatExp(finalAmount)}*` +
      (finalAmount < amount ? '\n⚠️ Dicap: *9B (max)*' : '')
    )
  }
}
handler.help = ['setkoin <jml> [@user]', 'setexp <jml> [@user]', 'resetkoin [@user]', 'resetexp [@user]']
handler.tags = ['owner']
handler.command = /^(setkoin|setcoin|setexp|setxp|resetkoin|resetexp|setk|setc|rstk|rstx)$/i
handler.rowner = true

module.exports = handler
