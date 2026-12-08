// lib/theme.js — Tema visual pusat wabot-aq.
//
// Estetika: gelap merah/hitam, anime gaya Tokyo Ghoul — higanbana (bunga
// lili laba-laba merah), mata merah, darah. Satu tema untuk menu dan output
// plugin, supaya tampilannya menyatu: interaktif, mudah dibaca, colorful.
//
// Cara pakai (1-2 baris dari plugin mana pun):
//   const theme = require('../../lib/theme')
//   m.reply(theme.box('Judul', ['baris 1', 'baris 2']))
//   m.reply(theme.success('Berhasil!'))
//
// Aturan:
// - Pure functions, tanpa dependensi baru, tanpa efek samping.
// - Semua fungsi aman dipanggil dengan input kosong/undefined (tidak throw).
// - Jangan ubah API ini tanpa memperbarui docs/THEME.md + tesnya.
// - Privasi tetap di atas tampilan: modul ini TIDAK pernah menyentuh nomor,
//   JID, IP, atau secret — hanya memformat teks yang diberikan pemanggil.

'use strict'

const THEME = {
  name: 'higanbana',
  version: '1.0.0',
  // Palet emoji tema (merah / hitam / bunga).
  emoji: {
    flower: '🥀', // higanbana — penanda utama tema
    rose: '🌹',
    blood: '🩸',
    red: '🔴',
    black: '⚫',
    eye: '👁️', // mata ghoul — identitas bot
    moon: '🌑',
    heart: '🖤',
    spark: '✨',
  },
  // Ikon status. Dipakai juga oleh sistem debug per-plugin.
  statusIcon: {
    work: '✅',
    fix: '🔧',
    maintenance: '⚠️',
    error: '❌',
    loading: '⏳',
    info: 'ℹ️',
    ok: '✅',
  },
  // Label status (Bahasa Indonesia, konsisten dengan /debug).
  statusLabel: {
    work: 'Bekerja',
    fix: 'Perlu diperbaiki',
    maintenance: 'Perlu maintenance',
    error: 'Error',
    loading: 'Proses',
    info: 'Info',
    ok: 'OK',
  },
}

// Paksa jadi string, tanpa throw untuk input apa pun.
function s(v) {
  if (v === undefined || v === null) return ''
  return String(v)
}

// Header kotak (gaya yang sama dengan menu.js): ╭─「 🥀 JUDUL 」
function header(title) {
  const t = s(title).trim()
  return t ? `╭─「 ${THEME.emoji.flower} ${t} 」` : `╭─「 ${THEME.emoji.flower} 」`
}

// Penutup kotak: ╰────
function footer() {
  return '╰────'
}

// Pemisah tipis di dalam kotak.
function divider() {
  return '┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄'
}

// Satu baris isi kotak: │ teks
function line(text) {
  return `│ ${s(text)}`
}

// Satu baris bullet di dalam kotak: │  ◦ teks
function bullet(text) {
  return `│  ◦ ${s(text)}`
}

// Judul seksi di dalam daftar: ┌  ◦ *JUDUL*
function section(title) {
  const t = s(title).trim()
  return t ? `┌  ◦ *${t}*` : '┌  ◦'
}

// Baris status: ikon + label Indonesia, mis. "✅ Bekerja" / "🔧 Perlu diperbaiki".
// `label` opsional (mis. nama plugin) diletakkan setelah status.
function statusLine(status, label) {
  const icon = THEME.statusIcon[status] || THEME.statusIcon.info
  const lab = THEME.statusLabel[status] || THEME.statusLabel.info
  const extra = s(label).trim()
  return extra ? `${icon} *${lab}* — ${extra}` : `${icon} *${lab}*`
}

function statusIcon(status) {
  return THEME.statusIcon[status] || THEME.statusIcon.info
}

function statusLabel(status) {
  return THEME.statusLabel[status] || THEME.statusLabel.info
}

// Pesan singkat satu baris.
function success(text) { return `✅ ${s(text)}` }
function error(text) { return `❌ ${s(text)}` }
function info(text) { return `ℹ️ ${s(text)}` }
function loading(text) { return `⏳ ${s(text)}` }

// Tanda tangan bawah yang konsisten di akhir pesan bertema.
function brandFooter() {
  return `${THEME.emoji.flower} *wabot-aq*`
}

// Kotak lengkap: header + baris-baris + footer.
//   theme.box('Judul', ['baris 1', 'baris 2'])
//   theme.box('Judul', 'satu baris saja')
function box(title, lines) {
  const arr = Array.isArray(lines) ? lines : [lines]
  const body = arr.filter(v => v !== undefined && v !== null).map(v => line(v))
  return [header(title), ...body, footer()].join('\n')
}

// Kotak lengkap dengan baris bullet (untuk daftar).
function boxList(title, items) {
  const arr = Array.isArray(items) ? items : [items]
  const body = arr.filter(v => v !== undefined && v !== null).map(v => bullet(v))
  return [header(title), ...body, footer()].join('\n')
}

module.exports = {
  THEME,
  header,
  footer,
  divider,
  line,
  bullet,
  section,
  statusLine,
  statusIcon,
  statusLabel,
  success,
  error,
  info,
  loading,
  brandFooter,
  box,
  boxList,
}
