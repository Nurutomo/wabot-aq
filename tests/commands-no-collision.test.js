// Tes regresi: tidak boleh ada perintah yang direbut dua plugin atau lebih.
//
// Latar: audit 2026-12-04 menemukan 40 tabrakan perintah (24 duplikat literal +
// 16 regex tanpa jangkar). Semua sudah diperbaiki, tetapi klaim "0 tabrakan"
// sebelumnya tidak punya tes — satu regex longgar baru bisa mengembalikannya
// tanpa terdeteksi. Tes ini memuat semua plugin lewat loader yang sama dengan
// main.js, menyusun kamus kata perintah dari `command` + `help`, lalu menguji
// tiap kata ke tiap plugin (plugin yang termuat lebih dulu menang).
//
// Dikecualikan (memang tidak bersaing di prefix global):
//   - plugin dengan `customPrefix`
//   - pola catch-all: /(?:)/, /.*/, /^/ dan sejenisnya
//
// Dijalankan: node --test --test-force-exit tests/commands-no-collision.test.js

'use strict'

const test = require('node:test')
const assert = require('node:assert')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')
const CATCH_ALL = new Set(['', '.*', '(?:)', '^', '^.*$'])

function pecah(isi, sep) {
  const out = []
  let depth = 0
  let buf = ''
  for (let i = 0; i < isi.length; i++) {
    const c = isi[i]
    if (c === '\\') { buf += c + (isi[i + 1] ?? ''); i++; continue }
    if (c === '(' || c === '[') depth++
    if (c === ')' || c === ']') depth--
    if (c === sep && depth === 0) { out.push(buf); buf = ''; continue }
    buf += c
  }
  out.push(buf)
  return out
}

// Ambil kata literal dari `command`: string, alternasi literal, atau grup
// literal sederhana (head + (a|b) + tail). Sisanya dilewati (tidak pasti).
function kataCommand(cmd, out) {
  if (typeof cmd === 'string') { out.add(cmd.trim().toLowerCase()); return }
  if (!(cmd instanceof RegExp)) return
  const body = String(cmd).match(/^\/([\s\S]*)\/[a-z]*$/)?.[1] ?? String(cmd)
  for (let bagian of pecah(body, '|')) {
    bagian = bagian.replace(/^\^/, '').replace(/\$$/, '')
    const grp = bagian.match(/^([A-Za-z0-9_.:-]*)(\(([^()]*)\))([A-Za-z0-9_.:-]*)$/)
    if (grp) {
      const [, head, , isi, tail] = grp
      for (const alt of pecah(isi, '|')) {
        if (!/^[A-Za-z0-9_.-]+$/.test(alt)) continue
        if (!/^[A-Za-z0-9_.:-]*$/.test(head + tail)) continue
        out.add((head + alt + tail).toLowerCase())
      }
      continue
    }
    if (/[()[\]{}+*?\\]/.test(bagian)) continue
    if (/^[A-Za-z0-9_.-]+$/.test(bagian)) out.add(bagian.toLowerCase())
  }
}

function cocok(plugin, kata) {
  const cmd = plugin.command
  if (cmd == null) return false
  if (cmd instanceof RegExp) { cmd.lastIndex = 0; return cmd.test(kata) }
  if (Array.isArray(cmd)) return cmd.some((c) => (c instanceof RegExp ? c.test(kata) : String(c).toLowerCase() === kata))
  if (typeof cmd === 'string') return cmd.toLowerCase() === kata
  return false
}

test('tidak ada perintah yang direbut lebih dari satu plugin', () => {
  const pluginLoader = require(path.join(ROOT, 'lib/plugin-loader'))
  const loadErrors = []
  const all = pluginLoader.loadPlugins(path.join(ROOT, 'plugins'), {
    onError: (e, key) => loadErrors.push(key + ' :: ' + String(e && e.message ? e.message : e).split('\n')[0]),
  })

  assert.deepStrictEqual(loadErrors, [], 'ada plugin yang gagal dimuat')
  assert.ok(Object.keys(all).length > 2000, 'jumlah plugin termuat terlalu sedikit: ' + Object.keys(all).length)

  const entri = []
  const kandidat = new Set()
  for (const [key, plugin] of Object.entries(all)) {
    if (!plugin || typeof plugin !== 'function' || plugin.disabled) continue
    if (plugin.customPrefix) continue
    const src = plugin.command instanceof RegExp ? String(plugin.command).match(/^\/([\s\S]*)\/[a-z]*$/)?.[1] : null
    if (src !== null && CATCH_ALL.has(src.trim())) continue
    const kata = new Set()
    kataCommand(plugin.command, kata)
    if (Array.isArray(plugin.help)) {
      for (const h of plugin.help) {
        if (typeof h !== 'string') continue
        const w = h.trim().split(/[\s|[]+/)[0].replace(/^[.!/]/, '').toLowerCase()
        if (/^[a-z0-9_.-]{2,}$/.test(w)) kata.add(w)
      }
    }
    entri.push({ key, command: plugin.command, kata: [...kata] })
    for (const k of kata) kandidat.add(k)
  }

  assert.ok(kandidat.size > 3000, 'kamus kata perintah terlalu kecil: ' + kandidat.size)

  const urutan = new Map(Object.keys(all).map((k, i) => [k, i]))
  const collisions = []
  for (const kata of kandidat) {
    const hits = entri.filter((e) => cocok({ command: e.command }, kata)).map((e) => e.key)
    if (hits.length > 1) {
      const sorted = hits.sort((a, b) => urutan.get(a) - urutan.get(b))
      collisions.push(`${kata} -> ${sorted.join(', ')}`)
    }
  }

  assert.deepStrictEqual(
    collisions,
    [],
    `perintah direbut lebih dari satu plugin (yang termuat lebih dulu menang):\n  ${collisions.slice(0, 30).join('\n  ')}`,
  )
})
