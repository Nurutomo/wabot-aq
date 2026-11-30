'use strict'
/**
 * lib/secret-check.js — Pemeriksa rahasia saat start (Fitur C7).
 *
 * Dijalankan main.js sebelum connect. Memperingatkan (TIDAK memblokir)
 * kalau:
 *   1. config.js / .env berisi pola nomor asli (62 + 9-12 digit) DAN
 *      berkas itu ter-track git (git ls-files) — nomor yang ter-commit
 *      bisa bocor ke publik.
 *   2. wa-auth/ TIDAK ada di .gitignore — sesi WhatsApp bisa ikut ter-commit.
 *   3. .env ada DAN ter-track git (file env tidak boleh ter-commit).
 *
 * Nomor TIDAK PERNAH ditampilkan utuh: hanya bentuk tersamar
 * (4 digit pertama + '…xxxx'). Placeholder 628xxxxxxxxxx dan contoh
 * 6281234567890 TIDAK dianggap nomor asli.
 *
 * Murni + injectable (readFile, isTracked, readGitignore) untuk tes.
 * Default isTracked memakai `git ls-files` di rootDir; gagal git ->
 * dianggap tidak ter-track (fail-open untuk peringatan, bukan crash).
 */

const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

// Nomor Indonesia: 62 diikuti 9-12 digit (total 11-14 digit).
const PHONE_PATTERN = /62\d{9,12}/g
const PLACEHOLDER = '628xxxxxxxxxx'
const EXAMPLE_NUMBER = '6281234567890'

/** Samarkan nomor: 4 digit pertama + '…xxxx'. */
function maskNumber(digits) {
  const d = String(digits || '').replace(/[^0-9]/g, '')
  if (d.length <= 4) return '…xxxx'
  return d.slice(0, 4) + '…xxxx'
}

function isRealNumber(match) {
  return match !== PLACEHOLDER && match !== EXAMPLE_NUMBER
}

/** Daftar nomor asli (unik) di dalam teks.
 *
 * Selain pola mentah, teks juga dipindai dalam bentuk NORMALISASI
 * (spasi/dash/titik/kurung/plus dibuang) supaya nomor berformat seperti
 * '+62 812-3456-7890' atau '(+62) 812.3456.7890' ikut terdeteksi.
 * (Audit round 2: nomor berformat sempat lolos karena pola hanya cocok
 *  digit berurutan.) Pengecualian placeholder/contoh tetap berlaku
 *  setelah normalisasi (keduanya tidak mengandung pemisah).
 */
function findRealNumbers(text) {
  const found = new Set()
  const s = String(text || '')
  for (const m of s.match(PHONE_PATTERN) || []) {
    if (isRealNumber(m)) found.add(m)
  }
  const normalized = s.replace(/[+\s().-]/g, '')
  for (const m of normalized.match(PHONE_PATTERN) || []) {
    if (isRealNumber(m)) found.add(m)
  }
  return [...found]
}

/** isTracked default: cek `git ls-files` sekali, cache hasilnya. */
function defaultIsTracked(rootDir) {
  let tracked = null
  try {
    const out = execFileSync('git', ['ls-files'], { cwd: rootDir, timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] })
    tracked = new Set(String(out).split('\n').map((s) => s.trim()).filter(Boolean))
  } catch (_) {
    tracked = new Set()
  }
  return (rel) => tracked.has(rel)
}

/**
 * @param {Object} [opts]
 * @param {String} [opts.rootDir] folder root bot (default: folder di atas lib/).
 * @param {Function} [opts.readFile] (absPath) -> string|null; default fs.readFileSync.
 * @param {Function} [opts.isTracked] (relPath) -> Boolean; default git ls-files.
 * @param {Function} [opts.readGitignore] () -> string; default baca .gitignore.
 * @returns {{ warnings: { file: String, issue: String, masked: String }[] }}
 */
function checkSecrets({ rootDir, readFile, isTracked, readGitignore } = {}) {
  const root = rootDir || path.join(__dirname, '..')
  const read = typeof readFile === 'function'
    ? readFile
    : (abs) => { try { return fs.readFileSync(abs, 'utf8') } catch (_) { return null } }
  const tracked = typeof isTracked === 'function' ? isTracked : defaultIsTracked(root)
  const readIgnore = typeof readGitignore === 'function'
    ? readGitignore
    : () => { try { return fs.readFileSync(path.join(root, '.gitignore'), 'utf8') } catch (_) { return '' } }

  const warnings = []

  for (const rel of ['config.js', '.env']) {
    const content = read(path.join(root, rel))
    if (content == null) continue
    const numbers = findRealNumbers(content)
    if (!numbers.length) continue
    if (rel === '.env' && tracked(rel)) {
      warnings.push({ file: rel, issue: 'file .env ter-track git (file env tidak boleh di-commit)', masked: numbers.map(maskNumber).join(', ') })
    } else if (tracked(rel)) {
      warnings.push({ file: rel, issue: 'berisi nomor asli dan ter-track git (bisa bocor kalau di-commit/push)', masked: numbers.map(maskNumber).join(', ') })
    }
  }

  const gitignore = readIgnore() || ''
  const hasWaAuth = gitignore.split('\n').some((line) => line.trim() === 'wa-auth/' || line.trim() === 'wa-auth')
  if (!hasWaAuth) {
    warnings.push({ file: '.gitignore', issue: 'wa-auth/ tidak ada di .gitignore (sesi WhatsApp bisa ikut ter-commit)', masked: '' })
  }

  return { warnings }
}

/** Format satu warning jadi satu baris log (tersamar). */
function formatWarning(w) {
  return '[secret-check] ' + w.file + ': ' + w.issue + (w.masked ? ' (' + w.masked + ')' : '')
}

module.exports = { checkSecrets, formatWarning, maskNumber, findRealNumbers, PHONE_PATTERN, PLACEHOLDER, EXAMPLE_NUMBER }
