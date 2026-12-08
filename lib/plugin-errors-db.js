'use strict';

/**
 * plugin-errors-db.js — penyimpanan error plugin bot (per-plugin debug system).
 *
 * Menyimpan error plugin ke SQLite (better-sqlite3) dengan deduplikasi
 * berdasarkan fingerprint (sha256 dari plugin + pesan error yang
 * dinormalisasi). Modul ini MENYIMPAN apa yang diberikan; masking data
 * sensitif dilakukan oleh pemanggil (lib/plugin-debug.js), bukan di sini.
 *
 * - Lazy require better-sqlite3: kalau modul tidak ada, semua fungsi jadi
 *   no-op dan TIDAK PERNAH throw.
 * - Satu koneksi dibuka malas saat pertama dipakai, bukan saat require.
 * - Semua fungsi publik tidak pernah throw (try/catch penuh).
 */

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

let Database = null;
try {
  Database = require('better-sqlite3');
} catch (_) {
  Database = null;
}

const DEFAULT_DB_PATH = path.join(__dirname, '..', 'database', 'plugin-errors.db');

let dbPath = DEFAULT_DB_PATH;
let db = null;

const ANSI_RE = /\x1b\[[0-9;]*[A-Za-z]/g;

function normalizeMessage(message) {
  return String(message == null ? '' : message)
    .replace(ANSI_RE, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * sha256 hex dari (plugin + '\n' + pesan yang dinormalisasi).
 * Pesan dinormalisasi: huruf kecil, spasi dirapikan/collapse, kode warna
 * ANSI dibuang. Jadi pesan yang sama dengan spasi/kapital beda menghasilkan
 * fingerprint yang sama.
 */
function fingerprintFor(plugin, errorMessage) {
  const normalized = normalizeMessage(errorMessage);
  return crypto
    .createHash('sha256')
    .update(String(plugin == null ? '' : plugin) + '\n' + normalized)
    .digest('hex');
}

function ensureDb() {
  if (!Database) return null;
  if (db) return db;
  try {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    const conn = new Database(dbPath);
    conn.exec(
      'CREATE TABLE IF NOT EXISTS plugin_errors(' +
        'id INTEGER PRIMARY KEY AUTOINCREMENT, ' +
        'ts INTEGER, ' +
        'plugin TEXT, ' +
        'command TEXT, ' +
        'source TEXT, ' +
        'fingerprint TEXT UNIQUE, ' +
        'error TEXT, ' +
        'stack TEXT, ' +
        'count INTEGER DEFAULT 1, ' +
        'first_seen INTEGER, ' +
        'last_seen INTEGER, ' +
        "status TEXT DEFAULT 'open'" +
        ');' +
        'CREATE TABLE IF NOT EXISTS fixed_fingerprints(' +
        'fingerprint TEXT PRIMARY KEY, ' +
        'fixed_at INTEGER' +
        ');'
    );
    db = conn;
    return db;
  } catch (_) {
    try {
      if (db) db.close();
    } catch (_) { /* abaikan */ }
    db = null;
    return null;
  }
}

function isFixed(fingerprint) {
  try {
    if (!fingerprint) return false;
    const conn = ensureDb();
    if (!conn) return false;
    const row = conn
      .prepare('SELECT 1 AS found FROM fixed_fingerprints WHERE fingerprint = ?')
      .get(String(fingerprint));
    return !!row;
  } catch (_) {
    return false;
  }
}

/**
 * Simpan satu error plugin.
 * @returns 'saved' | 'duplicate' | 'fixed-skipped' | null (gagal / no-op)
 */
function recordError(input) {
  try {
    if (!Database) return null;
    const data = input || {};
    const plugin = String(data.plugin == null ? '' : data.plugin);
    const command = data.command == null ? null : String(data.command);
    const source = data.source == null ? null : String(data.source);
    const errObj = data.error;
    const errorMessage =
      errObj instanceof Error ? errObj.message : String(errObj == null ? '' : errObj);
    const stack =
      data.stack != null
        ? String(data.stack)
        : errObj instanceof Error && errObj.stack
          ? String(errObj.stack)
          : null;

    const fingerprint = fingerprintFor(plugin, errorMessage);
    if (isFixed(fingerprint)) return 'fixed-skipped';

    const conn = ensureDb();
    if (!conn) return null;

    const now = Date.now();
    const existing = conn
      .prepare('SELECT id FROM plugin_errors WHERE fingerprint = ?')
      .get(fingerprint);
    if (existing) {
      conn
        .prepare(
          'UPDATE plugin_errors SET count = count + 1, last_seen = ?, error = ?, stack = ? WHERE fingerprint = ?'
        )
        .run(now, errorMessage, stack, fingerprint);
      return 'duplicate';
    }
    conn
      .prepare(
        'INSERT INTO plugin_errors (ts, plugin, command, source, fingerprint, error, stack, count, first_seen, last_seen, status) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)'
      )
      .run(now, plugin, command, source, fingerprint, errorMessage, stack, now, now, 'open');
    return 'saved';
  } catch (_) {
    return null;
  }
}

/**
 * Daftar error berstatus 'open', urut last_seen DESC.
 */
function listOpenErrors(limit) {
  try {
    const conn = ensureDb();
    if (!conn) return [];
    const n = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Math.floor(Number(limit)) : 50;
    return conn
      .prepare(
        'SELECT id, plugin, command, source, fingerprint, error, count, first_seen, last_seen, ts ' +
          "FROM plugin_errors WHERE status = 'open' ORDER BY last_seen DESC LIMIT ?"
      )
      .all(n);
  } catch (_) {
    return [];
  }
}

/**
 * Tandai fingerprint sebagai sudah diperbaiki: hapus baris error-nya dan
 * catat fingerprint ke fixed_fingerprints.
 */
function markFixed(fingerprint) {
  try {
    if (!fingerprint) return false;
    const conn = ensureDb();
    if (!conn) return false;
    const now = Date.now();
    conn.prepare('DELETE FROM plugin_errors WHERE fingerprint = ?').run(String(fingerprint));
    conn
      .prepare('INSERT OR REPLACE INTO fixed_fingerprints (fingerprint, fixed_at) VALUES (?, ?)')
      .run(String(fingerprint), now);
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Buka kembali fingerprint yang sudah diperbaiki (hapus dari
 * fixed_fingerprints) sehingga error yang sama bisa tersimpan lagi.
 */
function reopen(fingerprint) {
  try {
    if (!fingerprint) return false;
    const conn = ensureDb();
    if (!conn) return false;
    const info = conn
      .prepare('DELETE FROM fixed_fingerprints WHERE fingerprint = ?')
      .run(String(fingerprint));
    return info.changes > 0;
  } catch (_) {
    return false;
  }
}

/**
 * Pindah ke file DB lain (untuk tes: ':memory:'). Menutup koneksi lama;
 * koneksi baru dibuka malas saat pertama dipakai.
 */
function setDbPath(p) {
  try {
    close();
    dbPath = p == null ? DEFAULT_DB_PATH : String(p);
  } catch (_) {
    /* tidak throw */
  }
}

/** Tutup koneksi DB (jika ada). Tidak throw. */
function close() {
  try {
    if (db) {
      db.close();
    }
  } catch (_) {
    /* abaikan */
  } finally {
    db = null;
  }
}

module.exports = {
  fingerprintFor,
  recordError,
  listOpenErrors,
  markFixed,
  reopen,
  isFixed,
  setDbPath,
  close,
};
