// plugins/tools/exec2.js — shell `$ <perintah>` dengan dead man's switch.
//
// Perintah shell HANYA jalan kalau ARMED. Default saat bot start: DISARMED.
//  - `.shellon` (rowner): buat kode 6 digit sekali pakai, berlaku 5 menit.
//    Kode DICETAK ke konsol server (journalctl -u wabot.service), TIDAK
//    dikirim ke chat WA. Balasan chat hanya bilang kode ada di konsol.
//  - `.shell <kode>` (rowner): verifikasi kode (timingSafeEqual, 5 menit,
//    pengirim sama). Benar -> ARMED + reset timer aktivitas.
//  - `$ <perintah>` (rowner): jalan hanya kalau ARMED; kalau DISARMED ditolak.
//  - Aktivitas owner (pesan apa pun dari nomor owner) me-reset timer 10 menit.
//    Kalau 10 menit tidak ada aktivitas owner, shell otomatis DISARMED.
//  - Desain ini VPS/SSH-only: kode aktivasi hanya ada di konsol server,
//    jadi bot TIDAK bisa jalan di panel (tanpa SSH). Itu syarat yang diterima.
//  - Keamanan: kode sekali pakai; jangan log kode ke file; jangan kirim
//    kode lewat WA dalam keadaan apa pun.

let cp = require('child_process')
let { promisify } = require('util')
let crypto = require('crypto')
let exec = promisify(cp.exec).bind(cp)

const ARM_TIMEOUT_MS = 10 * 60 * 1000 // 10 menit tanpa aktivitas owner -> DISARMED
const CODE_TTL_MS = 5 * 60 * 1000 // kode berlaku 5 menit
const CODE_DIGITS = 6

// State machine shell — factory agar clock + random bisa di-inject di tes.
function createShellSwitch({ now = Date.now, randomInt = crypto.randomInt } = {}) {
  let armed = false
  let lastOwnerActivity = 0 // ms; 0 = belum pernah ada aktivitas owner
  let pending = null // { code, sender, expiresAt } | null

  function isArmed(at = now()) {
    if (!armed) return false
    if (at - lastOwnerActivity >= ARM_TIMEOUT_MS) {
      armed = false // auto-disarm: 10 menit tanpa aktivitas owner
      return false
    }
    return true
  }

  function noteOwnerActivity(at = now()) {
    lastOwnerActivity = at
  }

  function requestCode(sender, at = now()) {
    const code = String(randomInt(0, 1000000)).padStart(CODE_DIGITS, '0')
    pending = { code, sender, expiresAt: at + CODE_TTL_MS }
    return { code, expiresAt: pending.expiresAt }
  }

  function verifyCode(sender, code, at = now()) {
    if (!pending) return { ok: false, reason: 'no-pending' }
    const p = pending
    pending = null // sekali pakai (benar/salah/kadaluarsa -> hangus)
    if (at > p.expiresAt) return { ok: false, reason: 'expired' }
    if (p.sender !== sender) return { ok: false, reason: 'sender' }
    const a = Buffer.from(p.code)
    const b = Buffer.from(String(code))
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'mismatch' }
    armed = true
    lastOwnerActivity = at
    return { ok: true }
  }

  function disarm() {
    armed = false
    pending = null
  }

  // Untuk tes: intip state tanpa membocorkan kode.
  function _state() {
    return { armed, lastOwnerActivity, hasPending: !!pending }
  }

  return { isArmed, noteOwnerActivity, requestCode, verifyCode, disarm, _state }
}

let shellSwitch = createShellSwitch()

// Parse perintah kontrol shell (.shellon / .shell <kode>) dari teks mentah.
// Pakai global.prefix (RegExp multi-prefix) kalau ada, fallback ke '.'.
function parseShellControl(text) {
  if (typeof text !== 'string') return null
  const t = text.trim()
  const prefixRe = (typeof global !== 'undefined' && global.prefix instanceof RegExp) ? global.prefix : /^\./
  const pm = prefixRe.exec(t)
  if (!pm) return null
  const rest = t.slice(pm[0].length).trim()
  if (!rest) return null
  const parts = rest.split(/\s+/)
  const cmd = (parts[0] || '').toLowerCase()
  if (cmd === 'shellon') return { action: 'shellon' }
  if (cmd === 'shell') return { action: 'shell', code: parts[1] || '' }
  return null
}

let handler = async (m, { conn, isOwner, command, text }) => {
  if (global.conn.user.jid != conn.user.jid) return
  if (!shellSwitch.isArmed()) {
    return m.reply('Shell mati. Minta kode via .shellon (kode ada di konsol server), lalu .shell <kode>.')
  }
  shellSwitch.noteOwnerActivity()
  m.reply('Executing...')
  let o
  try {
    o = await exec(command.trimStart() + ' ' + text.trimEnd())
  } catch (e) {
    o = e
  } finally {
    let { stdout, stderr } = o
    if (stdout.trim()) m.reply(stdout)
    if (stderr.trim()) m.reply(stderr)
  }
}
handler.customPrefix = /^[$] /
handler.command = new RegExp
handler.rowner = true
handler.help = ['shell']
handler.tags = ['tools']

// Hook: dipanggil handler.js untuk SETIAP pesan (loop plugin).
//  - Reset timer aktivitas kalau pengirim adalah owner nyata.
//  - Tangkap .shellon / .shell (rowner) dan tangani di sini; return true
//    supaya plugin ini di-skip untuk pesan itu (sudah ditangani).
//    .shellon/.shell tidak lewat gate C3 (bukan perintah berbahaya —
//    yang berbahaya adalah `$` itu sendiri, dan itu tetap digate C3
//    di handler.js + dicek ARMED di handler utama di atas).
handler.before = async function(m, { isROwner }) {
  if (isROwner) shellSwitch.noteOwnerActivity()
  if (!isROwner) return false
  const ctl = parseShellControl(m.text)
  if (!ctl) return false
  if (ctl.action === 'shellon') {
    const { code } = shellSwitch.requestCode(m.sender)
    console.log(`[shell] Kode aktivasi: ${code} (berlaku 5 menit, hanya owner)`)
    await m.reply('Kode aktivasi sudah dicetak ke konsol server. Cek via SSH (journalctl -u wabot.service), lalu ketik .shell <kode>. Berlaku 5 menit.')
    return true
  }
  if (ctl.action === 'shell') {
    if (!ctl.code) {
      await m.reply('Pakai: .shell <kode> — minta kodenya dulu via .shellon (kode ada di konsol server).')
      return true
    }
    const res = shellSwitch.verifyCode(m.sender, ctl.code)
    if (res.ok) {
      await m.reply('Shell aktif. Akan mati otomatis kalau 10 menit tidak ada aktivitas.')
    } else {
      await m.reply('Kode salah atau sudah kedaluwarsa. Minta kode baru via .shellon.')
    }
    return true
  }
  return false
}

// Test hooks (pola yang sama seperti lib/two-step.js `_size`).
handler._createShellSwitch = createShellSwitch
handler._shellSwitch = shellSwitch
handler._resetShellSwitch = (opts = {}) => { shellSwitch = createShellSwitch(opts); handler._shellSwitch = shellSwitch; return shellSwitch }
handler._parseShellControl = parseShellControl
module.exports = handler
