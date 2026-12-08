/**
 * lib/progress-bar.js — Progress bar startup bot (gimmick, tapi jujur).
 *
 * Menampilkan progres 5 tahap nyata saat bot mulai:
 *   1. Pre-flight check | 2. Memuat plugin | 3. API lokal
 *   4. Menghubungkan WA | 5. Siap
 *
 * Aturan:
 * - Bar HANYA tampil di terminal interaktif (stdout.isTTY). Di systemd
 *   service (bukan TTY) setiap tahap cukup dicetak sebagai SATU baris log
 *   biasa, supaya log service tidak berantakan.
 * - Bar TIDAK PERNAH jalan sendiri pakai timer/interval. Bar hanya maju
 *   saat pemanggil memanggil advance()/finish() — artinya satu tahap
 *   benar-benar selesai. Tanpa tahap selesai, bar tidak bergerak.
 * - Semua operasi bar dilindungi try/catch. Kalau terminal aneh atau
 *   stdout tertutup, bar mati diam-diam (fallback ke log biasa) dan
 *   TIDAK PERNAH throw — bar tidak boleh merusak proses start.
 * - Ringan: tidak ada interval/timer yang berjalan terus.
 *
 * API (sesuai saran tugas):
 *   createProgressBar({ total, enabled, stream }) -> { advance, update, finish, log }
 *   - total: jumlah tahap (default 5).
 *   - enabled: default = stream.isTTY (default stream = process.stdout).
 *   - stream: tujuan tulis (default process.stdout; di tes bisa stream palsu).
 *   - advance(label): satu tahap selesai -> bar maju 1 langkah.
 *   - update(label): ganti label tahap berjalan TANPA memajukan bar
 *     (untuk sub-langkah, mis. onProgress preflight).
 *   - finish(label): tahap terakhir ("Siap") + baris penutup.
 *   - log(line): cetak satu baris log tanpa merusak bar (di TTY baris bar
 *     dibersihkan dulu, lalu bar digambar ulang).
 *
 * CommonJS, Node v22. Tanpa dependensi.
 */
'use strict'

const BAR_WIDTH = 20

/**
 * @param {Object} [options]
 * @param {Number} [options.total=5] jumlah tahap.
 * @param {Boolean} [options.enabled] paksa tampil/sembunyi; default = stream.isTTY.
 * @param {Object} [options.stream=process.stdout] stream tulis (harus punya write()).
 * @returns {{done:Number,total:Number,enabled:Boolean,advance:Function,update:Function,finish:Function,log:Function}}
 */
function createProgressBar(options) {
  const o = options || {}
  const total = Math.max(1, Number(o.total) || 5)
  const stream = o.stream || process.stdout
  const enabled = typeof o.enabled === 'boolean'
    ? o.enabled
    : !!(stream && stream.isTTY)

  let done = 0
  let label = ''
  let finished = false
  let broken = false

  function safeWrite(s) {
    try {
      stream.write(s)
    } catch (e) {
      broken = true
    }
  }

  function plainLog(line) {
    try {
      console.log(line)
    } catch (e) {
      // console.log pun bisa gagal (stdout tertutup): telan, jangan throw.
    }
  }

  function barText() {
    const filled = Math.round((done / total) * BAR_WIDTH)
    return '[' + '█'.repeat(filled) + '░'.repeat(BAR_WIDTH - filled) + ']'
  }

  /** Gambar ulang bar di baris yang sama (TTY saja). */
  function render() {
    if (!enabled || broken || finished) return
    try {
      safeWrite('\r\x1b[2K\x1b[32m' + barText() + '\x1b[0m \x1b[36m' + done + '/' + total + '\x1b[0m ' + label)
    } catch (e) {
      broken = true
    }
  }

  return {
    get done() { return done },
    get total() { return total },
    get enabled() { return enabled && !broken },

    /** Satu tahap selesai: bar maju 1 langkah (maks. total). */
    advance(stageLabel) {
      try {
        if (finished) return
        if (done < total) done += 1
        if (stageLabel) label = stageLabel
        if (!enabled || broken) {
          plainLog('[' + done + '/' + total + '] ' + label + ' — selesai')
        } else {
          render()
        }
      } catch (e) {
        broken = true
      }
    },

    /** Ganti label tahap berjalan tanpa memajukan bar (sub-langkah). */
    update(stageLabel) {
      try {
        if (finished) return
        if (stageLabel) label = stageLabel
        if (enabled && !broken) render()
      } catch (e) {
        broken = true
      }
    },

    /** Tahap terakhir: bar penuh + baris "Siap". */
    finish(finalLabel) {
      try {
        if (finished) return
        finished = true
        done = total
        if (finalLabel) label = finalLabel
        if (!enabled || broken) {
          plainLog('[' + total + '/' + total + '] ' + label)
        } else {
          safeWrite('\r\x1b[2K✅ ' + label + ' (' + done + '/' + total + ' tahap selesai)\n')
        }
      } catch (e) {
        // Tidak boleh throw.
      }
    },

    /** Cetak satu baris log; di TTY bar dibersihkan dulu lalu digambar ulang. */
    log(line) {
      try {
        const text = String(line)
        if (enabled && !broken && !finished) {
          safeWrite('\r\x1b[2K')
          safeWrite(text + '\n')
          render()
        } else {
          plainLog(text)
        }
      } catch (e) {
        // Tidak boleh throw.
      }
    },
  }
}

module.exports = { createProgressBar }
