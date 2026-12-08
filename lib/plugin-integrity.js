'use strict'
/**
 * lib/plugin-integrity.js — Integritas plugin (Fitur C1).
 *
 * Manifest (manifests/plugins.sha256, dibuat `node scripts/gen-manifest.js`)
 * berisi satu baris per plugin yang diizinkan:
 *   "<sha256 hex>  <path relatif>"   (format seperti sha256sum)
 * Cakupan:
 *   - semua file .js/.mjs di plugins/ (lokal, rekursif), dan
 *   - semua file di plugins-foreign/ yang ada di allowlist
 *     lib/plugin-compat-manifest.js (FOREIGN_PLUGIN_ALLOWLIST) — daftar
 *     yang sama dipakai loader; TIDAK ada allowlist kedua.
 *
 * verifyManifest() murni + injectable (fs/crypto/allowlist) untuk tes.
 * main.js memanggilnya sebelum plugin dimuat: plugin yang hash-nya tidak
 * cocok, hilang dari disk, atau ada di disk tapi tidak ada di manifest
 * TIDAK dimuat dan dilaporkan (nama file + alasan, tanpa isi file).
 * Kalau file manifest tidak ada -> { ok:false, reason:'manifest-missing' }
 * dan main.js lanjut dengan mode aman (bukan crash).
 */

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const MANIFEST_REL = path.join('manifests', 'plugins.sha256')
const PLUGIN_FILE = /\.m?js$/

function defaultFs() { return fs }
function defaultCrypto() { return crypto }

/** Urai isi manifest jadi Map(pathRel -> hashHex). Baris rusak diabaikan. */
function parseManifest(text) {
  const map = new Map()
  for (const line of String(text || '').split('\n')) {
    const m = /^([0-9a-f]{64})  (.+)$/.exec(line.trim())
    if (m) map.set(m[2], m[1])
  }
  return map
}

/** Hash sha256 hex dari Buffer/string (crypto injectable). */
function sha256Hex(data, cryptoMod) {
  const c = cryptoMod || crypto
  return c.createHash('sha256').update(data).digest('hex')
}

/** Kumpulkan file .js/.mjs di bawah dir (rekursif), lewati dotfile/dotdir. */
function walkPluginFiles(dir, fsMod, prefix = '') {
  let entries
  try {
    entries = fsMod.readdirSync(dir, { withFileTypes: true })
  } catch (_) {
    return []
  }
  let out = []
  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of sorted) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out = out.concat(walkPluginFiles(full, fsMod, prefix + entry.name + '/'))
    else if (entry.isFile() && PLUGIN_FILE.test(entry.name)) out.push(prefix + entry.name)
  }
  return out
}

/**
 * Muat manifest (atau null kalau tidak ada/tidak bisa dibaca).
 * @param {Object} [opts] { manifestPath, fs }
 */
function loadManifest({ manifestPath, fs: fsMod = fs } = {}) {
  try {
    if (!fsMod.existsSync(manifestPath)) return null
    return parseManifest(fsMod.readFileSync(manifestPath, 'utf8'))
  } catch (_) {
    return null
  }
}

/**
 * Verifikasi seluruh plugin terhadap manifest.
 * @param {Object} [opts]
 * @param {String} [opts.rootDir] folder root bot (default: folder di atas lib/).
 * @param {String} [opts.manifestPath] default <rootDir>/manifests/plugins.sha256.
 * @param {Object} [opts.fs] modul fs (untuk tes).
 * @param {Object} [opts.crypto] modul crypto (untuk tes).
 * @param {String[]} [opts.allowlist] allowlist asing (default FOREIGN_PLUGIN_ALLOWLIST).
 * @returns {{ ok: Boolean, reason: String, checked: Number,
 *   missing: String[], mismatched: String[], extra: String[],
 *   blockedLocal: String[], blockedForeign: String[] }}
 *   missing = ada di manifest tapi tidak ada di disk;
 *   mismatched = hash di disk != hash manifest;
 *   extra = ada di disk (dalam cakupan) tapi tidak ada di manifest.
 *   blockedLocal/blockedForeign = kunci plugin yang TIDAK BOLEH dimuat.
 */
function verifyManifest({ rootDir, manifestPath, fs: fsMod = fs, crypto: cryptoMod = crypto, allowlist } = {}) {
  const root = rootDir || path.join(__dirname, '..')
  const mpath = manifestPath || path.join(root, MANIFEST_REL)
  const manifest = loadManifest({ manifestPath: mpath, fs: fsMod })
  if (!manifest) {
    return {
      ok: false, reason: 'manifest-missing', checked: 0,
      missing: [], mismatched: [], extra: [],
      blockedLocal: [], blockedForeign: [],
    }
  }

  let allowed = allowlist
  if (!allowed) {
    try { allowed = require('./plugin-compat-manifest').FOREIGN_PLUGIN_ALLOWLIST } catch (_) { allowed = [] }
  }
  const allowedSet = new Set(allowed || [])

  // Cakupan disk: lokal (semua .js/.mjs) + asing (hanya allowlist).
  const localKeys = walkPluginFiles(path.join(root, 'plugins'), fsMod)
  const localOnDisk = new Map() // manifestPath -> key
  for (const key of localKeys) localOnDisk.set('plugins/' + key, key)
  const foreignOnDisk = new Map()
  for (const key of allowedSet) {
    const full = path.join(root, 'plugins-foreign', key)
    try {
      if (fsMod.existsSync(full) && fsMod.statSync(full).isFile()) foreignOnDisk.set('plugins-foreign/' + key, key)
    } catch (_) { /* abaikan */ }
  }

  const missing = []
  const mismatched = []
  const extra = []
  const blockedLocal = []
  const blockedForeign = []
  let checked = 0

  // 1. Tiap entri manifest: harus ada di disk + hash cocok.
  for (const [rel, hash] of manifest) {
    const full = path.join(root, rel)
    let content = null
    try {
      if (fsMod.existsSync(full)) content = fsMod.readFileSync(full)
    } catch (_) { content = null }
    if (content === null) {
      missing.push(rel)
      if (rel.startsWith('plugins-foreign/')) blockedForeign.push(rel.slice('plugins-foreign/'.length))
      else if (rel.startsWith('plugins/')) blockedLocal.push(rel.slice('plugins/'.length))
      continue
    }
    checked++
    if (sha256Hex(content, cryptoMod) !== hash) {
      mismatched.push(rel)
      if (rel.startsWith('plugins-foreign/')) blockedForeign.push(rel.slice('plugins-foreign/'.length))
      else if (rel.startsWith('plugins/')) blockedLocal.push(rel.slice('plugins/'.length))
    }
  }

  // 2. Tiap file di disk dalam cakupan: harus ada di manifest.
  for (const [rel, key] of localOnDisk) {
    if (!manifest.has(rel)) {
      extra.push(rel)
      blockedLocal.push(key)
    }
  }
  for (const [rel, key] of foreignOnDisk) {
    if (!manifest.has(rel)) {
      extra.push(rel)
      blockedForeign.push(key)
    }
  }

  const ok = missing.length === 0 && mismatched.length === 0 && extra.length === 0
  return {
    ok,
    reason: ok ? '' : (missing.length ? 'missing' : mismatched.length ? 'mismatched' : 'extra'),
    checked,
    missing: missing.sort(),
    mismatched: mismatched.sort(),
    extra: extra.sort(),
    blockedLocal: [...new Set(blockedLocal)].sort(),
    blockedForeign: [...new Set(blockedForeign)].sort(),
  }
}

module.exports = {
  MANIFEST_REL,
  parseManifest,
  sha256Hex,
  walkPluginFiles,
  loadManifest,
  verifyManifest,
  defaultFs,
  defaultCrypto,
}
