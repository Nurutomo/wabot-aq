// lib/bugreport.js — laporan error bersih (opt-in) untuk wabot-aq.
//
// DOKUMENTASI OPSI (Fitur B):
//  - ERROR_REPORT_URL (env, default KOSONG = pengiriman MATI). Laporan HANYA
//    dikirim kalau owner secara eksplisit mengonfirmasi lewat perintah
//    .bugreport DAN variabel ini di-set. Tanpa URL, sendBugReport menolak
//    dengan { ok:false, reason:'disabled' } dan TIDAK ADA request keluar.
//  - Tidak ada kill switch jarak jauh, tidak ada auto-update, tidak ada
//    pengiriman otomatis. Pengiriman selalu POST JSON sekali per konfirmasi.
//  - Skema tetap: 'bugreport/v1'. Payload HANYA berisi field skema tetap
//    (plugin, command, error{message,stack}, botVersion, nodeVersion, os,
//    createdAt) — TIDAK ADA field bebas, TIDAK ADA teks pesan pengguna,
//    TIDAK ADA nomor pengirim, ID chat, JID, atau key/token. Semua string
//    melewati scrubber (lib/bugreport-scrubber.js) dan dipotong panjangnya.
//  - Ukuran maksimum payload: 64 KB (DEFAULT_MAX_BYTES). Payload yang lebih
//    besar ditolak dengan { ok:false, reason:'too_large' } sebelum dikirim.
//
// Modul ini CommonJS, tanpa dependensi baru, tanpa I/O (kecuali fetch yang
// disuntikkan/disediakan runtime saat pengiriman).
'use strict'

const { scrubText, scrubReport } = require('./bugreport-scrubber')

const SCHEMA = 'bugreport/v1'
const MAX_MESSAGE = 1000
const MAX_STACK = 4000
const MAX_FIELD = 200
const MAX_VERSION = 100
const DEFAULT_MAX_BYTES = 64 * 1024 // 64 KB
const CONFIRM_TTL_MS = 60 * 1000 // konfirmasi owner berlaku 60 detik

function cut(s, n) {
  const str = String(s ?? '')
  return str.length > n ? str.slice(0, n) + '…' : str
}

// Ambil { message, stack } dari Error instance, string, atau objek biasa.
function errorParts(error) {
  try {
    if (error instanceof Error) {
      return { message: error.message || String(error), stack: error.stack || '' }
    }
    if (typeof error === 'string') return { message: error, stack: '' }
    if (error && typeof error === 'object') {
      return {
        message: error.message !== undefined && error.message !== null ? String(error.message) : String(error),
        stack: error.stack !== undefined && error.stack !== null ? String(error.stack) : '',
      }
    }
    if (error === null || error === undefined) return { message: '', stack: '' }
    return { message: String(error), stack: '' }
  } catch {
    return { message: '[REDACTED]', stack: '' }
  }
}

// Susun laporan dengan SKEMA TETAP. Field bebas dari input (text, sender,
// chat, dan apa pun di luar skema) TIDAK PERNAH disalin ke laporan.
function buildBugReport(input) {
  try {
    const o = (input && typeof input === 'object') ? input : {}
    const parts = errorParts(o.error)
    const report = {
      schema: SCHEMA,
      plugin: cut(scrubText(o.plugin || ''), MAX_FIELD),
      command: cut(scrubText(o.command || ''), MAX_FIELD),
      error: {
        message: cut(scrubText(parts.message), MAX_MESSAGE),
        stack: cut(scrubText(parts.stack), MAX_STACK),
      },
      botVersion: cut(scrubText(o.botVersion !== undefined && o.botVersion !== null ? o.botVersion : 'unknown'), MAX_VERSION),
      nodeVersion: cut(scrubText(o.nodeVersion !== undefined && o.nodeVersion !== null ? o.nodeVersion : process.version), MAX_VERSION),
      os: cut(scrubText(o.os !== undefined && o.os !== null ? o.os : process.platform), MAX_VERSION),
      createdAt: new Date().toISOString(),
    }
    return report
  } catch {
    // Tidak pernah throw: kembalikan laporan minimal yang aman.
    return {
      schema: SCHEMA,
      plugin: '',
      command: '',
      error: { message: '[REDACTED]', stack: '' },
      botVersion: 'unknown',
      nodeVersion: '',
      os: '',
      createdAt: new Date().toISOString(),
    }
  }
}

// Bentuk ulang payload apa pun menjadi HANYA field skema tetap (ter-scrub,
// terpotong). Dipakai sendBugReport sebagai pertahanan terakhir supaya tidak
// ada field bebas yang lolos ke jaringan.
function fixedPayload(payload) {
  const o = (payload && typeof payload === 'object') ? payload : {}
  const parts = errorParts(o.error)
  return {
    schema: SCHEMA,
    plugin: cut(scrubText(o.plugin || ''), MAX_FIELD),
    command: cut(scrubText(o.command || ''), MAX_FIELD),
    error: {
      message: cut(scrubText(parts.message), MAX_MESSAGE),
      stack: cut(scrubText(parts.stack), MAX_STACK),
    },
    botVersion: cut(scrubText(o.botVersion !== undefined && o.botVersion !== null ? o.botVersion : 'unknown'), MAX_VERSION),
    nodeVersion: cut(scrubText(o.nodeVersion !== undefined && o.nodeVersion !== null ? o.nodeVersion : ''), MAX_VERSION),
    os: cut(scrubText(o.os !== undefined && o.os !== null ? o.os : ''), MAX_VERSION),
    createdAt: cut(scrubText(o.createdAt || ''), MAX_VERSION) || new Date().toISOString(),
  }
}

// Kirim laporan (sekali POST JSON). Mengembalikan Promise yang tidak pernah
// throw:
//   { ok:true, status }            — terkirim (HTTP 2xx)
//   { ok:false, reason:'disabled' }  — url kosong (default: pengiriman mati)
//   { ok:false, reason:'invalid_url' } — url bukan http(s)
//   { ok:false, reason:'bad_payload' } — payload tidak bisa di-JSON-kan
//   { ok:false, reason:'too_large' }   — payload > maxBytes (default 64 KB)
//   { ok:false, reason:'no_fetch' }    — tidak ada fetch tersedia
//   { ok:false, reason:'fetch_error' }  — jaringan/fetch gagal
//   { ok:false, status, reason:'http_error' } — server membalas non-2xx
// `fetch` bisa disuntikkan (untuk tes); kalau tidak ada, pakai global fetch.
async function sendBugReport({ url, payload, fetch: fetchImpl, maxBytes } = {}) {
  try {
    const target = String(url || '').trim()
    if (!target) return { ok: false, reason: 'disabled' }
    let parsed
    try {
      parsed = new URL(target)
    } catch {
      return { ok: false, reason: 'invalid_url' }
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, reason: 'invalid_url' }
    }

    const fixed = scrubReport(fixedPayload(payload))
    let body
    try {
      body = JSON.stringify(fixed)
    } catch {
      return { ok: false, reason: 'bad_payload' }
    }
    const limit = Number.isFinite(maxBytes) && maxBytes > 0 ? maxBytes : DEFAULT_MAX_BYTES
    if (Buffer.byteLength(body, 'utf8') > limit) return { ok: false, reason: 'too_large' }

    const doFetch = fetchImpl || (typeof globalThis.fetch === 'function' ? globalThis.fetch : null)
    if (typeof doFetch !== 'function') return { ok: false, reason: 'no_fetch' }

    let res
    try {
      res = await doFetch(target, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      })
    } catch {
      return { ok: false, reason: 'fetch_error' }
    }
    const status = res && typeof res.status === 'number' ? res.status : 0
    if (res && res.ok) return { ok: true, status }
    return { ok: false, status, reason: 'http_error' }
  } catch {
    return { ok: false, reason: 'fetch_error' }
  }
}

module.exports = {
  buildBugReport,
  sendBugReport,
  fixedPayload,
  SCHEMA,
  MAX_MESSAGE,
  MAX_STACK,
  MAX_FIELD,
  DEFAULT_MAX_BYTES,
  CONFIRM_TTL_MS,
}
