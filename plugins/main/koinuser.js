// Migrated from plugins-foreign/rara-rewrite/rara-otherA-koinuser.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-koinuser.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-koinuser.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/user/koin.js): tampilkan koin user (target: diri
// sendiri, quoted, atau mention). Bot ini memakai ekonomi sendiri
// (global.db.data.users[jid].money/bank) — perintah ini membaca saldo itu.
// Alias "koin" DITRIM: sudah dipakai plugin lokal .koin (lempar koin Kepala/Ekor).
const COMMANDS = ['koinuser']

const config = {
  name: 'koinuser',
  alias: ['koi'],
  category: 'user',
  description: 'Cek saldo koin/uang user (ekonomi bot)',
  usage: 'koinuser [@user / reply]'
}

function fmtKoin(num) {
  const n = Number(num) || 0
  if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'K'
  return n.toLocaleString('id-ID')
}

function readUser(jid) {
  try {
    const users = global.db?.data?.users || {}
    return users[jid] || null
  } catch { return null }
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let targetJid = m.sender
  let targetName = m.pushName || 'Kamu'
  try {
    if (m.quoted?.sender) {
      targetJid = m.quoted.sender
      targetName = m.quoted.pushName || String(targetJid).split('@')[0]
    } else if (Array.isArray(m.mentionedJid) && m.mentionedJid.length) {
      targetJid = m.mentionedJid[0]
      targetName = String(targetJid).split('@')[0]
    }
  } catch {}
  const user = readUser(targetJid) || {}
  const isSelf = targetJid === m.sender
  const money = Number(user.money) || 0
  const bank = Number(user.bank) || 0
  const level = Number(user.level) || 0
  const exp = Number(user.exp) || 0
  const premium = !!user.premium
  let txt = `👤 User: *${targetName}*\n`
  txt += `💰 Koin (dompet): *${fmtKoin(money)}*\n`
  txt += `🏦 Bank: *${fmtKoin(bank)}*\n`
  txt += `⭐ Level: *${level}* (exp ${fmtKoin(exp)})\n`
  txt += `💎 Status: *${premium ? 'Premium' : 'Free'}*`
  if (isSelf) {
    txt += `\n\n「 Shop 」\n\`.buyenergi <jml>\` (1 = 100 koin)\n\`.buyfitur\` (1 = 3000 koin)\n\nMau tambah koin? Main game aja!`
  }
  await m.reply(txt, { mentions: [targetJid] }).catch(() => m.reply(txt))
}

handler.command = [...COMMANDS, "koi"]
handler.help = ['koinuser [@user]']
handler.tags = ['user']

module.exports = handler