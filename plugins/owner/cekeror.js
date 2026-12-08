// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari RYO-YAMADA-MD (GPL-3.0-or-later)
// plugins/owner/cekeror.js — periksa error plugin: compile sintaks + require
// statis, TANPA menjalankan kode plugin.
// PERUBAHAN BESAR dari sumber: sumber meng-import() tiap berkas plugin
// (menjalankan kode top-level-nya: efek samping, interval ganda, dan modul
// yang gagal di-boot akan dilaporkan dua kali). Di sini diganti:
//  - compile-only dengan vm.Script (tidak mengeksekusi apa pun);
//  - berkas ber-sintaks ESM dicek ulang via node --input-type=module --check
//    (spawn, tanpa eksekusi);
//  - require() statis dicek resolusinya (relatif + paket); yang tidak
//    ter-resolve dilaporkan sebagai PERINGATAN terpisah (bukan error),
//    karena sebagian require memang opsional (try/catch).
//  - pindai rekursif plugins/ (sumber hanya top-level); plugins-foreign
//    tidak dipindai (ESM asing sudah dicek saat dimuat adapter).
//  - handler.rowner = true dipertahankan dari sumber.
'use strict'

const fs = require('fs')
const path = require('path')
const vm = require('node:vm')
const { execFileSync } = require('child_process')

const PLUGIN_DIR = path.join(process.cwd(), 'plugins')
const MAX_LISTED = 25

function walkJsFiles(dir, out = []) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue
      walkJsFiles(full, out)
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      out.push(full)
    }
  }
  return out
}

function looksEsm(code) {
  return /^\s*import\s/m.test(code) || /^\s*export\s+(default|const|let|var|function|class|\{)/m.test(code)
}

function checkSyntax(file, code) {
  try {
    new vm.Script(code, { filename: file })
    return null
  } catch (e) {
    if (!looksEsm(code)) return e
    try {
      execFileSync(process.execPath, ['--input-type=module', '--check'], {
        input: code,
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 15000,
        maxBuffer: 1024 * 1024,
      })
      return null
    } catch (e2) {
      const msg = (e2.stderr && e2.stderr.toString()) || e2.message || String(e2)
      return new Error(msg.split('\n').slice(0, 3).join(' ').trim())
    }
  }
}

function checkRequires(file, code) {
  const warnings = []
  const re = /require\(\s*['"]([^'"]+)['"]\s*\)/g
  let m
  const seen = new Set()
  while ((m = re.exec(code)) !== null) {
    const spec = m[1]
    if (seen.has(spec)) continue
    seen.add(spec)
    if (spec.startsWith('node:')) continue
    try {
      require.resolve(spec, { paths: [path.dirname(file), process.cwd()] })
    } catch {
      warnings.push(spec)
    }
  }
  return warnings
}

let handler = async (m) => {
  if (!fs.existsSync(PLUGIN_DIR)) {
    return m.reply('❌ Folder *plugins* tidak ditemukan!')
  }
  const files = walkJsFiles(PLUGIN_DIR)
  const errors = []
  const warnFiles = []
  for (const file of files) {
    let code
    try {
      code = fs.readFileSync(file, 'utf8')
    } catch (e) {
      errors.push({ file, msg: 'gagal dibaca: ' + (e.message || e) })
      continue
    }
    const err = checkSyntax(file, code)
    if (err) {
      errors.push({ file, msg: (err.message || String(err)).split('\n')[0].slice(0, 200) })
      continue
    }
    const missing = checkRequires(file, code)
    if (missing.length) warnFiles.push({ file, missing })
  }
  const rel = (f) => path.relative(process.cwd(), f)
  if (!errors.length && !warnFiles.length) {
    return m.reply(
      `check error\n\n` +
      `❏ status :\n` +
      `semua fitur aman tidak ada error\n\n` +
      `❏ diperiksa : ${files.length} file (plugins/ rekursif, compile-only)`
    )
  }
  let out = `check error\n\n`
  if (errors.length) {
    out += `❏ total error :\n${errors.length} plugin bermasalah\n\n❏ list error :\n\n`
    out += errors.slice(0, MAX_LISTED).map(e => `❏ ${rel(e.file)}\n${e.msg}`).join('\n\n')
    if (errors.length > MAX_LISTED) out += `\n\n… +${errors.length - MAX_LISTED} lagi`
  }
  if (warnFiles.length) {
    out += `\n\n❏ peringatan require (bukan error, mungkin opsional) :\n${warnFiles.length} file\n\n`
    out += warnFiles.slice(0, MAX_LISTED).map(w => `❏ ${rel(w.file)}\n  require tidak ter-resolve: ${w.missing.join(', ')}`).join('\n')
    if (warnFiles.length > MAX_LISTED) out += `\n… +${warnFiles.length - MAX_LISTED} lagi`
  }
  out += `\n\n❏ diperiksa : ${files.length} file (plugins/ rekursif, compile-only)`
  return m.reply(out.trim())
}

handler.help = ['checkerror']
handler.tags = ['owner']
handler.command = /^(checkerror|cekeror|chec|ceke)$/i
handler.rowner = true

module.exports = handler
