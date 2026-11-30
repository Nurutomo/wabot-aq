'use strict'
/**
 * scripts/gen-manifest.js — Buat manifests/plugins.sha256 (Fitur C1).
 *
 * Dijalankan MANUAL oleh owner setelah perubahan plugin yang sah:
 *   node scripts/gen-manifest.js [--root <dir>] [--out <file>]
 *
 * Isi: satu baris per plugin yang diizinkan, format seperti sha256sum:
 *   "<sha256 hex>  <path relatif>"
 * Cakupan: semua file .js/.mjs di plugins/ (rekursif) + semua file di
 * plugins-foreign/ yang ada di allowlist lib/plugin-compat-manifest.js.
 * Berkas asing di luar allowlist TIDAK masuk manifest (dan memang tidak
 * dimuat loader). Berkas .bak / bukan .js TIDAK masuk.
 *
 * SETELAH menjalankan script ini (mis. habis .update / .gantifile),
 * restart bot supaya manifest baru dipakai. Selama manifest lama masih
 * dipakai, plugin yang berubah akan diblokir + bot masuk mode aman.
 */
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { collectPluginKeys } = require('../lib/plugin-loader')
const { FOREIGN_PLUGIN_ALLOWLIST } = require('../lib/plugin-compat-manifest')
const { sha256Hex } = require('../lib/plugin-integrity')

function parseArgs(argv) {
  const args = { root: path.join(__dirname, '..'), out: null }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root' && argv[i + 1]) args.root = path.resolve(argv[++i])
    else if (argv[i] === '--out' && argv[i + 1]) args.out = path.resolve(argv[++i])
  }
  if (!args.out) args.out = path.join(args.root, 'manifests', 'plugins.sha256')
  return args
}

function main(argv) {
  const { root, out } = parseArgs(argv)
  if (!fs.existsSync(path.join(root, 'plugins'))) {
    throw new Error('folder plugins/ tidak ditemukan di root ' + root)
  }
  const lines = []
  let skippedForeign = 0

  for (const key of collectPluginKeys(path.join(root, 'plugins'))) {
    const full = path.join(root, 'plugins', key)
    const hash = sha256Hex(fs.readFileSync(full), crypto)
    lines.push(hash + '  plugins/' + key)
  }
  for (const key of FOREIGN_PLUGIN_ALLOWLIST) {
    const full = path.join(root, 'plugins-foreign', key)
    if (!fs.existsSync(full)) { skippedForeign++; continue }
    const hash = sha256Hex(fs.readFileSync(full), crypto)
    lines.push(hash + '  plugins-foreign/' + key)
  }

  lines.sort((a, b) => a.slice(66).localeCompare(b.slice(66)))
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, lines.join('\n') + '\n')
  console.log('[manifest] ' + lines.length + ' entri ditulis ke ' + path.relative(process.cwd(), out))
  if (skippedForeign) console.log('[manifest] ' + skippedForeign + ' entri allowlist dilewati (berkas tidak ada di disk)')
  return { count: lines.length, skippedForeign, out }
}

if (require.main === module) {
  try {
    main(process.argv.slice(2))
  } catch (e) {
    console.error('[manifest] GAGAL: ' + (e && e.message ? e.message : e))
    process.exit(1)
  }
}

module.exports = { main, parseArgs }
