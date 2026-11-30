// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-transdoc.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-transdoc.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-transdoc.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/transdoc.js): terjemahkan dokumen
// (TXT/MD/DOCX/PDF) ke bahasa lain. Implementasi ini ditulis dari nol:
// terjemahan via MyMemory public API (tanpa key); ekstraksi teks lokal —
// TXT/MD langsung, DOCX via unzip XML (Node zlib, tanpa mammoth), PDF tidak
// didukung (pdf-parse tidak terpasang di VPS) dan dilaporkan jelas.
const zlib = require('node:zlib')

const LANGS = { inggris: 'en', english: 'en', en: 'en', indonesia: 'id', indo: 'id', id: 'id', jawa: 'jv', jv: 'jv', sunda: 'su', su: 'su', arab: 'ar', ar: 'ar', jepang: 'ja', ja: 'ja', korea: 'ko', ko: 'ko', cina: 'zh-CN', zh: 'zh-CN', spanyol: 'es', es: 'es', perancis: 'fr', prancis: 'fr', fr: 'fr', jerman: 'de', de: 'de', rusia: 'ru', ru: 'ru', melayu: 'ms', ms: 'ms', thailand: 'th', th: 'th', vietnam: 'vi', vi: 'vi', hindi: 'hi', hi: 'hi', turki: 'tr', tr: 'tr', portugis: 'pt', pt: 'pt', italia: 'it', it: 'it', belanda: 'nl', nl: 'nl' }
const config = {
  name: 'transdoc',
  alias: ['transdok', 'transdokumen', 'translatedoc', 'toc', 'trak', 'trac'],
  category: 'tools',
  description: 'Terjemahkan dokumen TXT/MD/DOCX ke bahasa lain (MyMemory, tanpa key)',
  usage: '.transdoc <bahasa> (reply dokumen)'
}

function extractDocx(buf) {
  // DOCX = ZIP; cari word/document.xml, inflate, ambil isi <w:t>
  let off = 0
  while (true) {
    const sig = buf.readUInt32LE(off)
    if (sig !== 0x04034b50) break
    const method = buf.readUInt16LE(off + 8)
    const compSize = buf.readUInt32LE(off + 18)
    const nameLen = buf.readUInt16LE(off + 26)
    const extraLen = buf.readUInt16LE(off + 28)
    const name = buf.subarray(off + 30, off + 30 + nameLen).toString('utf8')
    const dataStart = off + 30 + nameLen + extraLen
    if (name === 'word/document.xml') {
      const raw = buf.subarray(dataStart, dataStart + compSize)
      const xml = method === 8 ? zlib.inflateRawSync(raw).toString('utf8') : raw.toString('utf8')
      const texts = [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((x) => x[1])
      const paras = xml.split(/<w:p[ >]/).slice(1).map((p) => [...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((x) => x[1]).join(''))
      return (paras.length ? paras : texts).join('\n')
    }
    off = dataStart + compSize
    if (off >= buf.length) break
  }
  throw new Error('word/document.xml tidak ditemukan di file DOCX')
}
async function translate(text, target) {
  const chunks = []
  let cur = ''
  for (const para of text.split('\n')) {
    if ((cur + '\n' + para).length > 450) { chunks.push(cur); cur = para } else cur = cur ? cur + '\n' + para : para
  }
  if (cur) chunks.push(cur)
  const out = []
  for (const c of chunks) {
    if (!c.trim()) { out.push(c); continue }
    const res = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(c) + '&langpair=id|' + encodeURIComponent(target), { signal: AbortSignal.timeout(30000) })
    if (!res.ok) throw new Error('MyMemory HTTP ' + res.status)
    const j = await res.json()
    const t = j?.responseData?.translatedText
    if (!t) throw new Error('MyMemory tidak mengembalikan terjemahan')
    out.push(t)
  }
  return out.join('\n')
}

async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const q = m.quoted
  try {
    const lang = LANGS[(arg.split(/\s+/)[0] || '').toLowerCase()]
    if (!lang) {
      await m.reply('Contoh: .transdoc <bahasa> (reply dokumen)\nContoh: .transdoc inggris (reply file .txt/.md/.docx)\nBahasa: inggris, indonesia, jawa, sunda, arab, jepang, korea, cina, spanyol, perancis, jerman, rusia, melayu, thailand, vietnam, hindi, turki, portugis, italia, belanda')
      return
    }
    const name = String(q?.fileName || q?.filename || '').toLowerCase()
    const mime = String(q?.mimetype || '')
    const isText = name.endsWith('.txt') || name.endsWith('.md') || mime.startsWith('text/')
    const isDocx = name.endsWith('.docx') || mime.includes('officedocument.wordprocessingml')
    const isPdf = name.endsWith('.pdf') || mime === 'application/pdf'
    if (!q || (!isText && !isDocx && !isPdf)) {
      await m.reply('Reply dokumen TXT, MD, atau DOCX dulu, lalu ketik .transdoc <bahasa>.')
      return
    }
    if (isPdf) { await m.reply('Maaf, terjemahan PDF belum didukung di bot ini (tidak ada parser PDF). Pakai file TXT, MD, atau DOCX.'); return }
    const buffer = q.buffer || (q.url ? Buffer.from(await (await fetch(q.url, { signal: AbortSignal.timeout(30000) })).arrayBuffer()) : null)
    if (!buffer || !buffer.length) { await m.reply('Dokumennya tidak bisa diunduh.'); return }
    const raw = isDocx ? extractDocx(buffer) : buffer.toString('utf8')
    if (!raw.trim()) { await m.reply('Dokumen kosong / tidak ada teks yang bisa diterjemahkan.'); return }
    if (raw.length > 20000) { await m.reply('Dokumen terlalu panjang (maks 20.000 karakter).'); return }
    const result = await translate(raw, lang)
    await m.reply(`Terjemahan → ${lang}:\n\n${result.slice(0, 3500)}${result.length > 3500 ? '\n…(dipotong)' : ''}`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['transdoc <bahasa> (reply dokumen)']
handler.tags = ['tools']

module.exports = handler