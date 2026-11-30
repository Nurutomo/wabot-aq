'use strict'
/**
 * lib/two-step.js — Konfirmasi dua langkah untuk perintah berbahaya (Fitur C3).
 *
 * Alur: owner memanggil perintah berbahaya (mis. .restart) -> handler.js
 * TIDAK langsung menjalankan, tapi meminta kode 6 digit sekali pakai yang
 * dikirim lewat balasan (reply). Owner membalas kode itu (pesan 6 digit)
 * dalam 60 detik dari JID yang sama -> perintah dijalankan. Kode salah,
 * kedaluwarsa, dari JID lain, atau dipakai ulang -> batal.
 *
 * CATATAN: `.update` TIDAK lewat sini — plugin update.js buatan user sudah
 * punya dua langkah sendiri (kode hex + cek HEAD). Daftar perintah yang
 * digate ada di DANGEROUS_COMMANDS (handler.js): update2, installdeps
 * (installscript/ins), delplugins, gantifile, restart, resetuserdb.
 *
 * Modul ini murni + state di memori saja (tidak ada file, tidak ada kirim
 * data). Jam dan pengacak bisa disuntik untuk tes. Satu owner hanya punya
 * SATU konfirmasi tertunda: permintaan baru menggantikan yang lama.
 */

const crypto = require('crypto')

const CONFIRM_TTL_MS = 60 * 1000
const CODE_LENGTH = 6
const MAX_ATTEMPTS = 3

function defaultRandomCode() {
  // crypto.randomInt: 100000..999999 (6 digit, tanpa nol di depan).
  return String(crypto.randomInt(100000, 1000000))
}

/**
 * @param {Object} [options]
 * @param {Function} [options.now] sumber waktu (ms), default Date.now.
 * @param {Function} [options.randomCode] penghasil kode 6 digit, default acak kripto.
 * @returns {{ requestConfirmation, verifyConfirmation, peekConfirmation, clearConfirmation, _size }}
 */
function createTwoStep({ now = Date.now, randomCode = defaultRandomCode } = {}) {
  // ownerJid (string ternormalkan) -> { code, action, pluginKey, extra, expiresAt, attempts }
  const pending = new Map()

  function normalizeJid(jid) {
    return String(jid == null ? '' : jid).trim()
  }

  /**
   * Minta konfirmasi untuk satu aksi berbahaya.
   * @param {Object} opts
   * @param {String} opts.ownerJid JID owner yang meminta.
   * @param {String} opts.action nama perintah (mis. 'restart').
   * @param {String} [opts.pluginKey] kunci plugin (mis. 'owner/restart.js').
   * @param {*} [opts.extra] konteks eksekusi tertunda (disimpan apa adanya,
   *   dipakai handler.js saat kode benar; TIDAK pernah ditulis ke file/log).
   * @returns {{ code: String, expiresAt: Number }} kode 6 digit sekali pakai.
   */
  function requestConfirmation({ ownerJid, action, pluginKey, extra } = {}) {
    const jid = normalizeJid(ownerJid)
    if (!jid) throw new Error('ownerJid wajib diisi')
    if (!action) throw new Error('action wajib diisi')
    const code = String(randomCode())
    if (!/^\d{6}$/.test(code)) throw new Error('randomCode harus menghasilkan 6 digit')
    pending.set(jid, {
      code,
      action: String(action),
      pluginKey: pluginKey || null,
      extra: extra === undefined ? null : extra,
      expiresAt: now() + CONFIRM_TTL_MS,
      attempts: 0,
    })
    return { code, expiresAt: now() + CONFIRM_TTL_MS }
  }

  /** Lihat konfirmasi tertunda (tanpa mengubahnya). Dipakai handler.js. */
  function peekConfirmation(ownerJid) {
    const rec = pending.get(normalizeJid(ownerJid))
    if (!rec) return null
    if (now() > rec.expiresAt) {
      pending.delete(normalizeJid(ownerJid))
      return null
    }
    return { action: rec.action, pluginKey: rec.pluginKey, extra: rec.extra, expiresAt: rec.expiresAt, attempts: rec.attempts }
  }

  /**
   * Verifikasi kode balasan owner.
   * @param {Object} opts
   * @param {String} opts.ownerJid JID pengirim kode.
   * @param {String} opts.code kode yang diketik owner.
   * @returns {{ ok: Boolean, reason: String, action?: String, pluginKey?: String, extra?: * }}
   *   ok=false kalau: tidak ada permintaan, kedaluwarsa, kode salah
   *   (3x salah -> permintaan hangus), atau sudah dipakai.
   *   ok=true SEKALI SAJA: permintaan langsung dihapus (tidak bisa dipakai ulang).
   */
  function verifyConfirmation({ ownerJid, code } = {}) {
    const jid = normalizeJid(ownerJid)
    const rec = pending.get(jid)
    if (!rec) return { ok: false, reason: 'tidak ada konfirmasi yang menunggu' }
    if (now() > rec.expiresAt) {
      pending.delete(jid)
      return { ok: false, reason: 'kode kedaluwarsa' }
    }
    const given = String(code == null ? '' : code).trim()
    // Bandingkan panjang dulu supaya timingSafeEqual tidak throw.
    const a = Buffer.from(rec.code)
    const b = Buffer.from(given)
    let match = false
    if (a.length === b.length) {
      try { match = crypto.timingSafeEqual(a, b) } catch (_) { match = false }
    }
    if (!match) {
      rec.attempts += 1
      if (rec.attempts >= MAX_ATTEMPTS) {
        pending.delete(jid)
        return { ok: false, reason: 'kode salah 3 kali, konfirmasi dibatalkan' }
      }
      return { ok: false, reason: 'kode salah' }
    }
    pending.delete(jid)
    return { ok: true, reason: '', action: rec.action, pluginKey: rec.pluginKey, extra: rec.extra }
  }

  function clearConfirmation(ownerJid) {
    return pending.delete(normalizeJid(ownerJid))
  }

  return {
    requestConfirmation,
    verifyConfirmation,
    peekConfirmation,
    clearConfirmation,
    get _size() { return pending.size },
  }
}

// Singleton default untuk handler.js (jam + acak nyata).
const defaultTwoStep = createTwoStep()

module.exports = {
  createTwoStep,
  requestConfirmation: defaultTwoStep.requestConfirmation,
  verifyConfirmation: defaultTwoStep.verifyConfirmation,
  peekConfirmation: defaultTwoStep.peekConfirmation,
  clearConfirmation: defaultTwoStep.clearConfirmation,
  CONFIRM_TTL_MS,
  CODE_LENGTH,
  MAX_ATTEMPTS,
}
