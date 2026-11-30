// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-arsipfile.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-arsipfile.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-arsipfile.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/archivefile.js): .arsipfile zip|unzip|
// tar|untar|gz|ungz|list|info (reply file) — kompres/ekstrak arsip.
// ZIP via adm-zip, GZIP via node:zlib, TAR via binary tar sistem (execFile
// tanpa shell, argumen tetap). Batas: maks 30 file per arsip, tiap file
// maks 20 MB. Tanpa API, tanpa key.
const { execFile } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { promisify } = require('node:util')
const zlib = require('node:zlib')
const AdmZip = require('adm-zip')

const run = promisify(execFile)
const MAX_FILE = 20 * 1024 * 1024
const MAX_ENTRIES = 30

async function pickFile(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const buf = await q.download().catch(() => null)
    if (Buffer.isBuffer(buf) && buf.length > 0) {
      const name = q.fileName || q.msg?.fileName || 'file'
      return { buf, name: String(name || 'file'), mime: String(q.mimetype || q.msg?.mimetype || '') }
    }
  }
  if (m.isMedia && typeof m.download === 'function') {
    const buf = await m.download().catch(() => null)
    if (Buffer.isBuffer(buf) && buf.length > 0) return { buf, name: 'file', mime: String(m.msg?.mimetype || '') }
  }
  return null
}

const config = {
  name: 'arsipfile',
  alias: ['ars'],
  category: 'tools',
  description: 'Arsip: zip/unzip/tar/untar/gz/ungz/list (reply file)',
  usage: '.arsipfile <zip|unzip|tar|untar|gz|ungz|list|info>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const sub = String(ctx.text ?? m.text ?? '').trim().toLowerCase().split(/\s+/)[0] || ''
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const help = `📦 *Arsipfile*\n\n${p}arsipfile zip (reply file)\n${p}arsipfile unzip (reply zip)\n${p}arsipfile tar (reply file)\n${p}arsipfile untar (reply tar.gz)\n${p}arsipfile gz (reply file)\n${p}arsipfile ungz (reply .gz)\n${p}arsipfile list (reply arsip)\n${p}arsipfile info (reply arsip)`
  if (!sub) return m.reply(help)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rara-toolsB-arsip-'))
  try {
    const sendDoc = async (buf, fileName, caption) => {
      await sock.sendMessage(m.chat, { document: buf, fileName, mimetype: 'application/octet-stream', caption }, { quoted: m })
    }
    if (sub === 'zip' || sub === 'tar' || sub === 'gz') {
      const file = await pickFile(m)
      if (!file) return m.reply(`📦 Reply file yang mau diarsip.\n\n${help}`)
      if (file.buf.length > MAX_FILE) return m.reply('❌ File terlalu besar (maks 20 MB).')
      const base = (file.name || 'file').replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 60) || 'file'
      if (sub === 'zip') {
        const zip = new AdmZip()
        zip.addFile(base, file.buf)
        await sendDoc(zip.toBuffer(), `${base}.zip`, `📦 *Arsip ZIP*\n\nFile: ${base} (${(file.buf.length / 1024).toFixed(0)} KB)`)
        return
      }
      if (sub === 'gz') {
        const gz = zlib.gzipSync(file.buf)
        await sendDoc(gz, `${base}.gz`, `📦 *Arsip GZIP*\n\nFile: ${base} (${(file.buf.length / 1024).toFixed(0)} KB → ${gz.length} B)`)
        return
      }
      // tar
      const inPath = path.join(dir, base)
      const outPath = path.join(dir, `${base}.tar.gz`)
      fs.writeFileSync(inPath, file.buf)
      await run('tar', ['-czf', outPath, '-C', dir, base], { timeout: 60000 })
      await sendDoc(fs.readFileSync(outPath), `${base}.tar.gz`, `📦 *Arsip TAR.GZ*\n\nFile: ${base}`)
      return
    }
    if (sub === 'unzip' || sub === 'untar' || sub === 'ungz' || sub === 'list' || sub === 'info') {
      const file = await pickFile(m)
      if (!file) return m.reply(`📦 Reply file arsip.\n\n${help}`)
      if (file.buf.length > MAX_FILE) return m.reply('❌ File terlalu besar (maks 20 MB).')
      if (sub === 'ungz') {
        let out
        try { out = zlib.gunzipSync(file.buf) } catch { return m.reply('❌ File bukan GZIP yang valid.') }
        const name = (file.name || 'file.gz').replace(/\.gz$/i, '') || 'file'
        await sendDoc(out, name, `📦 *Extract GZIP*\n\nFile: ${name}`)
        return
      }
      if (sub === 'unzip' || sub === 'list' || sub === 'info') {
        let zip
        try { zip = new AdmZip(file.buf) } catch { return m.reply('❌ File bukan arsip ZIP yang valid.') }
        const entries = zip.getEntries().filter((e) => !e.isDirectory)
        if (sub === 'list' || sub === 'info') {
          if (!entries.length) return m.reply('📦 Arsip kosong.')
          const lines = [`📦 *Isi Arsip ZIP (${entries.length} file)*`, '']
          for (const e of entries.slice(0, 30)) lines.push(`• ${e.entryName} (${(e.header.size / 1024).toFixed(1)} KB)`)
          return m.reply(lines.join('\n'))
        }
        if (entries.length > MAX_ENTRIES) return m.reply(`⚠️ Arsip terlalu banyak file (${entries.length}). Maksimal ${MAX_ENTRIES} file.`)
        if (!entries.length) return m.reply('📦 Arsip kosong, tidak ada file untuk diextract.')
        let sent = 0
        for (const e of entries) {
          if (e.header.size > MAX_FILE) continue
          await sendDoc(e.getData(), path.basename(e.entryName), `📦 ${e.entryName}`)
          sent++
        }
        await m.reply(`✅ Extract ZIP selesai. ${sent} file terkirim.`)
        return
      }
      // untar
      const inPath = path.join(dir, 'in.tar.gz')
      fs.writeFileSync(inPath, file.buf)
      const outDir = path.join(dir, 'out')
      fs.mkdirSync(outDir)
      await run('tar', ['-xzf', inPath, '-C', outDir], { timeout: 60000 })
      const names = fs.readdirSync(outDir).filter((n) => fs.statSync(path.join(outDir, n)).isFile())
      if (!names.length) return m.reply('📦 Arsip kosong.')
      if (names.length > MAX_ENTRIES) return m.reply(`⚠️ Arsip terlalu banyak file (${names.length}). Maksimal ${MAX_ENTRIES} file.`)
      let sent = 0
      for (const n of names) {
        const buf = fs.readFileSync(path.join(outDir, n))
        if (buf.length > MAX_FILE) continue
        await sendDoc(buf, n, `📦 ${n}`)
        sent++
      }
      await m.reply(`✅ Extract TAR.GZ selesai. ${sent} file terkirim.`)
      return
    }
    return m.reply(`❌ Subcommand tidak dikenal.\n\n${help}`)
  } catch (e) {
    await m.reply(`📦 *Arsipfile*\n\nGagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* abaikan */ }
  }
}

handler.command = ['arsipfile', 'ars']
handler.help = ['arsipfile <zip|unzip|tar|untar|gz|ungz|list>']
handler.tags = ['tools']

module.exports = handler