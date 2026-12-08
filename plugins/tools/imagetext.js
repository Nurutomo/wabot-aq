// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-imagetext.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-imagetext.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-imagetext.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/imagetext.js): .imagetext (reply
// gambar) — OCR: baca teks dari gambar. Referensi memanggil tesseract
// lewat child_process; rewrite memakai tesseract.js (terinstal di bot)
// yang sama-sama tanpa key. Hasil: teks mentah apa adanya.
const { createWorker } = require('tesseract.js')

const MAX_BYTES = 10 * 1024 * 1024

async function pickImage(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const mime = String(q.mimetype || q.msg?.mimetype || '')
    if (/image/i.test(mime) || /imageMessage/.test(String(q.mtype || ''))) {
      const buf = await q.download()
      if (Buffer.isBuffer(buf) && buf.length > 100) return buf
    }
  }
  if (m.isMedia && typeof m.download === 'function') {
    const buf = await m.download()
    if (Buffer.isBuffer(buf) && buf.length > 100) return buf
  }
  return null
}

const config = {
  name: 'imagetext',
  alias: ['mgt'],
  category: 'tools',
  description: 'OCR: baca teks dari gambar (reply gambar)',
  usage: '.imagetext (reply gambar)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const src = await pickImage(m).catch(() => null)
  if (!src) return m.reply(`🔤 *Image to Text (OCR)*\n\nReply gambar yang berisi teks.\n\nContoh: ${p}imagetext (reply gambar)`)
  if (src.length > MAX_BYTES) return m.reply('❌ Gambar terlalu besar (maks 10 MB).')
  let worker = null
  try {
    worker = await createWorker('eng')
    const { data } = await worker.recognize(src)
    const text = String(data?.text || '').trim()
    if (!text) return m.reply('🔤 *Image to Text*\n\nTidak ada teks yang terdeteksi pada gambar.')
    await m.reply(`🔤 *Image to Text (OCR)*\n\n${text.slice(0, 3000)}`)
  } catch (e) {
    await m.reply(`🔤 *Image to Text*\n\n❌ OCR gagal: ${String(e?.message || e).slice(0, 200)}`)
  } finally {
    try { await worker?.terminate() } catch { /* abaikan */ }
  }
}

handler.command = ['imagetext', 'mgt']
handler.help = ['imagetext (reply gambar)']
handler.tags = ['tools']

module.exports = handler