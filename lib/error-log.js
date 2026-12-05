// lib/error-log.js — pencatat error aksi user (JSONL) untuk diperbaiki AI.
//
// Dipanggil dispatcher (handler.js) saat plugin yang dijalankan user
// melempar error. Tiap kejadian jadi satu baris JSON di
// logs/user-errors.jsonl (di root bot), lengkap dgn command, teks,
// pengirim, chat, file plugin, pesan error + stack — cukup bagi AI
// untuk menemukan file penyebabnya tanpa harus mengulang error di chat.
//
// Aturan: fungsi ini TIDAK PERNAH throw (dibungkus try/catch penuh),
// API key yang dikenal disamarkan, dan file dirotasi di 5 MB supaya
// tidak tumbuh tanpa batas. Log tersimpan lokal di VPS, tidak dikirim
// ke mana pun.
let fs = require('fs')
let path = require('path')
const { scanForHoneytoken } = require('./honeytoken')
// [Audit 2026-12-05] Nomor pengirim/chat dan nomor di dalam teks disamarkan,
// supaya log lokal ini tidak menyimpan JID/nomor utuh (klaim privasi README).
const { maskJid } = require('./audit-log')
const NOMOR_POLA = /(?:\b62|\b0)8[0-9]{7,12}/g
function samarkanTeks(v) {
  return String(v == null ? '' : v).replace(NOMOR_POLA, (n) => n.slice(0, 4) + '…xxxx')
}

const DIR = path.join(__dirname, '..', 'logs')
const FILE = path.join(DIR, 'user-errors.jsonl')
const BACKUP = path.join(DIR, 'user-errors.1.jsonl')
const HONEYTOKEN_ALERT = path.join(DIR, 'honeytoken-alert.jsonl')
const HONEYTOKEN_ALERT_BACKUP = path.join(DIR, 'honeytoken-alert.1.jsonl')
const MAX_BYTES = 5 * 1024 * 1024 // rotasi di 5 MB
const MAX_TEXT = 500
const MAX_ERROR = 1000
const MAX_STACK = 4000

function cut(v, n) {
  const s = String(v ?? '')
  return s.length > n ? s.slice(0, n) + '…' : s
}

function rotateIfNeeded() {
  try {
    if (!fs.existsSync(FILE)) return
    if (fs.statSync(FILE).size < MAX_BYTES) return
    try { fs.renameSync(FILE, BACKUP) } catch {}
  } catch {}
}

// Hook honeytoken (Fitur C6): sebelum menulis log, pindai teks/error/stack.
// Kalau kunci PALSU 'HONEYTOKEN-...' muncul, berarti ada jalur yang
// membocorkan isi config — tulis peringatan ke logs/honeytoken-alert.jsonl
// (tanpa isi pesan, hanya token palsu + command + plugin) dan set flag
// global.__honeytokenLeaked. Tidak mengubah perilaku log lainnya.
function checkHoneytoken(rec) {
  try {
    const haystack = [rec.text, rec.error, rec.stack].filter(Boolean).join('\n')
    const { found, matches } = scanForHoneytoken(haystack)
    if (!found) return
    try {
      if (fs.existsSync(HONEYTOKEN_ALERT) && fs.statSync(HONEYTOKEN_ALERT).size >= MAX_BYTES) {
        try { fs.renameSync(HONEYTOKEN_ALERT, HONEYTOKEN_ALERT_BACKUP) } catch {}
      }
      const alert = { ts: rec.ts, wib: rec.wib, matches, command: rec.command, plugin: rec.plugin }
      fs.appendFileSync(HONEYTOKEN_ALERT, JSON.stringify(alert) + '\n')
    } catch {}
    try { global.__honeytokenLeaked = true } catch {}
  } catch {}
}

function hideKeys(line) {
  try {
    const keys = Object.values(global.APIKeys || {})
    for (const key of keys) {
      if (key && typeof key === 'string' && key.length > 3) line = line.split(key).join('#HIDDEN#')
    }
  } catch {}
  return line
}

// Catat satu error aksi user. Mengembalikan id entri (atau null bila gagal).
function logUserError({ stage, command, text, sender, chat, plugin, error }) {
  try {
    fs.mkdirSync(DIR, { recursive: true })
    rotateIfNeeded()
    const now = Date.now()
    const rec = {
      id: now.toString(36) + '-' + Math.random().toString(36).slice(2, 8),
      ts: new Date(now).toISOString(),
      wib: new Date(now + 7 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19),
      stage: stage || 'command',
      command: command || '',
      text: cut(samarkanTeks(text), MAX_TEXT),
      sender: maskJid(sender) || '',
      chat: maskJid(chat) || '',
      plugin: plugin || '',
      error: cut(error && error.message ? error.message : error, MAX_ERROR),
      stack: cut(error && error.stack ? error.stack : '', MAX_STACK),
    }
    checkHoneytoken(rec)
    fs.appendFileSync(FILE, hideKeys(JSON.stringify(rec)) + '\n')
    return rec.id
  } catch {
    return null
  }
}

module.exports = { logUserError, FILE, MAX_BYTES }
