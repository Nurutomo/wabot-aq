'use strict'
/**
 * lib/colors.js — pewarna ANSI kecil untuk output konsol.
 *
 * Memakai `chalk` kalau tersedia (sudah ada di dependensi bot), kalau tidak
 * ada memakai kode ANSI mentah — tanpa menambah dependensi baru.
 * Warna selalu dipaksa aktif (level >= 1) supaya output tetap berwarna
 * walau stdout bukan TTY (mis. saat dijalankan lewat systemd/piping),
 * karena tes dan pemakai mengandalkan penanda warna tersebut.
 */

let chalk = null
try {
  const c = require('chalk')
  if (c && typeof c.green === 'function') {
    chalk = c
    try {
      if (typeof chalk.level === 'number' && chalk.level === 0) chalk.level = 1
    } catch (_) { /* abaikan: chalk tetap bisa dipakai tanpa level */ }
  }
} catch (_) { /* chalk tidak ada: pakai fallback ANSI */ }

const ansi = (code) => (s) => `\x1b[${code}m${s}\x1b[0m`

const fallback = {
  green: ansi(32),
  red: ansi(31),
  yellow: ansi(33),
  cyan: ansi(36),
  magenta: ansi(35),
  gray: ansi(90),
  bold: ansi(1)
}

const paint = {}
for (const key of Object.keys(fallback)) {
  paint[key] = (chalk && typeof chalk[key] === 'function')
    ? (s) => chalk[key](s)
    : fallback[key]
}

module.exports = { paint }
