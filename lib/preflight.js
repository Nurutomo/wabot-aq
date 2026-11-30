'use strict'
/**
 * lib/preflight.js — Pemeriksaan sebelum bot dijalankan (pre-flight).
 *
 * Mengecek, dalam Bahasa Indonesia yang sederhana:
 *   1. Plugin — tiap file .js di plugins/ dan plugins-foreign/ dicek
 *      sintaksnya (node --check). Plugin lokal juga dicoba dimuat
 *      (require) untuk menangkap error load. Plugin asing HANYA dicek
 *      sintaksnya, TIDAK pernah di-require (kode asing tidak boleh
 *      dijalankan).
 *   2. Modul — folder node_modules ada + dependensi utama bisa di-resolve.
 *   3. File wajib — config.js, index.js, main.js, handler.js,
 *      lib/plugin-loader.js, lib/exif.json, package.json harus ada.
 *      database.json dan wa-auth/ BOLEH tidak ada (dibuat otomatis).
 *
 * ok=false kalau ada status 'error'. 'warn' untuk hal non-kritis
 * (plugin asing gagal sintaks, file opsional belum ada).
 *
 * Pengecekan berjalan berurutan (satu proses node --check dalam satu
 * waktu) supaya tidak spawn ribuan proses sekaligus. Tiap file dibatasi
 * timeout-nya; error selalu ditangkap, tidak pernah throw ke pemanggil
 * untuk masalah per-file.
 *
 * Progres NYATA (bukan animasi waktu): runPreflight(rootDir, onProgress)
 * memanggil onProgress({stage, done, total, label}) setiap selesai
 * memeriksa satu unit (satu plugin / satu modul / satu file). Callback
 * bersifat opsional dan tidak boleh throw — error di callback diabaikan.
 * Tanpa callback, hasil return sama persis.
 */

const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')
const { paint } = require('./colors')

const SKIP_DIRS = new Set(['node_modules', '.git', 'tmp', 'session'])
const REQUIRED_MODULES = ['baileys', 'axios', 'cheerio', 'lowdb', 'qrcode-terminal', 'yargs']
const REQUIRED_FILES = ['config.js', 'index.js', 'main.js', 'handler.js', 'lib/plugin-loader.js', 'lib/exif.json', 'package.json']
const OPTIONAL_ITEMS = [
  { rel: 'database.json', label: 'database.json' },
  { rel: 'wa-auth', label: 'wa-auth/' }
]
const CHECK_TIMEOUT_MS = 15000

function firstLine (text, maxLen = 200) {
  const line = String(text || '').split('\n').map((s) => s.trim()).filter(Boolean)[0] || 'Error tidak diketahui.'
  return line.length > maxLen ? line.slice(0, maxLen) + '…' : line
}

/** Kumpulkan semua file .js di bawah dir (rekursif), lewati SKIP_DIRS. */
function walkJs (dir, out, skipped) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch (_) {
    return
  }
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) {
        collectSkippedJs(full, skipped)
        continue
      }
      walkJs(full, out, skipped)
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      out.push(full)
    }
  }
}

/** File .js di bawah folder yang dilewati — dicatat sebagai skipped. */
function collectSkippedJs (dir, skipped) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch (_) {
    return
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) collectSkippedJs(full, skipped)
    else if (entry.isFile() && entry.name.endsWith('.js')) skipped.push(full)
  }
}

/** Cek sintaks satu file dengan `node --check`. */
function syntaxCheck (file) {
  try {
    execFileSync(process.execPath, ['--check', file], {
      timeout: CHECK_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'pipe']
    })
    return { ok: true }
  } catch (e) {
    const msg = (e.stderr && e.stderr.toString()) || e.message || ''
    return { ok: false, error: firstLine(msg) }
  }
}

/** Coba muat satu file plugin lokal (menangkap error load). */
function tryRequire (file) {
  try {
    const resolved = require.resolve(file)
    require(resolved)
    try { delete require.cache[resolved] } catch (_) { /* abaikan */ }
    return { ok: true }
  } catch (e) {
    return { ok: false, error: firstLine(e && e.message ? e.message : String(e)) }
  }
}

/** true kalau modul bisa di-resolve dari rootDir (tanpa me-require penuh). */
function resolveModule (rootDir, name) {
  const candidates = name === 'baileys' ? ['baileys', '@whiskeysockets/baileys'] : [name]
  for (const candidate of candidates) {
    try {
      require.resolve(candidate, { paths: [rootDir] })
      return true
    } catch (_) { /* coba kandidat berikutnya */ }
  }
  return false
}

/**
 * Jalankan semua cek.
 * @param {string} rootDir - folder root bot (tempat config.js, plugins/, dst.)
 * @param {function} [onProgress] - opsional, dipanggil ({stage, done, total, label})
 *   setiap satu unit selesai diperiksa. stage: 'plugin'|'modul'|'file'|'selesai'.
 * @returns {{ok:boolean, checks:Array, plugins:Object, modules:Object, files:Object}}
 */
function runPreflight (rootDir, onProgress) {
  const root = path.resolve(rootDir || process.cwd())
  const rel = (f) => path.relative(root, f).split(path.sep).join('/')
  const emit = (stage, done, total, label) => {
    if (typeof onProgress !== 'function') return
    try {
      onProgress({ stage, done, total, label })
    } catch (_) { /* callback tidak boleh merusak preflight */ }
  }

  const checks = []
  const failed = []
  const skipped = []
  const okFiles = []
  let pluginOk = 0

  // -- Kumpulkan plugin -----------------------------------------------------
  const localDir = path.join(root, 'plugins')
  const foreignDir = path.join(root, 'plugins-foreign')
  const localFiles = []
  const foreignFiles = []
  if (fs.existsSync(localDir)) walkJs(localDir, localFiles, skipped)
  if (fs.existsSync(foreignDir)) walkJs(foreignDir, foreignFiles, skipped)
  const allPlugins = [
    ...localFiles.map((file) => ({ file, foreign: false })),
    ...foreignFiles.map((file) => ({ file, foreign: true }))
  ]
  const totalUnits = allPlugins.length + REQUIRED_MODULES.length + REQUIRED_FILES.length + OPTIONAL_ITEMS.length
  let done = 0

  // -- Cek plugin (satu per satu, berurutan) --------------------------------
  for (const { file, foreign } of allPlugins) {
    const name = rel(file)
    const syn = syntaxCheck(file)
    done++
    emit('plugin', done, totalUnits, name)
    if (!syn.ok) {
      const status = foreign ? 'warn' : 'error'
      failed.push({ file: name, error: syn.error, foreign })
      checks.push({
        name: `Plugin ${name}`,
        status,
        detail: foreign
          ? `Gagal dicek (plugin asing, tidak kritis): ${syn.error}`
          : `Gagal dicek sintaks: ${syn.error}`
      })
      continue
    }
    if (!foreign) {
      const load = tryRequire(file)
      if (!load.ok) {
        failed.push({ file: name, error: load.error, foreign: false })
        checks.push({ name: `Plugin ${name}`, status: 'error', detail: `Gagal dimuat: ${load.error}` })
        continue
      }
    }
    pluginOk++
    okFiles.push(name)
  }
  checks.push({
    name: 'Plugin (ringkasan)',
    status: failed.some((f) => !f.foreign) ? 'error' : (failed.length ? 'warn' : 'ok'),
    detail: `${pluginOk}/${allPlugins.length} plugin lolos.` + (failed.length ? ` ${failed.length} bermasalah.` : '')
  })
  if (!fs.existsSync(localDir)) {
    checks.push({ name: 'Folder plugins', status: 'warn', detail: 'Folder plugins/ tidak ditemukan.' })
  }

  // -- Cek modul -------------------------------------------------------------
  const nodeModulesExists = fs.existsSync(path.join(root, 'node_modules'))
  const missingModules = []
  for (const mod of REQUIRED_MODULES) {
    const okMod = nodeModulesExists && resolveModule(root, mod)
    done++
    emit('modul', done, totalUnits, mod)
    if (!okMod) {
      missingModules.push(mod)
      checks.push({ name: `Modul ${mod}`, status: 'error', detail: 'Modul tidak ditemukan. Jalankan npm install.' })
    }
  }
  checks.push({
    name: 'Modul (ringkasan)',
    status: missingModules.length ? 'error' : 'ok',
    detail: missingModules.length
      ? `Modul kurang: ${missingModules.join(', ')}.`
      : `${REQUIRED_MODULES.length} modul utama ditemukan.`
  })

  // -- Cek file wajib ---------------------------------------------------------
  const missingFiles = []
  for (const f of REQUIRED_FILES) {
    const exists = fs.existsSync(path.join(root, f))
    done++
    emit('file', done, totalUnits, f)
    if (!exists) {
      missingFiles.push(f)
      checks.push({ name: `File ${f}`, status: 'error', detail: 'File wajib tidak ada.' })
    }
  }
  checks.push({
    name: 'File wajib (ringkasan)',
    status: missingFiles.length ? 'error' : 'ok',
    detail: missingFiles.length
      ? `File wajib kurang: ${missingFiles.join(', ')}.`
      : `${REQUIRED_FILES.length} file wajib ada.`
  })

  // -- Cek file opsional (warn saja, akan dibuat otomatis) --------------------
  const optionalMissing = []
  for (const item of OPTIONAL_ITEMS) {
    const exists = fs.existsSync(path.join(root, item.rel))
    done++
    emit('file', done, totalUnits, item.label)
    if (!exists) {
      optionalMissing.push(item.label)
      checks.push({ name: `File opsional ${item.label}`, status: 'warn', detail: 'Belum ada, akan dibuat otomatis saat pertama jalan.' })
    }
  }
  checks.push({
    name: 'File opsional (ringkasan)',
    status: optionalMissing.length ? 'warn' : 'ok',
    detail: optionalMissing.length
      ? `Belum ada (akan dibuat otomatis): ${optionalMissing.join(', ')}.`
      : 'File opsional sudah ada.'
  })

  const ok = !checks.some((c) => c.status === 'error')
  emit('selesai', done, totalUnits, 'Pre-flight selesai')

  return {
    ok,
    // Fitur C2: `severe` = ada error kritis (sama dengan !ok). main.js
    // membacanya: severe -> proses sudah exit(1) di sana; non-severe
    // (warn saja) -> bot jalan, dan main.js memutuskan mode aman dari
    // hasil integritas plugin (C1), bukan dari preflight.
    severe: !ok,
    checks,
    plugins: {
      total: allPlugins.length,
      ok: pluginOk,
      failed,
      skipped: skipped.map(rel),
      okFiles
    },
    modules: { ok: missingModules.length === 0, missing: missingModules },
    files: { ok: missingFiles.length === 0, missing: missingFiles, optionalMissing }
  }
}

/**
 * Ringkas hasil preflight untuk modul pesan startup.
 * @returns {{work:string[], needFix:{item,reason}[], needMaintenance:{item,reason}[]}}
 *   work = nama plugin/file yang OK; needFix = error kritis;
 *   needMaintenance = warn (mis. plugin asing gagal sintaks, file opsional hilang).
 */
function summarizePreflight (result) {
  const work = []
  const needFix = []
  const needMaintenance = []
  for (const f of (result.plugins && result.plugins.okFiles) || []) work.push(f)
  for (const f of REQUIRED_FILES) {
    if (!((result.files && result.files.missing) || []).includes(f)) work.push(f)
  }
  for (const c of result.checks || []) {
    if (typeof c.name === 'string' && c.name.endsWith('(ringkasan)')) continue
    if (c.status === 'error') needFix.push({ item: c.name, reason: c.detail })
    else if (c.status === 'warn') needMaintenance.push({ item: c.name, reason: c.detail })
  }
  return { work, needFix, needMaintenance }
}

// ---------------------------------------------------------------------------
// Tampilan konsol (warna ANSI + penanda ✓/✗/!, ringkas dan terstruktur)
// ---------------------------------------------------------------------------

/** Kembalikan ringkasan preflight sebagai string berwarna (tidak mencetak). */
function formatPreflightSummary (result) {
  const lines = []
  lines.push('')
  lines.push(paint.bold('Hasil Pemeriksaan Startup'))
  lines.push(paint.gray('-'.repeat(40)))
  for (const c of result.checks || []) {
    const mark = c.status === 'ok'
      ? paint.green('✓')
      : c.status === 'error' ? paint.red('✗') : paint.yellow('!')
    lines.push(`${mark} ${c.name}: ${c.detail}`)
  }
  lines.push(paint.gray('-'.repeat(40)))
  const p = result.plugins || { ok: 0, total: 0, failed: [] }
  lines.push(`Plugin: ${p.ok}/${p.total} lolos${p.failed.length ? `, ${p.failed.length} bermasalah` : ''}.`)
  lines.push(`Modul: ${(result.modules && result.modules.missing.length) ? 'kurang: ' + result.modules.missing.join(', ') : 'lengkap'}.`)
  lines.push(`File wajib: ${(result.files && result.files.missing.length) ? 'kurang: ' + result.files.missing.join(', ') : 'lengkap'}.`)
  lines.push(result.ok
    ? paint.green('✓ Semua pemeriksaan penting lolos. Bot siap dijalankan.')
    : paint.red('✗ Ada yang harus diperbaiki sebelum bot dijalankan. Lihat daftar di atas.'))
  return lines.join('\n') + '\n'
}

/** Cetak ringkasan preflight ke konsol. Mengembalikan string yang dicetak. */
function printPreflight (result) {
  const text = formatPreflightSummary(result)
  process.stdout.write(text)
  return text
}

module.exports = {
  runPreflight,
  summarizePreflight,
  formatPreflightSummary,
  printPreflight
}
