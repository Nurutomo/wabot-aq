// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-transfoto.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-transfoto.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-transfoto.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/transfoto.js): terjemahkan teks di dalam
// gambar (OCR lokal + translate). Implementasi ini ditulis dari nol: OCR via
// tesseract.js (terpasang di VPS), terjemahan via MyMemory public API (tanpa key).
const Tesseract = require('tesseract.js')

const LANGS = { inggris: 'en', english: 'en', en: 'en', indonesia: 'id', indo: 'id', id: 'id', jawa: 'jv', jv: 'jv', sunda: 'su', su: 'su', arab: 'ar', ar: 'ar', jepang: 'ja', ja: 'ja', korea: 'ko', ko: 'ko', cina: 'zh-CN', zh: 'zh-CN', spanyol: 'es', es: 'es', perancis: 'fr', prancis: 'fr', fr: 'fr', jerman: 'de', de: 'de', rusia: 'ru', ru: 'ru', melayu: 'ms', ms: 'ms', thailand: 'th', th: 'th', vietnam: 'vi', vi: 'vi', hindi: 'hi', hi: 'hi', turki: 'tr', tr: 'tr', portugis: 'pt', pt: 'pt', italia: 'it', it: 'it', belanda: 'nl', nl: 'nl' }
const config = {
  name: 'transfoto',
  alias: ['transgambar', 'transimage', 'transpic', 'tto', 'trar', 'tge'],
  category: 'tools',
  description: 'Terjemahkan teks di dalam gambar (OCR lokal + MyMemory, tanpa key)',
  usage: '.transfoto <bahasa> (reply gambar)'
}

async function translate(text, target) {
  const res = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text.slice(0, 450)) + '&langpair=id|' + encodeURIComponent(target), { signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw new Error('MyMemory HTTP ' + res.status)
  const j = await res.json()
  return j?.responseData?.translatedText || ''
}

async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const parts = arg.split(/\s+/)
  try {
    const lang = LANGS[(parts[0] || '').toLowerCase()]
    if (!lang) {
      await m.reply('Contoh: .transfoto <bahasa> (reply gambar)\nContoh: .transfoto inggris (reply foto berisi teks)\nBahasa: inggris, indonesia, jawa, sunda, arab, jepang, korea, cina, spanyol, perancis, jerman, rusia, melayu, thailand, vietnam, hindi, turki, portugis, italia, belanda')
      return
    }
    const q = m.quoted
    let buf = null
    if (q?.buffer && Buffer.isBuffer(q.buffer)) buf = q.buffer
    else if (q?.url) buf = Buffer.from(await (await fetch(q.url, { signal: AbortSignal.timeout(30000) })).arrayBuffer())
    else if (/^https?:\/\//i.test(parts[1] || '')) buf = Buffer.from(await (await fetch(parts[1], { signal: AbortSignal.timeout(30000) })).arrayBuffer())
    if (!buf || buf.length < 100) { await m.reply('Reply gambar dulu (atau sertakan URL gambar), lalu ketik .transfoto <bahasa>.'); return }
    const ocrLang = (parts[1] && !/^https?:\/\//i.test(parts[1]) ? parts[1] : 'eng+ind')
    const result = await Tesseract.recognize(buf, ocrLang, { logger: () => {} })
    const raw = String(result?.data?.text || '').trim()
    if (!raw) { await m.reply('Tidak ada teks yang terbaca di gambar itu.'); return }
    const translated = await translate(raw, lang)
    await m.reply(`Teks di gambar:\n${raw.slice(0, 1500)}\n\nTerjemahan → ${lang}:\n${(translated || '(gagal diterjemahkan)').slice(0, 1500)}`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['transfoto <bahasa> (reply gambar)']
handler.tags = ['tools']

module.exports = handler