// Migrated from plugins-foreign/rara-rewrite/rara-otherA-tgid.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-tgid.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-tgid.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/telegram/tgid.js): baca ID Telegram/Discord dari JID
// bridge (tg_<id>, tg_g<id>@g.us, tg_c<id>@newsletter, dc_...). Bot ini tidak punya
// bridge Telegram/Discord, jadi dari WhatsApp perintah ini menampilkan panduan +
// ID WA sendiri; bila suatu hari pesan datang lewat JID bridge, parser yang sama
// menampilkan ID platformnya. Format JID bridge adalah fakta protokol, parser
// ditulis dari nol.
const COMMANDS = ['tgid', 'idtelegram', 'idtele', 'teleid']

const config = {
  name: 'tgid',
  alias: ['idtelegram', 'idtele', 'teleid', 'idt'],
  category: 'telegram',
  description: 'Cek ID Telegram/Discord (via bridge) — dari WA tampilkan panduan',
  usage: 'tgid'
}

function parseBridgeJid(sender, chat) {
  const s = String(sender || '')
  const c = String(chat || '')
  const platform = s.startsWith('dc_') ? 'discord' : 'telegram'
  const userId = s.replace(/^(tg|dc)_/, '')
  let chatKind = 'dm'
  let chatId = ''
  let m
  if ((m = c.match(/^tg_g(\d+)@g\.us$/))) { chatKind = 'group'; chatId = '-' + m[1] }
  else if ((m = c.match(/^dc_g(\d+)@g\.us$/))) { chatKind = 'group'; chatId = m[1]; }
  else if ((m = c.match(/^tg_c(\d+)@newsletter$/))) { chatKind = 'channel'; chatId = '-' + m[1] }
  else if ((m = c.match(/^dc_c(\d+)@newsletter$/))) { chatKind = 'channel'; chatId = m[1] }
  return { platform, senderRaw: s, chatRaw: c, userId, chatKind, chatId }
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const info = parseBridgeJid(m.sender, m.chat)
  const isBridge = info.senderRaw.startsWith('tg_') || info.senderRaw.startsWith('dc_')
  if (!isBridge) {
    const waId = String(m.sender || '').split('@')[0]
    await m.reply(
      `🆔 *CEK ID TELEGRAM / DISCORD*\n\n` +
      `Perintah ini membaca ID akun/grup/channel dari chat platformnya langsung (lewat bridge).\n\n` +
      `• ID akun kamu → jalankan ${p}tgid di DM bot Telegram\n` +
      `• ID grup → jalankan ${p}tgid di grup Telegram (bot harus ada di grup)\n` +
      `• ID channel → jalankan ${p}tgid di channel Telegram (bot admin channel)\n\n` +
      `Alternatif manual: chat @userinfobot (ID akun) atau @RawDataBot (ID grup/channel).\n\n` +
      `ℹ️ Bot ini belum punya bridge Telegram/Discord, jadi dari WhatsApp hanya panduan ini yang bisa ditampilkan.\n` +
      `WhatsApp kamu: ${waId}`
    )
    return
  }
  const label = { dm: '💬 Chat Pribadi', group: '👥 Grup', channel: '📢 Channel' }[info.chatKind]
  const lines = []
  if (info.platform === 'telegram') {
    lines.push(`🧑 ID Akun Kamu: *${info.userId}*`)
    lines.push(`${label}: *${info.chatId || info.userId}*`, '', 'Siap pakai buat setup bridge:')
    lines.push(`• Daftar owner: .bridge ownerid add telegram ${info.userId}`)
    if (info.chatKind === 'group') lines.push(`• Notif grup: .bridge notif group ${info.chatId}`)
    if (info.chatKind === 'channel') lines.push(`• Notif channel: .bridge notif channel ${info.chatId}`)
  } else {
    lines.push(`🧑 ID Kamu: *${info.userId}*`)
    if (info.chatId) lines.push(`💬 ID Chat: *${info.chatId}*`)
    lines.push('', `Daftar owner: .bridge ownerid add discord ${info.userId}`)
  }
  await m.reply(`🆔 *ID ${info.platform === 'telegram' ? 'TELEGRAM' : 'DISCORD'}*\n\n${lines.join('\n')}`)
}

handler.command = [...COMMANDS, "idt"]
handler.help = ['tgid']
handler.tags = ['telegram']

module.exports = handler