// lib/plugin-debug.js — statistik + log debug per-plugin untuk bot WhatsApp wabot-aq.
//
// Dipanggil dispatcher (handler.js) saat plugin dimuat dan saat plugin
// dipanggil user. Statistik hidup di memori (per file plugin); tiap
// kejadian load/call/error juga ditulis sebagai satu baris JSON ke
// logs/plugin-debug.jsonl (di root bot), mengikuti pola lib/error-log.js:
// append JSONL, rotasi 5 MB, mkdir recursive, TIDAK PERNAH throw, teks
// panjang dipotong, dan semua nomor/IP/rahasia disamarkan dulu.
//
// Privasi: event debug TIDAK BOLEH membawa teks pesan user, pengirim,
// atau chat — hanya file plugin, command, source, status, durasi, dan
// pesan/stack error yang sudah dimasking.
//
// Bentuk return (standar UI/UX: ringkasan dulu, detail di bawah):
//   getStats()  -> { summary, plugins } — summary berisi total, jumlah
//                  per status load, total calls/errors, dan jumlah per
//                  kategori kesehatan (work/needFix/needMaintenance).
//                  Tiap plugin membawa `status` kategori kesehatan
//                  ('work' | 'need-fix' | 'maintenance') + `statusLabel`
//                  Bahasa Indonesia ('Bekerja' | 'Perlu diperbaiki' |
//                  'Perlu maintenance'); status load aslinya ada di
//                  `loadStatus` ('loaded'|'failed'|'skipped'|'disabled').
//   getPlugin() -> { summary, detail } atau null.
//   readLog()   -> tiap event ditambah `label` sederhana
//                  ('Plugin dimuat' | 'Panggilan plugin' | 'Error plugin').
//   ship()      -> payload ke server tetap JSON teknis (tanpa label).
//
// Modul DB (./plugin-errors-db, dikerjakan terpisah) hanya di-require
// secara MALAS di dalam fungsi, dengan try/catch: kalau modul tidak ada
// atau require gagal, sistem tetap jalan dengan JSONL saja.
'use strict'

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const LOG_DIR = path.join(__dirname, '..', 'logs')
const DEFAULT_FILE = path.join(LOG_DIR, 'plugin-debug.jsonl')
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024 // rotasi di 5 MB, seperti error-log.js
const MAX_ERROR = 1000
const MAX_STACK = 4000
const SHIP_MAX_EVENTS = 1000
const SHIP_TIMEOUT_MS = 15000

const LOAD_STATUSES = ['loaded', 'failed', 'skipped', 'disabled']
const LOG_LABELS = {
  load: 'Plugin dimuat',
  call: 'Panggilan plugin',
  error: 'Error plugin',
}

let logFile = DEFAULT_FILE
let maxBytes = DEFAULT_MAX_BYTES
let dbPathOverride = null // hanya untuk tes
let botJid = null // digit saja, di memori

// Statistik di memori, kunci = path file plugin.
const stats = new Map()

// ---------------------------------------------------------------- helpers
function cut(v, n) {
  const s = String(v ?? '')
  return s.length > n ? s.slice(0, n) + '…' : s
}

function stripAnsi(s) {
  return String(s ?? '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')
}

// Normalisasi untuk fingerprint: huruf kecil, spasi collapse, buang ANSI.
function normalizeForFingerprint(s) {
  return stripAnsi(String(s ?? '')).toLowerCase().replace(/\s+/g, ' ').trim()
}

function newId(now) {
  return now.toString(36) + '-' + Math.random().toString(36).slice(2, 8)
}

function wibString(now) {
  return new Date(now + 7 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 19)
}

function baseEvent(type) {
  const now = Date.now()
  return {
    id: newId(now),
    ts: new Date(now).toISOString(),
    wib: wibString(now),
    type,
  }
}

function rotateIfNeeded() {
  try {
    if (!fs.existsSync(logFile)) return
    if (fs.statSync(logFile).size < maxBytes) return
    const backup = /\.jsonl$/i.test(logFile)
      ? logFile.replace(/\.jsonl$/i, '.1.jsonl')
      : logFile + '.1.jsonl'
    try { fs.renameSync(logFile, backup) } catch {}
  } catch {}
}

function writeEvent(rec) {
  try {
    fs.mkdirSync(path.dirname(logFile), { recursive: true })
    rotateIfNeeded()
    fs.appendFileSync(logFile, JSON.stringify(rec) + '\n')
    return rec.id
  } catch {
    return null
  }
}

function errMessage(err) {
  if (err == null) return ''
  if (typeof err === 'object' && typeof err.message === 'string') return err.message
  return String(err)
}

function errStack(err, fallbackStack) {
  if (err && typeof err === 'object' && typeof err.stack === 'string') return err.stack
  if (typeof fallbackStack === 'string') return fallbackStack
  return ''
}

// ---------------------------------------------------------------- masking
function maskBotNumber(digits) {
  if (!digits || digits.length < 8) return digits || ''
  return digits.slice(0, 4) + '*****' + digits.slice(-4)
}

// Urutan penting: nomor bot DULU (dimask sebagian), baru nomor lain
// dihapus total — supaya nomor bot tidak ikut terhapus. Kalau bot belum
// diketahui (getBotJid() null), SEMUA nomor dihapus (gagal tertutup).
// Penyimpangan dari urutan (a)-(e) di spek: rahasia (sk-..., hex 32+)
// dimask SEBELUM nomor lain dihapus — karena kunci `sk-...` bisa memuat
// rangkaian 10 digit, yang kalau dihapus dulu akan memotong kunci sampai
// sisa <20 karakter sehingga tidak lagi dikenali sebagai rahasia dan
// bocor sebagian. Masking harus gagal tertutup.
function maskText(text) {
  try {
    let s = String(text ?? '')
    if (!s) return ''
    // (a) nomor bot -> 4 digit awal + '*****' + 4 digit akhir
    if (botJid && botJid.length >= 8) {
      const re = new RegExp('\\+?' + botJid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')
      s = s.replace(re, maskBotNumber(botJid))
    }
    // (d) sk-... dan hex 32+ karakter -> [secret] (didahulukan, lihat atas)
    s = s.replace(/sk-[A-Za-z0-9]{20,}/g, '[secret]')
    s = s.replace(/\b[0-9a-fA-F]{32,}\b/g, '[secret]')
    // (b) nomor telepon lain (10 digit atau lebih, dengan/tanpa +) -> hapus total
    s = s.replace(/(?<!\d)\+?\d{10,}(?!\d)/g, '')
    // (c) IPv4 dan IPv6 -> [ip]
    s = s.replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, '[ip]')
    s = s.replace(/(?:[0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}/g, (m) => {
      const colons = (m.match(/:/g) || []).length
      return (/[a-fA-F]/.test(m) || m.includes('::') || colons >= 3) ? '[ip]' : m
    })
    // (e) buang kode warna ANSI
    s = stripAnsi(s)
    return s
  } catch {
    return ''
  }
}

function isLocal(file) {
  try {
    return typeof file === 'string' ? !file.includes('plugins-foreign/') : true
  } catch {
    return true
  }
}

// Tentukan source: eksplisit > yang sudah tercatat > isLocal (fallback).
// Jangan pernah menimpa source yang sudah tercatat dengan fallback —
// kalau tidak, plugin asing akan terbalik jadi 'local' begitu pertama
// kali dipanggil tanpa source eksplisit.
function resolveSource(o, file, command) {
  try {
    if (o.source === 'foreign' || o.source === 'local') return o.source
    const key = file || command || ''
    const existing = key ? stats.get(key) : null
    if (existing && existing.source) return existing.source
    return isLocal(file) ? 'local' : 'foreign'
  } catch {
    return 'local'
  }
}

// Hapus statistik satu plugin (dipakai saat plugin dihapus dari disk).
function removePlugin(file) {
  try {
    const key = String(file || '')
    if (!key) return false
    return stats.delete(key)
  } catch {
    return false
  }
}

// ---------------------------------------------------------------- bot JID
function setBotJid(jid) {
  try {
    const digits = String(jid || '').replace(/\D/g, '')
    botJid = digits || null
    return botJid
  } catch {
    return null
  }
}

function getBotJid() {
  return botJid
}

// ---------------------------------------------------------------- modul DB (malas)
function loadDb() {
  try {
    const p = dbPathOverride || './plugin-errors-db'
    const mod = require(p)
    return mod && typeof mod === 'object' ? mod : null
  } catch {
    return null
  }
}

// Fingerprint error: pakai db.fingerprintFor(plugin, error) kalau ada,
// kalau tidak pakai sha256 lokal dengan normalisasi yang sama
// (huruf kecil, spasi collapse, buang ANSI).
function computeFingerprint(plugin, errorText) {
  try {
    const db = loadDb()
    if (db && typeof db.fingerprintFor === 'function') {
      const fp = db.fingerprintFor(plugin || '', errorText || '')
      if (typeof fp === 'string' && fp) return fp
    }
  } catch {}
  try {
    return crypto.createHash('sha256')
      .update(String(plugin || '') + '\n' + normalizeForFingerprint(errorText || ''))
      .digest('hex')
  } catch {
    return ''
  }
}

function dbRecordError(data) {
  try {
    const db = loadDb()
    if (!db || typeof db.recordError !== 'function') return
    const r = db.recordError(data)
    if (r && typeof r.catch === 'function') r.catch(() => {})
  } catch {}
}

// ---------------------------------------------------------------- statistik
function healthOf(st) {
  if (st.status === 'failed' || (st.errors || 0) > 0) {
    return { status: 'need-fix', statusLabel: 'Perlu diperbaiki' }
  }
  if (st.status === 'skipped' || st.status === 'disabled') {
    return { status: 'maintenance', statusLabel: 'Perlu maintenance' }
  }
  return { status: 'work', statusLabel: 'Bekerja' }
}

// Bentuk publik satu plugin: status load asli dipertahankan di
// `loadStatus`, sedangkan `status` adalah kategori kesehatan
// (sesuai standar UI/UX: ringkas dan mudah dibaca).
function publicStat(st) {
  const h = healthOf(st)
  return {
    file: st.file,
    command: st.command,
    source: st.source,
    loadStatus: st.status,
    loaded: st.loaded,
    status: h.status,
    statusLabel: h.statusLabel,
    calls: st.calls,
    errors: st.errors,
    lastCall: st.lastCall,
    lastError: st.lastError,
    avgDuration: st.avgDuration,
  }
}

function ensureStat(file, command, source) {
  const key = file || command || ''
  if (!key) return null
  let st = stats.get(key)
  if (!st) {
    st = {
      file: key,
      command: command || '',
      source: source || 'local',
      status: 'loaded',
      loaded: true,
      calls: 0,
      errors: 0,
      lastCall: null,
      lastError: null,
      avgDuration: 0,
    }
    stats.set(key, st)
  }
  return st
}

// ---------------------------------------------------------------- pencatatan
function recordLoad(input) {
  try {
    const o = (input && typeof input === 'object') ? input : {}
    const file = String(o.file || '')
    const command = String(o.command || '')
    const source = resolveSource(o, file, command)
    const status = LOAD_STATUSES.includes(o.status) ? o.status : 'loaded'
    if (file || command) {
      const st = ensureStat(file, command, source)
      if (st) {
        if (file) st.file = file
        if (command) st.command = command
        if (o.source === 'foreign' || o.source === 'local') st.source = o.source
        st.status = status
        st.loaded = status === 'loaded'
      }
    }
    const ev = baseEvent('load')
    ev.plugin = file
    ev.command = command
    ev.source = source
    ev.status = status
    writeEvent(ev)
    return ev.id
  } catch {
    return null
  }
}

function recordCall(input) {
  try {
    const o = (input && typeof input === 'object') ? input : {}
    const plugin = String(o.plugin || '')
    const command = String(o.command || '')
    const source = resolveSource(o, plugin, command)
    const d = Number(o.durationMs)
    const dur = Number.isFinite(d) && d >= 0 ? d : 0
    const ok = o.ok !== false
    const rawErr = errMessage(o.error)
    const rawStack = errStack(o.error, o.stack)
    const st = (plugin || command) ? ensureStat(plugin, command, source) : null
    if (st) {
      if (plugin) st.file = plugin
      if (command) st.command = command
      if (o.source === 'foreign' || o.source === 'local') st.source = o.source
      st.calls += 1
      st.lastCall = new Date().toISOString()
      st.avgDuration = Math.round(((st.avgDuration * (st.calls - 1)) + dur) / st.calls * 100) / 100
      if (!ok) {
        st.errors += 1
        st.lastError = cut(maskText(rawErr), MAX_ERROR)
      }
    }
    const ev = baseEvent('call')
    ev.plugin = plugin
    ev.command = command
    ev.source = source
    ev.durationMs = dur
    ev.ok = !!ok
    writeEvent(ev)
    if (!ok) {
      const errMasked = cut(maskText(rawErr), MAX_ERROR)
      const stackMasked = rawStack ? cut(maskText(rawStack), MAX_STACK) : ''
      const eev = baseEvent('error')
      eev.plugin = plugin
      eev.command = command
      eev.source = source
      eev.error = errMasked
      if (stackMasked) eev.stack = stackMasked
      eev.fingerprint = computeFingerprint(plugin, errMasked)
      writeEvent(eev)
      dbRecordError({
        plugin, command, source,
        error: errMasked, stack: stackMasked, fingerprint: eev.fingerprint,
      })
    }
    return ev.id
  } catch {
    return null
  }
}

function recordError(input) {
  try {
    const o = (input && typeof input === 'object') ? input : {}
    const plugin = String(o.plugin || '')
    const command = String(o.command || '')
    const source = resolveSource(o, plugin, command)
    const rawErr = errMessage(o.error)
    const rawStack = errStack(o.error, o.stack)
    const errMasked = cut(maskText(rawErr), MAX_ERROR)
    const stackMasked = rawStack ? cut(maskText(rawStack), MAX_STACK) : ''
    const st = (plugin || command) ? ensureStat(plugin, command, source) : null
    if (st) {
      if (plugin) st.file = plugin
      if (command) st.command = command
      if (o.source === 'foreign' || o.source === 'local') st.source = o.source
      st.errors += 1
      st.lastError = errMasked
    }
    const ev = baseEvent('error')
    ev.plugin = plugin
    ev.command = command
    ev.source = source
    ev.error = errMasked
    if (stackMasked) ev.stack = stackMasked
    ev.fingerprint = computeFingerprint(plugin, errMasked)
    writeEvent(ev)
    dbRecordError({
      plugin, command, source,
      error: errMasked, stack: stackMasked, fingerprint: ev.fingerprint,
    })
    return ev.id
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- pembacaan
function emptySummary() {
  return {
    total: 0, loaded: 0, failed: 0, skipped: 0, disabled: 0,
    calls: 0, errors: 0, work: 0, needFix: 0, needMaintenance: 0,
  }
}

function getStats() {
  try {
    const plugins = Array.from(stats.values())
      .sort((a, b) => String(a.file).localeCompare(String(b.file)))
      .map(publicStat)
    const summary = emptySummary()
    for (const p of plugins) {
      summary.total += 1
      if (p.loadStatus === 'loaded') summary.loaded += 1
      else if (p.loadStatus === 'failed') summary.failed += 1
      else if (p.loadStatus === 'skipped') summary.skipped += 1
      else if (p.loadStatus === 'disabled') summary.disabled += 1
      summary.calls += p.calls
      summary.errors += p.errors
      if (p.status === 'work') summary.work += 1
      else if (p.status === 'need-fix') summary.needFix += 1
      else if (p.status === 'maintenance') summary.needMaintenance += 1
    }
    return { summary, plugins }
  } catch {
    return { summary: emptySummary(), plugins: [] }
  }
}

function getPlugin(name) {
  try {
    const n = String(name || '')
    if (!n) return null
    let st = stats.get(n)
    if (!st) {
      for (const v of stats.values()) {
        if (v.command === n) { st = v; break }
      }
    }
    if (!st) return null
    const pub = publicStat(st)
    return {
      summary: {
        file: pub.file,
        command: pub.command,
        source: pub.source,
        loadStatus: pub.loadStatus,
        status: pub.status,
        statusLabel: pub.statusLabel,
        calls: pub.calls,
        errors: pub.errors,
        lastCall: pub.lastCall,
        lastError: pub.lastError,
      },
      detail: pub,
    }
  } catch {
    return null
  }
}

function readLog(n) {
  try {
    let count = Number(n)
    if (!Number.isFinite(count) || count <= 0) count = 50
    count = Math.floor(count)
    if (!fs.existsSync(logFile)) return []
    const text = fs.readFileSync(logFile, 'utf8')
    const lines = text.split('\n').filter((l) => l.trim() !== '')
    const out = []
    for (const line of lines.slice(-count)) {
      try {
        const rec = JSON.parse(line)
        if (rec && typeof rec === 'object') {
          rec.label = LOG_LABELS[rec.type] || 'Log plugin'
          out.push(rec)
        }
      } catch {}
    }
    return out
  } catch {
    return []
  }
}

// ---------------------------------------------------------------- pengiriman
async function ship() {
  try {
    const url = process.env.DEBUG_LOG_SERVER_URL
    if (!url || !String(url).trim()) {
      return { ok: false, reason: 'server belum diset' }
    }
    let events = []
    try { events = readLog(SHIP_MAX_EVENTS) } catch { events = [] }
    let db = null
    try { db = loadDb() } catch { db = null }
    const filtered = []
    for (const ev of events) {
      if (!ev || ev.source !== 'local') continue
      if (ev.fingerprint) {
        let fixed = false
        try {
          if (db && typeof db.isFixed === 'function') fixed = await db.isFixed(ev.fingerprint)
        } catch { fixed = false }
        if (fixed) continue
      }
      const { label, ...rest } = ev // payload server tetap JSON teknis
      filtered.push(rest)
    }
    const payloadEvents = filtered.slice(-SHIP_MAX_EVENTS)
    const bot = botJid ? maskBotNumber(botJid) : null
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), SHIP_TIMEOUT_MS)
    const token = process.env.DEBUG_LOG_TOKEN
    const headers = { 'Content-Type': 'application/json' }
    if (token && String(token).trim()) headers.Authorization = 'Bearer ' + String(token).trim()
    let res
    try {
      res = await globalThis.fetch(String(url).trim(), {
        method: 'POST',
        headers,
        body: JSON.stringify({ bot, events: payloadEvents }),
        signal: controller.signal,
      })
    } finally {
      clearTimeout(timer)
    }
    if (res && res.ok) return { ok: true, sent: payloadEvents.length }
    return { ok: false, reason: 'HTTP ' + (res ? res.status : 'no-response') }
  } catch (e) {
    return { ok: false, reason: (e && e.message) ? String(e.message).slice(0, 200) : 'gagal kirim' }
  }
}

// ---------------------------------------------------------------- tes
function setDbPathForTests(p) {
  try { dbPathOverride = p ? String(p) : null } catch {}
}

function _resetForTests(opts) {
  try {
    const o = (opts && typeof opts === 'object') ? opts : {}
    stats.clear()
    botJid = null
    logFile = o.logFile ? String(o.logFile) : DEFAULT_FILE
    const mb = Number(o.maxBytes)
    maxBytes = Number.isFinite(mb) && mb > 0 ? mb : DEFAULT_MAX_BYTES
    dbPathOverride = o.dbPath ? String(o.dbPath) : null
  } catch {}
}

function fingerprintFor(plugin, errorText) {
  try {
    return crypto.createHash('sha256')
      .update(String(plugin || '') + '\n' + normalizeForFingerprint(errorText || ''))
      .digest('hex')
  } catch {
    return ''
  }
}

module.exports = {
  recordLoad,
  recordCall,
  recordError,
  removePlugin,
  getStats,
  getPlugin,
  readLog,
  setBotJid,
  getBotJid,
  maskText,
  isLocal,
  ship,
  setDbPathForTests,
  _resetForTests,
  fingerprintFor,
  getLogFile: () => logFile,
  FILE: DEFAULT_FILE,
  MAX_BYTES: DEFAULT_MAX_BYTES,
}
