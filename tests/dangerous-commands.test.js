// Tes kebijakan perintah berbahaya (gerbang konfirmasi dua langkah C3).
//
// Latar audit 2026-12-05: `plugins/tools/exec.js` mengeksekusi JavaScript
// penuh (dibuat lewat constructor async), `rowner = true`, dan `command`
// catch-all — tetapi tidak terdaftar di `DANGEROUS_COMMANDS`, sehingga tidak
// pernah melewati konfirmasi dua langkah. Tidak ada tes yang menangkap itu.
//
// Tes ini menjaga tiga hal:
//   1. Daftar `DANGEROUS_COMMANDS` di handler.js masih memuat perintah kritis.
//   2. Setiap kunci di daftar itu benar-benar menunjuk berkas plugin yang ada
//      (rename/penghapusan tidak boleh membuat gerbang mati diam-diam).
//   3. Plugin yang masih membuat kode dari string (`new Function`, constructor
//      async) wajib ada di daftar itu atau di ALLOWLIST dengan alasan.
//
// Parser di sini sengaja sederhana (bukan AST): komentar baris dibuang, blok
// komentar dilewati. Bila suatu saat muncul kasus string multi-baris yang
// membingungkan, perbarui tes ini — jangan matikan pemeriksaannya.

'use strict'

const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')
const HANDLER = path.join(ROOT, 'handler.js')

// Plugin yang MEMANG mengeksekusi kode dinamis dan sudah diamankan lewat C3.
// Tambahkan entri hanya bila plugin-nya juga masuk `DANGEROUS_COMMANDS`.
const ALLOWLIST = new Set(['tools/exec.js'])

// Perintah kritis yang wajib tetap bergerbang C3.
const WAJIB = [
  'tools/exec.js',
  'owner/gantifile.js',
  'owner/delplugins.js',
  'owner/restart.js',
  'owner/resetuserdb.js',
  'owner/update2.js',
  'owner/installdeps.js',
]

// Buang komentar tanpa menyentuh isi string (heuristik cukup untuk berkas ini).
function tanpaKomentar(src) {
  const keluar = []
  let dalamBlok = false
  for (const baris of src.split('\n')) {
    let b = baris
    if (dalamBlok) {
      const akhir = b.indexOf('*/')
      if (akhir === -1) continue
      b = b.slice(akhir + 2)
      dalamBlok = false
    }
    const mulaiBlok = b.indexOf('/*')
    if (mulaiBlok !== -1 && b.indexOf('*/', mulaiBlok) === -1) {
      b = b.slice(0, mulaiBlok)
      dalamBlok = true
    }
    b = b.replace(/\/\*[\s\S]*?\*\//g, '')
    // potong komentar baris hanya bila `//` tidak berada di dalam tanda kutip sederhana
    let kutip = null
    for (let i = 0; i < b.length; i++) {
      const c = b[i]
      if (kutip) { if (c === '\\') i++; else if (c === kutip) kutip = null; continue }
      if (c === '"' || c === "'" || c === '`') { kutip = c; continue }
      if (c === '/' && b[i + 1] === '/') { b = b.slice(0, i); break }
    }
    keluar.push(b)
  }
  return keluar.join('\n')
}

function bacaDangerousCommands() {
  const baris = fs.readFileSync(HANDLER, 'utf8').split('\n')
  const mulai = baris.findIndex((b) => /const DANGEROUS_COMMANDS = new Map\(\[/.test(b))
  assert.ok(mulai !== -1, 'DANGEROUS_COMMANDS tidak ditemukan di handler.js')
  const kunci = []
  for (let i = mulai + 1; i < baris.length; i++) {
    const b = baris[i]
    if (/^\]\)/.test(b.trim())) break
    const m = b.match(/^\s*\[\s*'([^']+)'\s*,/)
    if (m) kunci.push(m[1])
  }
  assert.ok(kunci.length > 0, 'DANGEROUS_COMMANDS kosong')
  return kunci
}

test('DANGEROUS_COMMANDS masih memuat perintah kritis', () => {
  const kunci = bacaDangerousCommands()
  for (const wajib of WAJIB) {
    assert.ok(kunci.includes(wajib), `${wajib} hilang dari DANGEROUS_COMMANDS (gerbang C3 mati)`)
  }
})

test('setiap kunci DANGEROUS_COMMANDS menunjuk berkas plugin yang ada', () => {
  const kunci = bacaDangerousCommands()
  const hilang = kunci.filter((k) => !fs.existsSync(path.join(ROOT, 'plugins', k)))
  assert.deepStrictEqual(hilang, [], 'kunci menunjuk berkas yang tidak ada: ' + hilang.join(', '))
})

test('plugin yang membuat kode dari string wajib bergerbang C3', () => {
  const kunci = new Set(bacaDangerousCommands())
  const pola = [
    /\bnew Function\s*\(/,
    /\(async\s*\(\s*\)\s*=>\s*\{\s*\}\)\.constructor\s*\(/,
    /\bFunction\s*\(\s*['"]return/,
  ]
  const pelanggaran = []
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) { walk(p); continue }
      if (!e.isFile() || !e.name.endsWith('.js')) continue
      const rel = path.relative(path.join(ROOT, 'plugins'), p).split(path.sep).join('/')
      const isi = tanpaKomentar(fs.readFileSync(p, 'utf8'))
      if (!pola.some((r) => r.test(isi))) continue
      if (kunci.has(rel) || ALLOWLIST.has(rel)) continue
      pelanggaran.push(rel)
    }
  }
  walk(path.join(ROOT, 'plugins'))
  assert.deepStrictEqual(
    pelanggaran,
    [],
    'plugin berikut mengeksekusi kode dari string tanpa gerbang C3: ' + pelanggaran.join(', '),
  )
})
