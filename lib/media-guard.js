'use strict'
/**
 * lib/media-guard.js — Penjaga unduhan media (Fitur C9).
 *
 * Memblokir SSRF (Server-Side Request Forgery): URL yang menunjuk ke
 * jaringan privat/loopback/metadata cloud TIDAK PERNAH di-fetch, karena
 * bisa dipakai untuk mengintip layanan internal (mis. 127.0.0.1:3001 —
 * API lokal bot — atau 169.254.169.254 metadata cloud).
 *
 * Yang diblokir:
 *   - skema selain http/https
 *   - host 'localhost' (dan *.localhost)
 *   - IP literal privat/loopback: 127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12,
 *     192.168.0.0/16, 0.0.0.0/8, 169.254.0.0/16 (link-local, termasuk
 *     metadata cloud 169.254.169.254)
 *   - IPv6: ::1, ::, fe80::/10 (link-local), fc00::/7 (unique-local),
 *     dan ::ffff:a.b.c.d yang memetakan ke IPv4 terlarang
 *   - hostname yang resolve ke IP di atas (resolver injectable untuk tes;
 *     default dns.lookup; resolve GAGAL -> tolak / fail-closed)
 *   - ukuran melebihi maxBytes (default 50 MB) dan tipe di luar allowlist
 *     (default image/*, video/*, audio/*, application/pdf) — dicek dari
 *     ekstensi URL dan/atau header yang disuntik (contentLength/contentType)
 *
 * Murni + async (resolusi DNS itu async). Hook nyata: lib/api/http.js
 * (request() memanggil validateDownloadUrl sebelum fetch).
 */

const dns = require('dns')

const DEFAULT_MAX_BYTES = 50 * 1024 * 1024 // 50 MB
const DEFAULT_ALLOWED_TYPES = ['image/*', 'video/*', 'audio/*', 'application/pdf']

// Ekstensi -> tipe MIME (untuk cek tipe dari path URL).
const EXT_TO_MIME = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska',
  mp3: 'audio/mpeg', ogg: 'audio/ogg', opus: 'audio/opus', wav: 'audio/wav',
  m4a: 'audio/mp4', flac: 'audio/flac',
  pdf: 'application/pdf',
}

function defaultResolve(hostname) {
  return new Promise((resolvePromise, reject) => {
    dns.lookup(hostname, { all: false }, (err, address) => {
      if (err) reject(err)
      else resolvePromise(address)
    })
  })
}

function ipv4Octets(ip) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip || '')
  if (!m) return null
  const parts = m.slice(1).map(Number)
  if (parts.some((n) => n > 255)) return null
  return parts
}

/** true kalau IPv4 masuk salah satu rentang terlarang. */
function isBlockedIpv4(ip) {
  const o = ipv4Octets(ip)
  if (!o) return false
  const [a, b] = o
  if (a === 127) return true // 127.0.0.0/8 loopback
  if (a === 10) return true // 10.0.0.0/8 privat
  if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12 privat
  if (a === 192 && b === 168) return true // 192.168.0.0/16 privat
  if (a === 0) return true // 0.0.0.0/8 (tidak valid sebagai tujuan)
  if (a === 169 && b === 254) return true // 169.254.0.0/16 link-local + metadata cloud
  return false
}

/** true kalau IPv6 masuk salah satu rentang terlarang. */
function isBlockedIpv6(ip) {
  const s = String(ip || '').toLowerCase().replace(/^\[|\]$/g, '')
  if (s === '::1' || s === '::') return true
  // IPv4-mapped: ::ffff:127.0.0.1 — tapi WHATWG URL menyeragamkan ke
  // bentuk heks ::ffff:7f00:1, jadi tangani keduanya.
  const mapped = /^::ffff:(.+)$/.exec(s)
  if (mapped) {
    const rest = mapped[1]
    if (rest.includes('.')) {
      const m2 = /^(\d+\.\d+\.\d+\.\d+)$/.exec(rest)
      if (m2) return isBlockedIpv4(m2[1])
      return false
    }
    const hex = rest.replace(/:/g, '').padStart(8, '0')
    if (/^[0-9a-f]{8}$/.test(hex)) {
      const octets = [0, 2, 4, 6].map((i) => parseInt(hex.slice(i, i + 2), 16))
      return isBlockedIpv4(octets.join('.'))
    }
    return false
  }
  if (s.startsWith('fe8') || s.startsWith('fe9') || s.startsWith('fea') || s.startsWith('feb')) return true // fe80::/10
  if (s.startsWith('fc') || s.startsWith('fd')) return true // fc00::/7 unique-local
  return false
}

function isBlockedIp(ip) {
  if (typeof ip !== 'string' || !ip) return false
  if (ip.includes(':')) return isBlockedIpv6(ip)
  return isBlockedIpv4(ip)
}

function mimeAllowed(mime, allowedTypes) {
  if (!mime) return true // tidak diketahui -> jangan blokir di sini (header check yang putuskan)
  const m = String(mime).toLowerCase().split(';')[0].trim()
  return (allowedTypes || []).some((t) => {
    const pat = String(t).toLowerCase().trim()
    if (pat.endsWith('/*')) return m.startsWith(pat.slice(0, -1))
    return m === pat
  })
}

/**
 * Validasi header respons (dipakai hook http.js setelah fetch dimulai).
 * @param {Object} headers { contentLength?: Number, contentType?: String }
 * @param {Object} [opts] { maxBytes, allowedTypes }
 * @returns {{ ok: Boolean, reason: String }}
 */
function validateResponseHeaders({ contentLength, contentType } = {}, { maxBytes = DEFAULT_MAX_BYTES, allowedTypes = DEFAULT_ALLOWED_TYPES } = {}) {
  const max = Number(maxBytes) > 0 ? Number(maxBytes) : DEFAULT_MAX_BYTES
  if (typeof contentLength === 'number' && Number.isFinite(contentLength) && contentLength > max) {
    return { ok: false, reason: 'ukuran ' + contentLength + ' byte melebihi batas ' + max + ' byte' }
  }
  if (contentType && !mimeAllowed(contentType, allowedTypes)) {
    return { ok: false, reason: 'tipe tidak diizinkan: ' + String(contentType).split(';')[0].trim() }
  }
  return { ok: true, reason: '' }
}

/**
 * Validasi URL unduhan (SSRF + skema + ukuran/tipe).
 * @param {String} url
 * @param {Object} [opts]
 * @param {Number} [opts.maxBytes] default 50 MB.
 * @param {String[]} [opts.allowedTypes] default image/*, video/*, audio/*, application/pdf.
 * @param {Function} [opts.resolve] (hostname) -> Promise<ip string>; default dns.lookup.
 * @param {Object} [opts.headers] { contentLength, contentType } (untuk tes / pemanggil yang sudah HEAD).
 * @returns {Promise<{ ok: Boolean, reason: String, ip?: String, mime?: String }>}
 */
async function validateDownloadUrl(url, { maxBytes = DEFAULT_MAX_BYTES, allowedTypes = DEFAULT_ALLOWED_TYPES, resolve = defaultResolve, headers } = {}) {
  let parsed
  try {
    parsed = new URL(String(url || ''))
  } catch (_) {
    return { ok: false, reason: 'URL tidak valid' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'skema harus http/https, bukan ' + parsed.protocol }
  }
  const host = (parsed.hostname || '').toLowerCase()
  if (!host) return { ok: false, reason: 'URL tanpa host' }
  if (host === 'localhost' || host.endsWith('.localhost')) {
    return { ok: false, reason: 'host localhost tidak diizinkan' }
  }

  // IP literal -> cek langsung; hostname -> resolve dulu.
  let ip = null
  if (ipv4Octets(host) || host.includes(':')) {
    ip = host
  } else {
    try {
      ip = await resolve(host)
    } catch (_) {
      return { ok: false, reason: 'hostname tidak bisa di-resolve (fail-closed): ' + host }
    }
  }
  if (ip && isBlockedIp(ip)) {
    return { ok: false, reason: 'IP tujuan terlarang (privat/loopback/metadata): ' + ip }
  }

  // Tipe dari ekstensi path (kalau ada ekstensi yang dikenal).
  let mime = null
  const extMatch = /\.([A-Za-z0-9]{2,5})(?:[?#]|$)/.exec(parsed.pathname || '')
  if (extMatch) mime = EXT_TO_MIME[extMatch[1].toLowerCase()] || null
  if (mime && !mimeAllowed(mime, allowedTypes)) {
    return { ok: false, reason: 'tipe tidak diizinkan (ekstensi .' + extMatch[1].toLowerCase() + ' = ' + mime + ')' }
  }

  if (headers) {
    const h = validateResponseHeaders(headers, { maxBytes, allowedTypes })
    if (!h.ok) return { ok: false, reason: h.reason }
  }

  return { ok: true, reason: '', ip: ip || undefined, mime: mime || undefined }
}

module.exports = {
  validateDownloadUrl,
  validateResponseHeaders,
  isBlockedIp,
  isBlockedIpv4,
  isBlockedIpv6,
  DEFAULT_MAX_BYTES,
  DEFAULT_ALLOWED_TYPES,
}
