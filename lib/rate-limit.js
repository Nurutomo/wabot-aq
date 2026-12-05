'use strict'
/**
 * lib/rate-limit.js — Rate limit global di atas lib/cooldown.js (Fitur C5).
 *
 * Batas default: 20 perintah/menit/pengirim, 60 perintah/menit/chat.
 * Dibangun di atas createCooldown yang sudah ada (jendela hitung), bukan
 * tulis ulang. Penalti BERTAHAP per pengirim yang melanggar:
 *   pelanggaran 1 -> peringatan + blok 60 detik
 *   pelanggaran 2 -> blok 3 menit
 *   pelanggaran 3+ -> blok 10 menit (maksimal), lalu reset.
 * Setelah blok kedaluwarsa, hitungan pelanggaran direset (kesempatan baru).
 *
 * Owner TIDAK PERNAH diblokir (selalu lolos). Batas per chat melindungi
 * grup dari banjir perintah; batas per pengirim melindungi dari spammer.
 * State hanya di memori; jam bisa disuntik untuk tes.
 */

const { createCooldown } = require('./cooldown')

const DEFAULT_SENDER_PER_MIN = 20
const DEFAULT_CHAT_PER_MIN = 60
const WINDOW_MS = 60 * 1000
const BLOCK_STEPS_MS = [60 * 1000, 3 * 60 * 1000, 10 * 60 * 1000]
const MAX_BLOCK_MS = 10 * 60 * 1000
// Lembaran baru: 5 menit tanpa pelanggaran -> hitungan pelanggaran direset.
// (Blok yang kedaluwarsa SAJA tidak mereset — kalau tidak, tangga penalti
// tidak pernah naik karena tiap pelanggaran baru mulai dari 1 lagi.)
const RESET_AFTER_MS = 5 * 60 * 1000

/**
 * @param {Object} [options]
 * @param {Number} [options.perSenderPerMin] batas perintah/menit/pengirim (default 20).
 * @param {Number} [options.perChatPerMin] batas perintah/menit/chat (default 60).
 * @param {Function} [options.now] sumber waktu (ms), default Date.now.
 * @returns {{ check, reset, clear }}
 */
function createRateLimiter({ perSenderPerMin = DEFAULT_SENDER_PER_MIN, perChatPerMin = DEFAULT_CHAT_PER_MIN, now = Date.now } = {}) {
  const senderLimit = Math.max(1, Number(perSenderPerMin) || DEFAULT_SENDER_PER_MIN)
  const chatLimit = Math.max(1, Number(perChatPerMin) || DEFAULT_CHAT_PER_MIN)
  const senderCooldown = createCooldown({ now })
  const chatCooldown = createCooldown({ now })
  // senderKey -> { violations: Number, blockUntil: Number, lastViolationAt: Number }
  const penalties = new Map()
  // [Audit 2026-12-05] Penalty per pengirim dulu tidak pernah dibuang. Entri
  // yang bloknya sudah lewat lebih dari 1 jam tidak berguna lagi, jadi dibuang
  // saat map membesar (bot 24/7 dengan banyak pengirim unik).
  const PENALTY_TTL_MS = 60 * 60 * 1000
  const PENALTY_SWEEP_THRESHOLD = 5000
  function sweepPenalties(time) {
    for (const [key, pen] of penalties) {
      if (time > pen.blockUntil && time - (pen.lastViolationAt || 0) > PENALTY_TTL_MS) penalties.delete(key)
    }
    return penalties.size
  }

  function blockMsFor(violations) {
    const idx = Math.min(Math.max(0, violations - 1), BLOCK_STEPS_MS.length - 1)
    return Math.min(BLOCK_STEPS_MS[idx], MAX_BLOCK_MS)
  }

  /**
   * Periksa satu perintah.
   * @param {Object} opts
   * @param {String} opts.sender JID pengirim.
   * @param {String} opts.chat ID chat.
   * @param {Boolean} [opts.isOwner] owner selalu lolos.
   * @returns {{ allowed: Boolean, action: 'allow'|'warn'|'block', reason: String,
   *   retryAfterMs: Number, violations: Number }}
   *   action 'warn' = pelanggaran pertama: perintah ini ditolak + peringatan,
   *   blok singkat dimulai. 'block' = masih dalam masa blok.
   */
  function check({ sender, chat, isOwner } = {}) {
    if (isOwner) return { allowed: true, action: 'allow', reason: '', retryAfterMs: 0, violations: 0 }
    const time = now()
    if (penalties.size > PENALTY_SWEEP_THRESHOLD) sweepPenalties(time)
    const senderKey = String(sender || 'unknown')
    const chatKey = String(chat || 'unknown')

    const pen = penalties.get(senderKey)
    if (pen && time < pen.blockUntil) {
      return {
        allowed: false,
        action: 'block',
        reason: 'terlalu banyak perintah, tunggu sebentar',
        retryAfterMs: pen.blockUntil - time,
        violations: pen.violations,
      }
    }
    // Blok habis + sudah lama tidak melanggar -> lembaran baru (hapus catatan).
    // Kalau melanggar lagi tidak lama setelah blok habis, tangga tetap naik.
    if (pen && time >= pen.blockUntil && time - pen.lastViolationAt >= RESET_AFTER_MS) {
      penalties.delete(senderKey)
    }

    const perSender = senderCooldown.hit('sender:' + senderKey, { windowMs: WINDOW_MS, limit: senderLimit })
    if (!perSender.allowed) {
      const prev = penalties.get(senderKey)
      const violations = (prev && time - prev.lastViolationAt < RESET_AFTER_MS) ? prev.violations + 1 : 1
      const blockMs = blockMsFor(violations)
      penalties.set(senderKey, { violations, blockUntil: time + blockMs, lastViolationAt: time })
      return {
        allowed: false,
        action: violations === 1 ? 'warn' : 'block',
        reason: 'terlalu banyak perintah (' + perSender.count + ' dalam 1 menit)',
        retryAfterMs: blockMs,
        violations,
      }
    }

    const perChat = chatCooldown.hit('chat:' + chatKey, { windowMs: WINDOW_MS, limit: chatLimit })
    if (!perChat.allowed) {
      return {
        allowed: false,
        action: 'block',
        reason: 'chat ini terlalu banyak perintah (' + perChat.count + ' dalam 1 menit)',
        retryAfterMs: perChat.remainingMs,
        violations: pen ? pen.violations : 0,
      }
    }

    return { allowed: true, action: 'allow', reason: '', retryAfterMs: 0, violations: pen ? pen.violations : 0 }
  }

  function reset(key) {
    penalties.delete(String(key))
    senderCooldown.reset('sender:' + String(key))
  }

  function clear() {
    penalties.clear()
    senderCooldown.clear()
    chatCooldown.clear()
  }

  return { check, reset, clear }
}

// Singleton default untuk handler.js (batas default, jam nyata).
const rateLimiter = createRateLimiter()

module.exports = {
  createRateLimiter,
  rateLimiter,
  DEFAULT_SENDER_PER_MIN,
  DEFAULT_CHAT_PER_MIN,
  WINDOW_MS,
  MAX_BLOCK_MS,
  RESET_AFTER_MS,
}
