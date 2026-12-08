// [Stage 16 Batch B 2026-11-29] plugins/sticker/stickpack.js — Port xorizn-bot src/plugins/sticker/stickpack.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient): S.wrap xorizn -> fungsi handler target; db engine xorizn (raw/saveDatabase) -> global.db.data + global.db.write(); upload/send pack -> lib/sticker-pack.cjs (jszip terinstall Batch B); quoted.fakeObj -> quoted.message target; nama/publisher pack -> global.packname/author.
'use strict'

const rawSock = (conn) => (conn && conn.sock) || conn
async function react(conn, m, emoji) {
  try { await rawSock(conn).sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

const crypto = require('crypto')
const https = require('https')
const path = require('path')
const fs = require('fs')

function getStickerStore(sender) {
  const raw = global.db.data
  if (!raw.sticker) raw.sticker = {}
  if (!raw.sticker[sender]) raw.sticker[sender] = []

  for (const item of raw.sticker[sender]) {
    if (typeof item.buffer !== 'string') {
      item.buffer = Buffer.from(toBuffer(item.buffer)).toString('base64')
    }
  }

  return { pack: raw.sticker[sender] }
}

function saveStickerStore() {
  global.db.write().catch(() => {})
}

function toBuffer(value) {
  if (Buffer.isBuffer(value)) return value
  if (value && value.type === 'Buffer' && Array.isArray(value.data)) return Buffer.from(value.data)
  if (typeof value === 'string') return Buffer.from(value, 'base64')
  throw new Error('Format buffer tidak dikenali')
}

function sha256Of(stickerMessage) {
  return Buffer.from(stickerMessage.fileSha256).toString('hex')
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest()
}

function toB64Url(buffer) {
  return Buffer.from(buffer)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function isWebP(buffer) {
  return buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
}

function isAnimatedWebP(buffer) {
  if (!isWebP(buffer)) return false
  let offset = 12
  while (offset < buffer.length - 8) {
    const chunk = buffer.toString('ascii', offset, offset + 4)
    const size = buffer.readUInt32LE(offset + 4)
    if (chunk === 'VP8X' && (buffer[offset + 8] & 0x02)) return true
    if (chunk === 'ANIM' || chunk === 'ANMF') return true
    offset += 8 + size + (size % 2)
  }
  return false
}

function classifySticker(buffer, stickerMessage) {
  if (stickerMessage.isLottie) {
    return { ext: 'json', mimetype: 'application/json', isAnimated: true, isLottie: true }
  }
  return { ext: 'webp', mimetype: 'image/webp', isAnimated: isAnimatedWebP(buffer), isLottie: false }
}

const { sendCustomStickerPack } = require('../../lib/sticker-pack.cjs')

const handler = async (m, { conn, command }) => {
  const _ALIASMAP = { 'ddp': 'addpack', 'dlpc': 'delpack', 'addt': 'addtspk', 'delt': 'deltspk' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const { pack } = getStickerStore(m.sender)

  if (command === 'tspk' || command === 'pack') {
    if (!pack.length)
      return m.reply('Pack masih kosong, tambahkan dulu dengan .addtspk')
    return sendCustomStickerPack(rawSock(conn), m, pack, { name: global.packname || 'Sticker Pack', publisher: global.author || 'wabot-aq', description: 'WhatsApp bot using Baileys' })
  }

  const sticker = m.quoted?.message?.stickerMessage
  if (!m.quoted || !sticker)
    return m.reply('Reply sticker yang mau diproses.')

  const sha256Hex = sha256Of(sticker)

  if (command === 'addtspk' || command === 'addpack') {
    if (pack.some(v => v.sha256 === sha256Hex))
      return m.reply('Sticker sudah ada di pack.')

    const buffer = await m.quoted.download()
    if (!buffer) return m.reply('Gagal download sticker.')

    const type = classifySticker(buffer, sticker)
    pack.push({
      sha256: sha256Hex,
      buffer: Buffer.from(buffer).toString('base64'),
      ...type
    })

    saveStickerStore()

    const label = type.isLottie ? 'lottie' : type.isAnimated ? 'animated' : 'static'
    return m.reply(`Ditambahkan (${label}). Total ${pack.length} sticker di pack.`)
  }

  if (command === 'deltspk' || command === 'delpack') {
    const idx = pack.findIndex(v => v.sha256 === sha256Hex)
    if (idx === -1) return m.reply('Sticker tidak ditemukan di pack.')

    pack.splice(idx, 1)
    saveStickerStore()

    return m.reply(`Dihapus. Sisa ${pack.length} sticker di pack.`)
  }
}

handler.help = ['pack', 'addpack', 'delpack', 'tspk', 'addtspk', 'deltspk']
handler.tags = ['sticker']
handler.command = ['pack', 'addpack', 'delpack', 'tspk', 'addtspk', 'deltspk', 'ddp', 'dlpc', 'addt', 'delt']
handler.limit = true

module.exports = handler
