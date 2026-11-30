// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-extracttext.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-extracttext.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-extracttext.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/extracttext.js): .extracttext (reply
// PDF/gambar) — ekstrak teks dari dokumen/gambar. Referensi memakai
// pdf-parse untuk PDF + AI vision (butuh API key AI yang tidak dimiliki
// bot) untuk gambar. Rewrite ini: gambar -> OCR lokal via tesseract.js
// (tanpa key) + pembersihan paragraf dan statistik kata; PDF -> dijawab
// jujur belum didukung (pdf-parse tidak terinstal di bot). Mode AI
// vision tetap BLOCKED (butuh key AI).
const { createWorker } = require('tesseract.js')

const MAX_BYTES = 10 * 1024 * 1024

async function pickMedia(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const mime = String(q.mimetype || q.msg?.mimetype || '')
    const buf = await q.download().catch(() => null)
    if (Buffer.isBuffer(buf) && buf.length > 100) return { buf, mime }
  }
  if (m.isMedia && typeof m.download === 'function') {
    const buf = await m.download().catch(() => null)
    if (Buffer.isBuffer(buf) && buf.length > 100) return { buf, mime: String(m.msg?.mimetype || '') }
  }
  return null
}

function cleanText(raw) {
  return String(raw || '')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0)
    .join('\n')
}

const config = {
  name: 'extracttext',
  alias: ['ext'],
  category: 'tools',
  description: 'Ekstrak teks dari gambar (OCR lokal)',
  usage: '.extracttext (reply gambar)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const picked = await pickMedia(m).catch(() => null)
  if (!picked) {
    return m.reply(`📄 *Extract Text*\n\nEkstrak teks dari gambar (OCR lokal, tanpa key).\n\nContoh: ${p}extracttext (reply gambar)\n\nCatatan: PDF belum didukung di bot ini (butuh pdf-parse), dan mode AI vision butuh API key AI.`)
  }
  if (/pdf/i.test(picked.mime) || /\.pdf$/i.test(String(m.quoted?.fileName || ''))) {
    return m.reply('📄 *Extract Text*\n\n❌ PDF belum didukung di bot ini (pdf-parse tidak terinstal).\nKirim screenshot halaman sebagai gambar, lalu pakai .extracttext lagi.')
  }
  if (picked.buf.length > MAX_BYTES) return m.reply('❌ File terlalu besar (maks 10 MB).')
  let worker = null
  try {
    worker = await createWorker('eng')
    const { data } = await worker.recognize(picked.buf)
    const text = cleanText(data?.text || '')
    if (!text) return m.reply('📄 *Extract Text*\n\nTidak ada teks yang bisa diekstrak. Gambar mungkin berisi tulisan tangan / terlalu blur.')
    const words = text.split(/\s+/).filter(Boolean).length
    const lines = text.split('\n').length
    await m.reply(`📄 *Extract Text*\n\n${text.slice(0, 3500)}\n\n—\n${words} kata • ${lines} baris • OCR lokal (tesseract.js)`)
  } catch (e) {
    await m.reply(`📄 *Extract Text*\n\n❌ Gagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { await worker?.terminate() } catch { /* abaikan */ }
  }
}

handler.command = ['extracttext', 'ext']
handler.help = ['extracttext (reply gambar)']
handler.tags = ['tools']

module.exports = handler