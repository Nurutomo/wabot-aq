'use strict'
/**
 * lib/safe-mode.js — Mode aman (Fitur C2).
 *
 * Kalau pemeriksaan integritas plugin (C1) menemukan masalah serius
 * (hash tidak cocok / berkas hilang / berkas baru tanpa manifest), bot
 * tetap jalan TAPI tanpa plugin owner/exec sampai owner menyetujui.
 * Penanda disimpan eksplisit di tmp/safe-mode.json (alasan + waktu) —
 * tidak ada mode diam-diam. Keluar dari mode aman hanya lewat perintah
 * owner `.safemode off ya` (plugins/owner/safemode.js) atau dengan
 * menghapus penanda + restart.
 *
 * Plugin yang diblokir saat mode aman: yang punya flag `owner`/`rowner`
 * (perintah owner/exec) — KECUALI plugin `.safemode` sendiri, supaya
 * owner masih bisa keluar dari mode aman. Plugin biasa tetap jalan.
 *
 * Fungsi di sini murni + I/O kecil yang tidak pernah throw (gagal baca/
 * tulis penanda -> dianggap tidak aktif / false, bukan crash).
 */

const fs = require('fs')
const path = require('path')

const MARKER_FILE = 'safe-mode.json'
const SAFE_MODE_PLUGIN_KEY = 'owner/safemode.js'

function markerPath(rootDir, fsMod) {
  const root = rootDir || path.join(__dirname, '..')
  return path.join(root, 'tmp', MARKER_FILE)
}

/** Baca penanda mode aman. @returns {{ active: Boolean, reason: String, at: String|null }} */
function readSafeMode({ rootDir, fs: fsMod = fs } = {}) {
  try {
    const file = markerPath(rootDir, fsMod)
    if (!fsMod.existsSync(file)) return { active: false, reason: '', at: null }
    const raw = fsMod.readFileSync(file, 'utf8')
    const data = JSON.parse(raw)
    if (!data || data.active !== true) return { active: false, reason: '', at: null }
    return {
      active: true,
      reason: typeof data.reason === 'string' ? data.reason : 'alasan tidak tercatat',
      at: typeof data.at === 'string' ? data.at : null,
    }
  } catch (_) {
    return { active: false, reason: '', at: null }
  }
}

/**
 * Masuk mode aman (tulis penanda). @returns {Boolean} true kalau berhasil ditulis.
 * @param {Object} opts
 * @param {String} [opts.rootDir] folder root bot.
 * @param {String} opts.reason alasan jelas (ditampilkan ke owner).
 * @param {Function} [opts.now] sumber waktu (default Date.now).
 * @param {Object} [opts.fs] modul fs (untuk tes).
 */
function enterSafeMode({ rootDir, reason, now = Date.now, fs: fsMod = fs } = {}) {
  try {
    const file = markerPath(rootDir, fsMod)
    fsMod.mkdirSync(path.dirname(file), { recursive: true })
    const data = { active: true, reason: String(reason || 'alasan tidak tercatat'), at: new Date(now()).toISOString() }
    fsMod.writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
    return true
  } catch (_) {
    return false
  }
}

/** Keluar dari mode aman (hapus penanda). @returns {Boolean} true kalau penanda terhapus/ memang tidak ada. */
function exitSafeMode({ rootDir, fs: fsMod = fs } = {}) {
  try {
    const file = markerPath(rootDir, fsMod)
    if (fsMod.existsSync(file)) fsMod.unlinkSync(file)
    return true
  } catch (_) {
    return false
  }
}

/**
 * Apakah plugin ini perintah owner/exec (berbahaya bila bot tidak tepercaya)?
 * @param {Object} plugin modul plugin (flag owner/rowner).
 * @returns {Boolean}
 */
function isDangerousPlugin(plugin) {
  if (!plugin || typeof plugin !== 'object') return false
  return !!(plugin.owner || plugin.rowner)
}

/**
 * Apakah plugin ini harus diblokir saat mode aman aktif?
 * Plugin .safemode sendiri TIDAK diblokir (jalur keluar owner).
 * @param {String} pluginKey kunci plugin (mis. 'owner/restart.js').
 * @param {Object} plugin modul plugin.
 * @param {{ active: Boolean, reason: String }} safeMode hasil readSafeMode().
 * @returns {Boolean}
 */
function shouldBlockInSafeMode(pluginKey, plugin, safeMode) {
  if (!safeMode || !safeMode.active) return false
  if (pluginKey === SAFE_MODE_PLUGIN_KEY) return false
  return isDangerousPlugin(plugin)
}

/** Pesan balasan saat perintah diblokir mode aman (tanpa data sensitif). */
function safeModeMessage(reason) {
  return 'Mode aman aktif karena ' + (reason || 'pemeriksaan keamanan menemukan masalah') +
    '. Perintah owner tidak bisa dipakai dulu. Owner harus menyetujui dulu: ketik *.safemode* untuk melihat status.'
}

module.exports = {
  MARKER_FILE,
  SAFE_MODE_PLUGIN_KEY,
  readSafeMode,
  enterSafeMode,
  exitSafeMode,
  isDangerousPlugin,
  shouldBlockInSafeMode,
  safeModeMessage,
}
