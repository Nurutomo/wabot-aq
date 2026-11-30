/**
 * Kebijakan restart otomatis supervisor (index.js) setelah child crash.
 *
 * Logika murni/testable: tidak ada spawn, timer, atau I/O di sini.
 * index.js hanya memanggil policy ini dan menjadwalkan restart
 * (setTimeout) sesuai keputusan yang dikembalikan.
 *
 * Parameter default (alasan di tiap opsi):
 * - maxAttempts 5: 5 crash berurutan hampir pasti bukan gangguan sesaat
 *   (kode rusak / config salah / kredensial mati). Setelah itu supervisor
 *   BERHENTI mencoba supaya tidak loop tanpa henti; operator (atau
 *   systemd/nodemon) yang memulai ulang secara sadar.
 * - baseDelayMs 1000: cukup cepat pulih dari gangguan sesaat (mis. putus
 *   koneksi WA), cukup lambat untuk tidak menghantam CPU dalam loop crash.
 * - maxDelayMs 60000: backoff eksponensial 1, 2, 4, 8, 16, 32, lalu mentok
 *   60 detik — di atas itu bot praktis sudah down, dan penantian lebih lama
 *   tidak menambah peluang pulih.
 * - stableMs 60000: child yang hidup 60 detik tanpa crash dianggap sehat
 *   (Baileys sempat connect + melayani pesan); crash berikutnya dihitung
 *   dari nol lagi, bukan kelanjutan rentetan lama.
 */

/**
 * Delay backoff eksponensial untuk percobaan ke-`attempt` (1-based).
 *
 * @param {Number} attempt nomor percobaan restart (1 = crash pertama)
 * @param {Object} [options]
 * @param {Number} [options.baseDelayMs=1000] delay percobaan pertama
 * @param {Number} [options.maxDelayMs=60000] batas atas delay
 * @returns {Number} delay dalam ms (0 bila attempt < 1)
 */
function nextDelay(attempt, { baseDelayMs = 1000, maxDelayMs = 60000 } = {}) {
  if (!Number.isFinite(attempt) || attempt < 1) return 0
  const base = Math.max(1, Number(baseDelayMs) || 1)
  const max = Math.max(1, Number(maxDelayMs) || 1)
  return Math.min(base * 2 ** (attempt - 1), max)
}

/**
 * Factory kebijakan restart.
 *
 * @param {Object} [options]
 * @param {Number} [options.maxAttempts=5] crash berurutan maksimum sebelum berhenti
 * @param {Number} [options.baseDelayMs=1000] delay restart pertama
 * @param {Number} [options.maxDelayMs=60000] batas atas delay backoff
 * @param {Number} [options.stableMs=60000] lama child harus hidup agar counter reset
 * @param {Function} [options.now] sumber waktu (ms), default `Date.now`
 * @returns {Object} `recordStart`, `recordStable`, `recordCrash`, `recordExit`, `reset`, dan properti `attempts`
 */
function createRestartPolicy({
  maxAttempts = 5,
  baseDelayMs = 1000,
  maxDelayMs = 60000,
  stableMs = 60000,
  now = Date.now
} = {}) {
  const max = Math.max(1, Number(maxAttempts) || 1)
  let attempts = 0
  let startedAt = null

  /**
   * Catat child baru saja di-spawn.
   * @param {Number} [at] waktu start (ms), default `now()`
   */
  function recordStart(at = now()) {
    startedAt = at
  }

  /**
   * Bila child sudah hidup >= stableMs sejak start terakhir, reset counter.
   * @param {Number} [at] waktu pengecekan (ms), default `now()`
   * @returns {Boolean} true bila counter di-reset
   */
  function recordStable(at = now()) {
    if (startedAt === null) return false
    if (at - startedAt < stableMs) return false
    attempts = 0
    return true
  }

  /**
   * Catat satu crash (exit code != 0).
   * @param {Number} [at] waktu crash (ms), default `now()`
   * @returns {{ shouldRestart: Boolean, delayMs: Number, attempt: Number, reason: String }}
   */
  function recordCrash(at = now()) {
    recordStable(at)
    attempts++
    if (attempts > max) {
      return { shouldRestart: false, delayMs: 0, attempt: attempts, reason: 'max-attempts' }
    }
    return {
      shouldRestart: true,
      delayMs: nextDelay(attempts, { baseDelayMs, maxDelayMs }),
      attempt: attempts,
      reason: 'crash'
    }
  }

  /**
   * Catat child exit dan putuskan apakah restart.
   * Exit code 0 = berhenti normal, BUKAN crash -> jangan restart.
   * @param {Number} code exit code child
   * @param {Number} [at] waktu exit (ms), default `now()`
   * @returns {{ shouldRestart: Boolean, delayMs: Number, attempt: Number, reason: String }}
   */
  function recordExit(code, at = now()) {
    if (code === 0) {
      attempts = 0
      return { shouldRestart: false, delayMs: 0, attempt: 0, reason: 'clean-exit' }
    }
    return recordCrash(at)
  }

  /** Reset counter dan waktu start (mis. restart manual via IPC 'reset'). */
  function reset() {
    attempts = 0
    startedAt = null
  }

  return {
    recordStart,
    recordStable,
    recordCrash,
    recordExit,
    reset,
    get attempts() { return attempts }
  }
}

module.exports = { nextDelay, createRestartPolicy }
