'use strict'
/**
 * lib/audit-log.js — Audit log lokal perintah owner (Fitur C4).
 *
 * Pola sama seperti lib/error-log.js: satu baris JSON per kejadian di
 * logs/audit.jsonl, rotasi di 5 MB, TIDAK PERNAH throw. Log tersimpan
 * lokal di VPS, tidak dikirim ke mana pun.
 *
 * Yang dicatat HANYA: waktu, NAMA perintah, hasil (ok/gagal/diblokir +
 * alasan singkat). TIDAK PERNAH: isi pesan, teks perintah lengkap,
 * argumen, atau nomor utuh. JID disamarkan jadi 4 digit pertama + '…xxxx'
 * (mis. 6281234567890@s.whatsapp.net -> 6281…xxxx@s.whatsapp.net).
 */

const fs = require('fs')
const path = require('path')

const DIR = path.join(__dirname, '..', 'logs')
const FILE = path.join(DIR, 'audit.jsonl')
const BACKUP = path.join(DIR, 'audit.1.jsonl')
const MAX_BYTES = 5 * 1024 * 1024 // rotasi di 5 MB

function rotateIfNeeded(fsMod, file, backup) {
  try {
    if (!fsMod.existsSync(file)) return
    if (fsMod.statSync(file).size < MAX_BYTES) return
    try { fsMod.renameSync(file, backup) } catch {}
  } catch {}
}

/**
 * Samarkan JID/nomor: ambil digit, tampilkan 4 digit pertama + '…xxxx',
 * pertahankan akhiran @s.whatsapp.net / @g.us bila ada.
 * @param {*} value JID, nomor, atau ID chat.
 * @returns {String} bentuk tersamar, atau '' bila tidak ada digit.
 */
function maskJid(value) {
  const s = String(value == null ? '' : value)
  const suffixMatch = s.match(/@([a-z.]+)$/i)
  const suffix = suffixMatch ? '@' + suffixMatch[1].toLowerCase() : ''
  const digits = s.replace(/[^0-9]/g, '')
  if (!digits) return ''
  if (digits.length <= 4) return '…xxxx' + suffix
  return digits.slice(0, 4) + '…xxxx' + suffix
}

/**
 * Catat satu perintah owner. Mengembalikan id entri (atau null bila gagal).
 * @param {Object} opts
 * @param {Number} [opts.time] epoch ms (default Date.now; disuntik untuk tes).
 * @param {String} opts.command NAMA perintah saja (mis. 'restart') — BUKAN isi pesan.
 * @param {String} [opts.senderJid] JID pengirim (disamarkan sebelum ditulis).
 * @param {String} [opts.chatId] ID chat (disamarkan sebelum ditulis).
 * @param {String} [opts.result] 'ok' | 'gagal' | 'diblokir' (+ alasan singkat).
 * @param {String} [opts.reason] alasan singkat hasil (tanpa isi pesan).
 * @param {String} [opts.dir] folder log (untuk tes; default logs/).
 * @param {Object} [opts.fs] modul fs (untuk tes).
 */
function logOwnerCommand({ time, command, senderJid, chatId, result, reason, dir, fs: fsMod = fs } = {}) {
  try {
    const logDir = dir || DIR
    const file = path.join(logDir, 'audit.jsonl')
    const backup = path.join(logDir, 'audit.1.jsonl')
    fsMod.mkdirSync(logDir, { recursive: true })
    rotateIfNeeded(fsMod, file, backup)
    const now = typeof time === 'number' ? time : Date.now()
    const rec = {
      id: now.toString(36) + '-' + Math.random().toString(36).slice(2, 8),
      ts: new Date(now).toISOString(),
      wib: new Date(now + 7 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19),
      command: String(command || ''),
      sender: maskJid(senderJid),
      chat: maskJid(chatId),
      result: String(result || 'ok'),
      reason: String(reason || '').slice(0, 200),
    }
    fsMod.appendFileSync(file, JSON.stringify(rec) + '\n')
    return rec.id
  } catch {
    return null
  }
}

module.exports = { logOwnerCommand, maskJid, FILE, MAX_BYTES }
