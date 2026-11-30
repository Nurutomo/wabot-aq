// Adaptasi Stage 8 Batch A dari HITOSHIMD-V4 plugins/economy/transfer.js (MIT) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// .kirimsaldo — transfer cash sederhana (tanpa menu/riwayat/top; itu di .kirim).
// Perubahan dari sumber:
// - require ../../library/ekonomi (store JSON terpisah library/database/
//   ekonomi.json) DIBUANG; logika transfer dialihkan ke lib/ekonomi.js target
//   yang memakai global.db.data.users (money yang sama dengan .tf/.transfer/
//   .kirim). TIDAK ada sistem transfer kedua.
// - Alias 'transfer' DIBUANG: sudah dipakai plugins/rpg/transfer.js.
//   Alias 'pay' DIBUANG: sudah dipakai plugins/xp/pay.js.
//   Dipasang hanya: kirimsaldo.
// - Reply sumber (helper Reply shorekeeper + daftar mention) diganti
//   conn.reply target dengan contextInfo mentionedJid.
// Lisensi sumber MIT; file ini mengikuti lisensi repo target (GPL-3.0).
'use strict'
const eko = require('../../lib/ekonomi')

let handler = async (m, { conn, args, usedPrefix }) => {
  let target = ''
  let amountArg = ''

  if (m.mentionedJid && m.mentionedJid[0]) {
    target = m.mentionedJid[0]
    amountArg = args[1]
  } else if (m.quoted && m.quoted.sender) {
    target = m.quoted.sender
    amountArg = args[0]
  } else if (args[0] && /^\+?[0-9]{6,15}$/.test(args[0].replace(/[^0-9+]/g, ''))) {
    target = args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net'
    amountArg = args[1]
  }

  if (!target) {
    return m.reply(
      `Format: ${usedPrefix}kirimsaldo <@tag/nomor> <jumlah>\n` +
      `Atau reply pesan orangnya lalu ketik: ${usedPrefix}kirimsaldo <jumlah>`
    )
  }

  const amount = parseInt(String(amountArg || '').replace(/[^0-9]/g, ''), 10)
  if (!amount || amount <= 0) {
    return m.reply(`Jumlah transfer tidak valid.\nContoh: ${usedPrefix}kirimsaldo @tag 50000`)
  }

  const targetClean = eko.cleanJid(target)
  const senderClean = eko.cleanJid(m.sender)
  if (targetClean === senderClean) {
    return m.reply('Gak bisa transfer ke diri sendiri 😅')
  }

  const result = eko.transfer(m.sender, target, amount)
  if (!result.success) {
    return m.reply(`\`⌜ ❌ Gagal ⌟\`\n> ◦ Info : *${result.message}*`)
  }

  const uFrom = eko.getUser(m.sender)
  return conn.reply(m.chat,
    `\`⌜ 💸 Transfer ⌟\`\n` +
    `> ◦ Status  : *Berhasil*\n` +
    `> ◦ Ke      : @${targetClean.split('@')[0]}\n` +
    `> ◦ Jumlah  : *Rp${eko.fmt(amount)}*\n` +
    `> ◦ Sisa    : *Rp${eko.fmt(uFrom.money)}*`,
    m, { contextInfo: { mentionedJid: [target] } }
  )
}

handler.command = /^kirimsaldo$|^ki$/i
handler.help = ['kirimsaldo <@tag> <jumlah>']
handler.tags = ['ekonomi']

module.exports = handler
