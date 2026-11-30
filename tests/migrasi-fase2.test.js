// tests/migrasi-fase2.test.js — Fase 2 bersih-bersih migrasi plugins-foreign/ (2026-11-30).
// Assert: folder plugins-foreign/ sudah tidak ada; darling.json terbaca dari
// database/ (lokasi baru); plugins/owner/addgacha.js require OK + tidak lagi
// menunjuk ke plugins-foreign/; adapter lib/plugin-compat.js return kosong
// bila folder asing tidak ada (jadi main.js tetap jalan tanpa folder itu).
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')
const DARLING_NEW = path.join(ROOT, 'database', 'darling.json')
const ADDGACHA = path.join(ROOT, 'plugins', 'owner', 'addgacha.js')

test('folder plugins-foreign/ sudah tidak ada', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'plugins-foreign')), false)
})

test('darling.json ada di database/ dan terbaca sebagai { characters: [...] }', () => {
  assert.equal(fs.existsSync(DARLING_NEW), true)
  const json = JSON.parse(fs.readFileSync(DARLING_NEW, 'utf-8'))
  assert.ok(Array.isArray(json.characters))
})

test('addgacha.js tidak lagi menunjuk ke plugins-foreign', () => {
  const src = fs.readFileSync(ADDGACHA, 'utf-8')
  assert.ok(!src.includes("'plugins-foreign'"), 'masih ada path plugins-foreign')
  assert.ok(!src.includes('__xoriznDir'), 'masih ada __xoriznDir')
  assert.ok(src.includes("path.join(__dirname, '..', '..', 'database', 'darling.json')"))
})

test('addgacha.js require OK (ensureDatabase jalan di lokasi baru)', () => {
  const plugin = require('../plugins/owner/addgacha')
  assert.equal(typeof plugin, 'function')
  assert.equal(fs.existsSync(DARLING_NEW), true)
})

test('loadForeignPlugins return kosong bila folder asing tidak ada', () => {
  const { loadForeignPlugins } = require('../lib/plugin-compat')
  const res = loadForeignPlugins(path.join(ROOT, 'plugins-foreign'), {})
  assert.deepEqual(res.loaded, {})
  assert.deepEqual(res.skipped, [])
})
