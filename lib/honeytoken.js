'use strict'
/**
 * lib/honeytoken.js — Honeytoken palsu untuk deteksi kebocoran (Fitur C6).
 *
 * Honeytoken adalah kunci PALSU yang sengaja ditaruh di .example.config.js
 * (global.APIKeys.honeytoken). Kunci ini TIDAK PERNAH dipakai untuk
 * autentikasi ke layanan apa pun — satu-satunya gunanya: kalau string ini
 * muncul di log, pesan error, atau kiriman keluar, berarti ada jalur yang
 * membocorkan isi config — dan itu harus diselidiki.
 *
 * Polanya JELAS PALSU: 'HONEYTOKEN-...' — bukan key layanan sungguhan.
 * Modul ini murni (tanpa I/O): scanForHoneytoken(text) hanya mencocokkan
 * pola. Hook nyata ada di lib/error-log.js (logUserError).
 */

const HONEYTOKEN_PREFIX = 'HONEYTOKEN-'
// Pola: HONEYTOKEN- lalu segmen huruf/angka/- (mis. HONEYTOKEN-wabot-0000-xxxx).
const HONEYTOKEN_PATTERN = /HONEYTOKEN-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/g

/**
 * Pindai teks untuk honeytoken.
 * @param {*} text teks apa pun (bukan string -> dianggap tidak ada).
 * @returns {{ found: Boolean, matches: String[] }} matches unik, sesuai urutan.
 */
function scanForHoneytoken(text) {
  if (typeof text !== 'string' || !text) return { found: false, matches: [] }
  const found = text.match(HONEYTOKEN_PATTERN) || []
  const matches = [...new Set(found)]
  return { found: matches.length > 0, matches }
}

/** true kalau teks mengandung honeytoken. */
function containsHoneytoken(text) {
  return scanForHoneytoken(text).found
}

module.exports = { HONEYTOKEN_PREFIX, HONEYTOKEN_PATTERN, scanForHoneytoken, containsHoneytoken }
