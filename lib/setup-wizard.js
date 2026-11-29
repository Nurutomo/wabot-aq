'use strict'
/**
 * lib/setup-wizard.js — Wizard pengaturan awal bot (konsol, Bahasa Indonesia).
 *
 * Dipakai main.js saat bot pertama kali dijalankan atau saat user memberi
 * flag --setup / --ganti-nomor. Modul ini HANYA bertanya + validasi +
 * mengembalikan jawaban — TIDAK memanggil connect / pairing / QR sendiri
 * (itu urusan main.js yang sudah ada).
 *
 * Nomor TIDAK ditulis ke config di sini. Setelah main.js mengonfirmasi
 * koneksi WhatsApp berhasil, main.js memanggil finishSetup() untuk
 * menyimpan nomor ke config.js.
 *
 * Standar UI (tetapan user 2026-11-30): warna ANSI, langkah demi langkah
 * ("Langkah X/4: ..."), instruksi singkat per langkah, pilihan bernomor,
 * jeda visual antar langkah. Nomor yang ditampilkan selalu disamarkan
 * (maskNumber) — jangan pernah mencetak nomor lengkap ke konsol.
 */

const fs = require('fs')
const { paint } = require('./colors')

// ---------------------------------------------------------------------------
// Validasi nomor
// ---------------------------------------------------------------------------

function cleanNumber (input) {
  if (typeof input !== 'string') return ''
  return input.replace(/[\s+\-]/g, '')
}

function validateNumber (input) {
  if (typeof input !== 'string' || input.trim() === '') {
    return { ok: false, reason: 'Nomor tidak boleh kosong.' }
  }
  const number = cleanNumber(input)
  if (!/^\d+$/.test(number)) {
    return { ok: false, reason: 'Nomor hanya boleh berisi angka. Boleh diawali tanda +.' }
  }
  if (number.startsWith('0')) {
    return { ok: false, reason: 'Nomor harus diawali kode negara (contoh 62 untuk Indonesia). Jangan diawali angka 0.' }
  }
  if (number.length < 10) {
    return { ok: false, reason: 'Nomor terlalu pendek. Minimal 10 angka.' }
  }
  if (number.length > 15) {
    return { ok: false, reason: 'Nomor terlalu panjang. Maksimal 15 angka.' }
  }
  return { ok: true, number }
}

/** Validasi nomor owner. @returns {{ok:true,number:string}|{ok:false,reason:string}} */
function validateOwnerNumber (input) {
  return validateNumber(input)
}

/** Validasi nomor bot. @returns {{ok:true,number:string}|{ok:false,reason:string}} */
function validateBotNumber (input) {
  return validateNumber(input)
}

// ---------------------------------------------------------------------------
// Tampilan (warna ANSI + langkah)
// ---------------------------------------------------------------------------

/**
 * Samarkan nomor untuk ditampilkan, mis. 6281234567890 -> "6281••••••90".
 * Jangan pernah mencetak nomor lengkap ke konsol/log.
 */
function maskNumber (number) {
  const s = String(number || '')
  if (s.length <= 6) return '••••••'
  return s.slice(0, 4) + '••••••' + s.slice(-2)
}

/** Judul langkah berwarna, mis. "Langkah 1/4: Nomor Owner" + garis pemisah. */
function stepHeader (step, total, title) {
  const line = '-'.repeat(40)
  return '\n' + paint.bold(paint.cyan(`Langkah ${step}/${total}: ${title}`)) + '\n' + paint.gray(line) + '\n'
}

function writeOut (rl, text) {
  if (rl && rl.output && typeof rl.output.write === 'function') {
    rl.output.write(text)
  } else {
    process.stdout.write(text)
  }
}

function ask (rl, prompt) {
  return new Promise((resolve, reject) => {
    if (!rl || typeof rl.question !== 'function') {
      reject(new Error('Wizard butuh rl (readline) untuk bertanya.'))
      return
    }
    rl.question(prompt, (answer) => resolve(answer))
  })
}

function normalizeMethod (value) {
  if (value === 1 || value === '1') return 'pairing'
  if (value === 2 || value === '2') return 'qr'
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase()
    if (v === 'pairing' || v === '1') return 'pairing'
    if (v === 'qr' || v === '2') return 'qr'
  }
  return null
}

// ---------------------------------------------------------------------------
// Baca / tulis config.js
// ---------------------------------------------------------------------------

/**
 * true kalau bot belum pernah di-setup: file config tidak ada, baris
 * global.owner tidak ada / kosong, atau masih berisi placeholder
 * (mengandung 'x', mis. '628xxxxxxxxxx'). Tidak pernah throw untuk
 * file yang hilang — file hilang berarti first run.
 */
function isFirstRun (configPath) {
  let content
  try {
    content = fs.readFileSync(configPath, 'utf8')
  } catch (_) {
    return true
  }
  const m = content.match(/global\.owner\s*=\s*\[([^\]]*)\]/)
  if (!m) return true
  const entries = [...m[1].matchAll(/['"]([^'"]*)['"]/g)].map((x) => x[1])
  if (entries.length === 0) return true
  return entries.some((e) => e === '' || /x/i.test(e))
}

function replaceArrayLiteral (line, values) {
  if (!/\[([^\]]*)\]/.test(line)) {
    throw new Error('Baris nomor tidak memakai format array [...].')
  }
  const replacement = '[' + values.map((v) => `'${v}'`).join(', ') + ']'
  return line.replace(/\[([^\]]*)\]/, replacement)
}

/**
 * Ubah HANYA baris global.owner (dan tambah/ubah baris global.botNumber
 * tepat setelah baris owner kalau botNumber diberikan). Seluruh isi file
 * lainnya dipertahankan persis (komentar, baris lain).
 * @returns {{owner:string, botNumber:string|null}} nomor yang ditulis.
 * @throws Error jelas kalau file tidak bisa dibaca / baris owner tidak ada.
 */
function writeConfigNumbers (configPath, { owner, botNumber } = {}) {
  if (owner === undefined || owner === null || String(owner).trim() === '') {
    throw new Error('Nomor owner wajib diisi.')
  }
  const ownerRes = validateNumber(owner)
  if (!ownerRes.ok) throw new Error(`Nomor owner tidak valid: ${ownerRes.reason}`)
  let content
  try {
    content = fs.readFileSync(configPath, 'utf8')
  } catch (e) {
    throw new Error(`Tidak bisa membaca ${configPath}: ${e.message}`)
  }
  const newline = content.includes('\r\n') ? '\r\n' : '\n'
  const lines = content.split(/\r?\n/)
  const ownerIdx = lines.findIndex((l) => /(^|[^\w$.])global\.owner\s*=/.test(l))
  if (ownerIdx === -1) {
    throw new Error(`Baris global.owner tidak ditemukan di ${configPath}.`)
  }
  lines[ownerIdx] = replaceArrayLiteral(lines[ownerIdx], [ownerRes.number])

  let writtenBot = null
  if (botNumber !== undefined && botNumber !== null && String(botNumber).trim() !== '') {
    const botRes = validateNumber(botNumber)
    if (!botRes.ok) throw new Error(`Nomor bot tidak valid: ${botRes.reason}`)
    writtenBot = botRes.number
    const botIdx = lines.findIndex((l) => /(^|[^\w$.])global\.botNumber\s*=/.test(l))
    if (botIdx !== -1) {
      lines[botIdx] = replaceArrayLiteral(lines[botIdx], [writtenBot])
    } else {
      lines.splice(ownerIdx + 1, 0, `global.botNumber = ['${writtenBot}']`)
    }
  } else {
    // botNumber tidak diberikan: pertahankan yang sudah ada di file (kalau ada).
    const botIdx = lines.findIndex((l) => /(^|[^\w$.])global\.botNumber\s*=/.test(l))
    if (botIdx !== -1) {
      const m = lines[botIdx].match(/global\.botNumber\s*=\s*\[([^\]]*)\]/)
      if (m) {
        const existing = [...m[1].matchAll(/['"]([^'"]*)['"]/g)].map((x) => x[1])[0]
        if (existing) writtenBot = existing
      }
    }
  }
  fs.writeFileSync(configPath, lines.join(newline), 'utf8')
  return { owner: ownerRes.number, botNumber: writtenBot }
}

/**
 * Dipanggil main.js SETELAH koneksi WhatsApp berhasil, untuk menyimpan
 * nomor hasil wizard ke config.js. Membungkus writeConfigNumbers.
 */
function finishSetup (configPath, { owner, botNumber } = {}) {
  return writeConfigNumbers(configPath, { owner, botNumber })
}

// ---------------------------------------------------------------------------
// Menu + wizard
// ---------------------------------------------------------------------------

/** true kalau argv mengandung '--setup' atau '--ganti-nomor'. */
function parseSetupFlag (argv) {
  const args = Array.isArray(argv) ? argv : process.argv.slice(2)
  return args.includes('--setup') || args.includes('--ganti-nomor')
}

/**
 * Menu awal untuk bot yang sudah pernah di-setup.
 * Kalau belum di-setup ({configured:false}) langsung return 'setup'
 * tanpa bertanya. @returns {Promise<'continue'|'change'|'setup'>}
 */
async function chooseStartAction (rl, { configured } = {}) {
  if (!configured) return 'setup'
  writeOut(rl, '\n' + paint.bold('Bot sudah pernah diatur.') + '\n')
  writeOut(rl, 'Pilih salah satu:\n')
  writeOut(rl, `  ${paint.cyan('[1]')} Lanjut jalankan bot\n`)
  writeOut(rl, `  ${paint.cyan('[2]')} Ganti nomor bot/owner\n`)
  writeOut(rl, '\n')
  for (;;) {
    const answer = String(await ask(rl, 'Pilih [1/2]: ')).trim()
    if (answer === '1') return 'continue'
    if (answer === '2') return 'change'
    writeOut(rl, paint.yellow('Pilihan tidak dikenal. Ketik 1 atau 2.\n'))
  }
}

/**
 * Jalankan wizard pengaturan awal (4 langkah). HANYA prompt + validasi +
 * return — TIDAK memanggil connect/pairing/QR dan TIDAK menulis config.
 *
 * @param {object} opts
 * @param {string} opts.configPath - path config.js (diterima untuk API, belum dipakai menulis)
 * @param {object} opts.rl - readline interface (punya .question dan .output)
 * @param {function|string} [opts.askLoginMethod] - opsional; kalau fungsi,
 *   dipanggil dengan (rl) dan harus mengembalikan 'pairing'|'qr' (atau 1/2).
 *   Kalau tidak diberikan, wizard bertanya sendiri lewat rl.
 * @returns {Promise<{owner:string, botNumber:string|null, method:'pairing'|'qr'}>}
 */
async function runWizard ({ configPath, rl, askLoginMethod } = {}) {
  if (!rl || typeof rl.question !== 'function') {
    throw new Error('runWizard butuh rl (readline) untuk bertanya.')
  }
  void configPath // diterima demi API; penulisan config hanya lewat finishSetup()

  writeOut(rl, '\n' + paint.bold(paint.cyan('Pengaturan Awal Bot WhatsApp')) + '\n')
  writeOut(rl, 'Jawab 4 langkah singkat berikut.\n')

  // Langkah 1 — nomor owner
  writeOut(rl, stepHeader(1, 4, 'Nomor Owner'))
  writeOut(rl, 'Nomor owner = nomor WhatsApp kamu sebagai pemilik bot.\n')
  writeOut(rl, 'Contoh: 6281234567890 (kode negara 62, tanpa + dan tanpa 0 di depan).\n')
  let owner
  for (;;) {
    const raw = await ask(rl, 'Nomor owner: ')
    const res = validateOwnerNumber(raw)
    if (res.ok) { owner = res.number; break }
    writeOut(rl, paint.red(`✗ ${res.reason}\n`) + 'Coba lagi.\n')
  }
  writeOut(rl, paint.green(`✓ Nomor owner tersimpan: ${maskNumber(owner)}\n`))

  // Langkah 2 — cara login
  writeOut(rl, stepHeader(2, 4, 'Cara Login WhatsApp'))
  writeOut(rl, 'Pilih cara menghubungkan bot ke WhatsApp:\n')
  writeOut(rl, `  ${paint.cyan('[1]')} Pairing — bot memberi kode angka, kamu ketik di WhatsApp HP.\n`)
  writeOut(rl, `  ${paint.cyan('[2]')} QR — pindai kode QR dengan WhatsApp HP.\n`)
  writeOut(rl, '\n')
  let method = null
  if (typeof askLoginMethod === 'function') {
    try {
      method = normalizeMethod(await askLoginMethod(rl))
    } catch (_) {
      method = null
    }
  } else if (typeof askLoginMethod === 'string') {
    method = normalizeMethod(askLoginMethod)
  }
  if (!method) {
    for (;;) {
      const raw = String(await ask(rl, 'Pilih [1/2]: ')).trim()
      method = normalizeMethod(raw)
      if (method) break
      writeOut(rl, paint.yellow('Pilihan tidak dikenal. Ketik 1 atau 2.\n'))
    }
  }

  // Langkah 3 — nomor bot (hanya untuk pairing)
  let botNumber = null
  if (method === 'pairing') {
    writeOut(rl, stepHeader(3, 4, 'Nomor Bot'))
    writeOut(rl, 'Nomor bot = nomor WhatsApp yang dipakai bot untuk login.\n')
    writeOut(rl, 'Contoh: 6281234567890.\n')
    for (;;) {
      const raw = await ask(rl, 'Nomor bot: ')
      const res = validateBotNumber(raw)
      if (res.ok) { botNumber = res.number; break }
      writeOut(rl, paint.red(`✗ ${res.reason}\n`) + 'Coba lagi.\n')
    }
    writeOut(rl, paint.green(`✓ Nomor bot tersimpan: ${maskNumber(botNumber)}\n`))
  } else {
    writeOut(rl, stepHeader(3, 4, 'Nomor Bot'))
    writeOut(rl, 'Cara QR tidak butuh nomor bot. Lanjut ke langkah terakhir.\n')
  }

  // Langkah 4 — selesai (ringkasan, nomor disamarkan)
  writeOut(rl, stepHeader(4, 4, 'Selesai'))
  writeOut(rl, `  Owner : ${maskNumber(owner)}\n`)
  writeOut(rl, `  Login : ${method === 'pairing' ? 'Pairing (kode angka)' : 'QR (pindai kode)'}\n`)
  if (botNumber) writeOut(rl, `  Bot   : ${maskNumber(botNumber)}\n`)
  writeOut(rl, 'Nomor akan disimpan ke config setelah bot berhasil terhubung.\n')

  return { owner, botNumber, method }
}

module.exports = {
  isFirstRun,
  validateOwnerNumber,
  validateBotNumber,
  writeConfigNumbers,
  chooseStartAction,
  runWizard,
  parseSetupFlag,
  finishSetup,
  maskNumber,
  stepHeader
}
