'use strict'

/**
 * lib/update-check.js — Pemberitahuan versi terbaru (Fitur A).
 *
 * Modul ini HANYA melakukan request GET ke GitHub Releases untuk membaca
 * `tag_name` versi terbaru. TIDAK mengirim data apa pun tentang pengguna:
 * tidak ada nomor telepon, JID, ID chat, isi pesan, token, atau key.
 * Tidak ada auth, tidak ada body, tidak ada query pelacak.
 *
 * Modul ini TIDAK punya efek samping saat di-require: pengecekan baru
 * jalan kalau `startUpdateCheck()` dipanggil (wiring ada di main.js,
 * dikerjakan agen lain). Default-nya MATI (opt-in).
 *
 * Kalau GitHub tidak terjangkau / offline / timeout, semua fungsi gagal
 * diam-diam: `checkForUpdate()` mengembalikan `{ error }`, tidak pernah
 * throw, dan bot tidak boleh crash karenanya.
 *
 * CommonJS, Node v22, tanpa dependensi baru (pakai `fetch` global).
 */

const DEFAULT_REPO = 'Azaelve/wabot-aq'
const DEFAULT_TIMEOUT_MS = 5000
const DEFAULT_INTERVAL_MS = 24 * 60 * 60 * 1000 // 24 jam

/** Ambil versi dari package.json kalau tersedia (fallback '0.0.0'). */
function defaultCurrentVersion() {
  try {
    const pkg = require('../package.json')
    if (pkg && typeof pkg.version === 'string' && pkg.version.trim()) {
      return pkg.version.trim()
    }
  } catch (e) {
    // package.json tidak terbaca: pakai fallback di bawah.
  }
  return '0.0.0'
}

/**
 * Urai string versi jadi { core: [n, n, n], pre: string[] | null }.
 * Toleran terhadap awalan 'v'/'V' dan metadata build '+...'.
 * Segmen inti yang tidak ada / bukan angka dianggap 0.
 */
function parseVersion(v) {
  let s = String(v == null ? '' : v).trim()
  if (s[0] === 'v' || s[0] === 'V') s = s.slice(1)
  // Buang metadata build (+...) — tidak berpengaruh ke urutan versi.
  const plusIdx = s.indexOf('+')
  if (plusIdx !== -1) s = s.slice(0, plusIdx)
  // Pisah prerelease di '-' pertama.
  let pre = null
  const dashIdx = s.indexOf('-')
  if (dashIdx !== -1) {
    pre = s.slice(dashIdx + 1).split('.').filter(Boolean)
    s = s.slice(0, dashIdx)
  }
  const core = s.split('.').map((part) => {
    const n = parseInt(part, 10)
    return Number.isFinite(n) && n >= 0 ? n : 0
  })
  while (core.length < 3) core.push(0)
  return { core: core.slice(0, 3), pre }
}

/** Bandingkan dua identifier prerelease semver. */
function comparePreIdentifiers(a, b) {
  const len = Math.max(a.length, b.length)
  for (let i = 0; i < len; i++) {
    if (i >= a.length) return -1 // a lebih pendek -> lebih kecil
    if (i >= b.length) return 1 // b lebih pendek -> lebih kecil
    const x = a[i]
    const y = b[i]
    if (x === y) continue
    const nx = /^\d+$/.test(x) ? parseInt(x, 10) : null
    const ny = /^\d+$/.test(y) ? parseInt(y, 10) : null
    if (nx !== null && ny !== null) return nx < ny ? -1 : 1
    if (nx !== null) return -1 // angka < alfanumerik
    if (ny !== null) return 1
    return x < y ? -1 : 1
  }
  return 0
}

/**
 * Bandingkan dua versi semver.
 * @param {String} a versi pertama (boleh berawalan 'v', boleh prerelease).
 * @param {String} b versi kedua.
 * @returns {-1|0|1} -1 kalau a < b, 0 kalau sama, 1 kalau a > b.
 */
function compareVersions(a, b) {
  const va = parseVersion(a)
  const vb = parseVersion(b)
  for (let i = 0; i < 3; i++) {
    if (va.core[i] < vb.core[i]) return -1
    if (va.core[i] > vb.core[i]) return 1
  }
  // Inti sama: versi rilis > prerelease.
  if (va.pre === null && vb.pre === null) return 0
  if (va.pre === null) return 1
  if (vb.pre === null) return -1
  return comparePreIdentifiers(va.pre, vb.pre)
}

/**
 * Cek versi terbaru di GitHub Releases (GET saja, tanpa auth).
 * TIDAK PERNAH throw — semua kegagalan dikembalikan sebagai `{ error }`.
 * @param {Object} [opts]
 * @param {Function} [opts.fetch] implementasi fetch (injectable untuk tes;
 *   default: fetch global). Dipanggil sebagai fetch(url, { headers, signal }).
 * @param {String} [opts.currentVersion] versi bot saat ini
 *   (default: versi di package.json).
 * @param {String} [opts.repo] 'owner/nama-repo' (default: 'Azaelve/wabot-aq').
 * @param {Number} [opts.timeoutMs] batas tunggu (default: 5000).
 * @returns {Promise<{current:String, latest:String, outdated:Boolean,
 *   checkedAt:String}|{error:String}>}
 */
async function checkForUpdate(opts) {
  const o = opts || {}
  const current = typeof o.currentVersion === 'string' && o.currentVersion.trim()
    ? o.currentVersion.trim()
    : defaultCurrentVersion()
  const repo = typeof o.repo === 'string' && o.repo.trim() ? o.repo.trim() : DEFAULT_REPO
  const timeoutMs = typeof o.timeoutMs === 'number' && o.timeoutMs > 0 ? o.timeoutMs : DEFAULT_TIMEOUT_MS
  const fetchFn = typeof o.fetch === 'function'
    ? o.fetch
    : (typeof globalThis.fetch === 'function' ? globalThis.fetch : null)

  if (!fetchFn) return { error: 'fetch tidak tersedia di runtime ini' }

  const parts = repo.split('/')
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { error: 'nama repo tidak valid: ' + repo }
  }
  const url = 'https://api.github.com/repos/'
    + encodeURIComponent(parts[0]) + '/' + encodeURIComponent(parts[1])
    + '/releases/latest'

  let timer = null
  let controller = null
  try {
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController()
      timer = setTimeout(() => { try { controller.abort() } catch (e) { /* abaikan */ } }, timeoutMs)
    }
    const fetchPromise = fetchFn(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'wabot-aq-update-check',
      },
      signal: controller ? controller.signal : undefined,
    })
    // Race dengan timeout supaya tetap berhenti walau fetch mengabaikan signal.
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('timeout setelah ' + timeoutMs + ' ms')), timeoutMs)
    })
    const res = await Promise.race([fetchPromise, timeoutPromise])
    if (!res || typeof res.ok !== 'boolean' || !res.ok) {
      const status = res && res.status ? res.status : 'tidak diketahui'
      return { error: 'GitHub mengembalikan status ' + status }
    }
    const data = await res.json()
    if (!data || typeof data.tag_name !== 'string' || !data.tag_name.trim()) {
      return { error: 'respons GitHub tidak berisi tag_name' }
    }
    let latest = data.tag_name.trim()
    if (latest[0] === 'v' || latest[0] === 'V') latest = latest.slice(1)
    return {
      current,
      latest,
      outdated: compareVersions(current, latest) < 0,
      checkedAt: new Date().toISOString(),
    }
  } catch (e) {
    return { error: e && e.message ? String(e.message) : 'gagal memeriksa update' }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/**
 * Format pesan peringatan versi untuk user (string PERSIS, jangan diubah
 * tanpa mengubah tes — dipakai juga di pesan error handler.js).
 * @param {String} current versi bot saat ini.
 * @param {String} latest versi terbaru di GitHub.
 * @returns {String} 'Versi kamu X, terbaru Y. Update dulu sebelum lapor.'
 */
function formatUpdateNotice(current, latest) {
  return 'Versi kamu ' + String(current) + ', terbaru ' + String(latest)
    + '. Update dulu sebelum lapor.'
}

/**
 * Jalankan pengecekan berkala: sekali saat start, lalu tiap interval.
 * TIDAK PERNAH throw dan TIDAK PERNAH crash bot: semua error ditelan.
 * @param {Object} [opts]
 * @param {Number} [opts.intervalMs] jeda antar cek (default: 24 jam).
 * @param {Function} [opts.onOutdated] dipanggil dengan hasil checkForUpdate
 *   HANYA kalau outdated === true.
 * @param {String} [opts.currentVersion] versi bot saat ini
 *   (default: versi di package.json).
 * @param {String} [opts.repo] 'owner/nama-repo' (default: 'Azaelve/wabot-aq').
 * @param {Function} [opts.fetch] override fetch (untuk tes saja).
 * @returns {Function} fungsi stop() — menghentikan interval. Timer di-unref
 *   supaya tidak menahan proses keluar.
 */
function startUpdateCheck(opts) {
  const o = opts || {}
  const intervalMs = typeof o.intervalMs === 'number' && o.intervalMs > 0
    ? o.intervalMs
    : DEFAULT_INTERVAL_MS
  const onOutdated = typeof o.onOutdated === 'function' ? o.onOutdated : null
  let stopped = false

  async function runCheck() {
    let result
    try {
      result = await checkForUpdate({
        fetch: o.fetch,
        currentVersion: o.currentVersion,
        repo: o.repo,
        timeoutMs: o.timeoutMs,
      })
    } catch (e) {
      result = { error: e && e.message ? String(e.message) : 'gagal memeriksa update' }
    }
    if (stopped) return
    if (result && result.outdated && onOutdated) {
      try {
        onOutdated(result)
      } catch (e) {
        // Callback user tidak boleh mematikan bot.
      }
    }
  }

  // Sekali saat start (async, jangan blokir startup).
  runCheck().catch(() => { /* checkForUpdate tidak throw; jaga-jaga saja */ })
  const timer = setInterval(() => { runCheck().catch(() => {}) }, intervalMs)
  if (timer && typeof timer.unref === 'function') timer.unref()

  return function stop() {
    stopped = true
    clearInterval(timer)
  }
}

module.exports = {
  compareVersions,
  checkForUpdate,
  formatUpdateNotice,
  startUpdateCheck,
  DEFAULT_REPO,
  DEFAULT_TIMEOUT_MS,
  DEFAULT_INTERVAL_MS,
}
