// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-aiwrite.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-aiwrite.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-aiwrite.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: podcast (smart/podcast.js) — generate naskah episode
// dari topik + simpan/list/baca episode; romantis (smart/romantis.js) —
// cerita romantis untuk 2 orang yang di-tag; notulen (tools/notulen.js) —
// susun notulen rapat dari catatan + kirim preview & PDF.
// AI teks memakai endpoint publik tanpa key (apiii-xrina.my.id/ai/blackbox-ai,
// pola Wave 1 other-B, terverifikasi live dari VPS) — bukan key Rara.
// PDF dibuat dengan pdfkit (terinstal di bot). Ditulis dari nol.
const PDFDocument = require('pdfkit')

const MEM = (globalThis.__raraOtherTools || (globalThis.__raraOtherTools = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherTools || typeof d.raraOtherTools !== 'object') d.raraOtherTools = {}
      return d.raraOtherTools
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const phone = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const AI_URL = 'https://apiii-xrina.my.id/ai/blackbox-ai'
async function askAI(prompt) {
  const q = String(prompt || '').trim()
  if (!q) throw new Error('prompt kosong')
  let lastErr = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 45000)
      let res
      try { res = await fetch(AI_URL + '?text=' + encodeURIComponent(q.slice(0, 4000)), { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal }) } finally { clearTimeout(timer) }
      const body = await res.text()
      let data = null
      try { data = JSON.parse(body) } catch {}
      const ans = (data && (data?.data?.response || data?.result || data?.answer || data?.data)) || ''
      if (typeof ans === 'string' && ans.trim()) return ans.trim()
      if (res.status === 403 || res.status === 429 || res.status >= 500) { lastErr = new Error('AI sibuk (HTTP ' + res.status + ')'); await sleep(1500 * (attempt + 1)); continue }
      throw new Error('AI tidak mengembalikan jawaban')
    } catch (e) {
      lastErr = e
      if (attempt < 2) await sleep(1200 * (attempt + 1))
    }
  }
  throw lastErr || new Error('AI gagal')
}
function getSock(m, ctx) { return ctx?.sock || ctx?.conn?.sock || (ctx?.conn && typeof ctx.conn.sendMessage === 'function' ? ctx.conn : null) }
function pdfBuffer(title, bodyText) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 })
    const chunks = []
    doc.on('data', (c) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    doc.fontSize(16).text(title, { align: 'center' })
    doc.moveDown()
    doc.fontSize(11).text(bodyText, { align: 'left' })
    doc.end()
  })
}

const config = {
  name: 'podcast',
  alias: ['podcast', 'romantis', 'notulen', 'pod', 'rom', 'notu'],
  category: 'other',
  description: 'Podcast (naskah AI), cerita romantis AI, notulen rapat + PDF',
  usage: '.podcast gen <topik> | .podcast list | .podcast <id> | .romantis @a @b | .notulen <catatan> | .notulen pdf (reply catatan)'
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'notu': 'notulen', 'pod': 'podcast', 'rom': 'romantis' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')
  const s = store()
  if (!s.podcast) s.podcast = { episodes: [], seq: 0 }

  if (cmd === 'podcast') {
    const [subRaw, ...restArr] = text.split(' ')
    const sub = (subRaw || '').toLowerCase()
    const arg = esc(restArr.join(' '))
    if (sub === 'gen') {
      if (!arg) return m.reply('🎙️ *Podcast*\n\nFormat: ' + p + 'podcast gen <topik>\n\nContoh: ' + p + 'podcast gen Teknologi AI di Indonesia')
      try {
        const script = await askAI('Buatkan naskah podcast berbahasa Indonesia tentang "' + arg + '": pembukaan yang menarik, 3 segmen pembahasan, dan penutup. Durasi baca sekitar 3-5 menit. Gunakan gaya santai.')
        const id = ++s.podcast.seq
        s.podcast.episodes.push({ id, topic: arg, script, createdAt: Date.now() })
        saveDb()
        return m.reply('🎙️ *Podcast #' + id + ': ' + arg + '*\n\n' + script.slice(0, 3000))
      } catch (e) { return m.reply('❌ Gagal generate nih, coba lagi ya (' + String(e?.message || e).slice(0, 80) + ')') }
    }
    if (sub === 'list') {
      const eps = s.podcast.episodes.slice(-10).reverse()
      if (!eps.length) return m.reply('🎙️ Belum ada episode. Ketik ' + p + 'podcast gen <topik>.')
      const list = eps.map((e) => '#' + e.id + ' ' + e.topic + ' - ' + new Date(e.createdAt).toLocaleDateString('id-ID')).join('\n')
      return m.reply('🎙️ *Podcast — Episode terakhir:*\n\n' + list)
    }
    if (/^\d+$/.test(sub)) {
      const ep = s.podcast.episodes.find((e) => e.id === parseInt(sub, 10))
      if (!ep) return m.reply('🎙️ Episode tidak ditemukan.')
      return m.reply('🎙️ *Podcast #' + ep.id + ': ' + ep.topic + '*\n\n' + ep.script.slice(0, 3000))
    }
    return m.reply('🎙️ *Podcast*\n\n' + p + 'podcast gen <topik> — buat episode\n' + p + 'podcast list — daftar episode\n' + p + 'podcast <id> — baca episode')
  }

  if (cmd === 'romantis') {
    const men = Array.isArray(m.mentionedJid) ? m.mentionedJid : []
    if (men.length < 2) return m.reply('💖 *Romantis*\n\nTag 2 orang.\n\nContoh: ' + p + 'romantis @user1 @user2')
    const [a, b] = men
    const n1 = a === m.sender ? (m.pushName || phone(a)) : phone(a)
    const n2 = b === m.sender ? (m.pushName || phone(b)) : phone(b)
    try {
      const story = await askAI('Buatkan cerita romantis singkat berbahasa Indonesia (8-12 kalimat) tentang ' + n1 + ' dan ' + n2 + ' yang bertemu secara tidak sengaja. Hangat, manis, dan tidak berlebihan.')
      return m.reply('💖 *Kisah ' + n1 + ' & ' + n2 + '*\n\n' + story)
    } catch (e) { return m.reply('❌ Yah, gagal bikin ceritanya nih 😵\nCoba lagi yuk! (' + String(e?.message || e).slice(0, 80) + ')') }
  }

  if (cmd === 'notulen') {
    let notes = text
    if (!notes && m.quoted) notes = esc(m.quoted.text || m.quoted.caption || '')
    const wantPdf = /^pdf\b/i.test(notes)
    if (wantPdf) notes = esc(notes.replace(/^pdf\b/i, ''))
    if (!notes || notes.length < 20) return m.reply('📋 *Notulen*\n\nKirim catatan meeting (min. 20 karakter).\n\nContoh: ' + p + 'notulen Rapat Senin: bahas anggaran, diputuskan naik 10%, Budi jadi PIC laporan.\n\nTambah `pdf` di depan untuk kirim PDF: ' + p + 'notulen pdf <catatan>')
    try {
      const result = await askAI('Susun notulen rapat berbahasa Indonesia dari catatan berikut. Format: Judul, Tanggal hari ini, Agenda, Pembahasan, Keputusan, Tindak Lanjut (dengan penanggung jawab bila disebut). Catatan: ' + notes)
      const preview = result.slice(0, 2500)
      await m.reply('📋 *Notulen Meeting*\n\n' + preview)
      if (wantPdf) {
        const sock = getSock(m, ctx)
        if (!sock) return m.reply('📋 PDF tidak bisa dikirim (sock tidak tersedia).')
        const buf = await pdfBuffer('Notulen Meeting', result)
        await sock.sendMessage(m.chat, { document: buf, fileName: 'notulen-' + Date.now() + '.pdf', mimetype: 'application/pdf', caption: 'Notulen Meeting (PDF)' }, { quoted: m })
      }
      return null
    } catch (e) { return m.reply('❌ Gagal generate notulen. Coba dengan catatan yang lebih lengkap. (' + String(e?.message || e).slice(0, 80) + ')') }
  }

  return m.reply('✍️ *AI Write*\n\n' + p + 'podcast gen <topik>\n' + p + 'romantis @a @b\n' + p + 'notulen <catatan>')
}

handler.command = ['podcast', 'romantis', 'notulen', 'notu', 'pod', 'rom']
handler.help = ['podcast gen <topik>', 'podcast list', 'romantis @a @b', 'notulen <catatan>', 'notulen pdf <catatan>']
handler.tags = ['other']
module.exports = handler