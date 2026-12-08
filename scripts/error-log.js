#!/usr/bin/env node
// scripts/error-log.js — pembaca log error aksi user (logs/user-errors.jsonl).
// Dipakai AI (atau owner) untuk melihat error apa saja yang terjadi saat
// user menjalankan command, lalu memperbaiki plugin penyebabnya.
//
//   node scripts/error-log.js              ringkasan + 5 terakhir
//   node scripts/error-log.js list [n]     n entri terakhir (default 10)
//   node scripts/error-log.js show <id>    satu entri lengkap (termasuk stack)
//   node scripts/error-log.js search <kata> cari di command/plugin/error
//
// Jalankan dari root bot (/root/wabot). Log ditulis lib/error-log.js.
let fs = require('fs')
let path = require('path')

const FILE = path.join(__dirname, '..', 'logs', 'user-errors.jsonl')

function readAll() {
  if (!fs.existsSync(FILE)) return []
  return fs.readFileSync(FILE, 'utf-8')
    .split('\n')
    .filter(Boolean)
    .map((line) => { try { return JSON.parse(line) } catch { return null } })
    .filter(Boolean)
}

function oneLine(r) {
  const err = String(r.error || '').split('\n')[0]
  return `[${r.id}] ${r.wib} .${r.command} | ${r.plugin} | ${err}`
}

function summary(recs) {
  console.log(`Total error tercatat: ${recs.length} (${FILE})`)
  if (!recs.length) return
  const byPlugin = {}
  const byCommand = {}
  for (const r of recs) {
    byPlugin[r.plugin || '(tanpa plugin)'] = (byPlugin[r.plugin || '(tanpa plugin)'] || 0) + 1
    byCommand[r.command || '(tanpa command)'] = (byCommand[r.command || '(tanpa command)'] || 0) + 1
  }
  const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 10)
  console.log('\nPer plugin:')
  for (const [k, v] of top(byPlugin)) console.log(`  ${v}x ${k}`)
  console.log('\nPer command:')
  for (const [k, v] of top(byCommand)) console.log(`  ${v}x .${k}`)
  console.log('\n5 terakhir:')
  for (const r of recs.slice(-5)) console.log('  ' + oneLine(r))
}

const [cmd, arg] = process.argv.slice(2)
const recs = readAll()

if (!cmd) {
  summary(recs)
} else if (cmd === 'list') {
  const n = parseInt(arg, 10) || 10
  const out = recs.slice(-n)
  if (!out.length) console.log('Belum ada error tercatat.')
  for (const r of out) console.log(oneLine(r))
} else if (cmd === 'show') {
  const r = recs.find((x) => x.id === arg)
  if (!r) { console.log(`Entri ${arg} tidak ditemukan.`); process.exit(1) }
  console.log(JSON.stringify(r, null, 2))
} else if (cmd === 'search') {
  const q = String(arg || '').toLowerCase()
  const out = recs.filter((r) => [r.command, r.plugin, r.error, r.text].join(' ').toLowerCase().includes(q)).slice(-20)
  if (!out.length) console.log(`Tidak ada entri mengandung "${arg}".`)
  for (const r of out) console.log(oneLine(r))
} else {
  console.log('Pakai: node scripts/error-log.js [list [n] | show <id> | search <kata>]')
  process.exit(1)
}
