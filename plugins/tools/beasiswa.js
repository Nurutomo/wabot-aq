// Migrated from plugins-foreign/rara-rewrite/rara-otherB-beasiswa.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-beasiswa.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-beasiswa.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/education/scholarship.js): Cari info beasiswa S1/S2/S3/D3: tampilkan daftar beasiswa dari sumber yang masih hidup (cek 2026-11-29: API beasiswaindonesia.com 404, beasiswakaltim.com tidak terjangkau) — rewrite memakai pencarian web DuckDuckGo sebagai jalur utama + API bila hidup kembali.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Jalur Google scrape pada referensi rapuh dan sering diblok; tidak dipakai. Hasil berupa judul + link sumber.

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const axios = require('axios')

const config = {
  name: 'beasiswa',
  alias: ['beasiswa', 'bea'],
  category: 'education',
  description: 'Cari info beasiswa S1/S2/S3',
  usage: '.beasiswa [s1|s2|s3|d3|terdekat]'
}
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const LEVEL_Q = { s1: 'beasiswa S1 Indonesia terbaru', s2: 'beasiswa S2 magister Indonesia terbaru', s3: 'beasiswa S3 doktor Indonesia terbaru', d3: 'beasiswa D3 diploma Indonesia terbaru', sarjana: 'beasiswa sarjana Indonesia terbaru', magister: 'beasiswa S2 magister Indonesia terbaru', doktor: 'beasiswa S3 doktor Indonesia terbaru', diploma: 'beasiswa D3 diploma Indonesia terbaru' }

async function tryApiScholarships(level) {
  try {
    const res = await axios.get('https://beasiswaindonesia.com/api/scholarships', { params: { limit: 10, level: level || '' }, timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const arr = Array.isArray(res.data) ? res.data : res.data?.data
    if (res.status === 200 && Array.isArray(arr) && arr.length) {
      return arr.slice(0, 8).map((x) => ({ title: x.title || x.name || 'Beasiswa', link: x.url || x.link || 'https://beasiswaindonesia.com', extra: (x.deadline ? 'Deadline: ' + x.deadline : '') }))
    }
  } catch {}
  return null
}

async function ddgSearch(query) {
  const res = await axios.get('https://html.duckduckgo.com/html/', { params: { q: query }, timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status !== 200 || typeof res.data !== 'string') return []
  const out = []
  const re = /<a[^>]+class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gs
  let m
  while ((m = re.exec(res.data)) && out.length < 8) {
    const link = m[1].replace(/&amp;/g, '&')
    const title = m[2].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").trim()
    if (title && /^https?:\/\//.test(link)) out.push({ title, link })
  }
  return out
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const arg = esc(ctx.text ?? '').split(/\s+/)[0]?.toLowerCase() || ''
  const level = ['s1', 's2', 's3', 'd3', 'sarjana', 'magister', 'doktor', 'diploma'].includes(arg) ? arg : ''
  const query = LEVEL_Q[level] || 'beasiswa Indonesia terbaru 2026'
  try {
    let results = await tryApiScholarships(level)
    let source = 'beasiswaindonesia.com'
    if (!results) {
      results = await ddgSearch(query)
      source = 'pencarian web (DuckDuckGo)'
    }
    if (!results || !results.length) {
      return m.reply('🎓 *Beasiswa*\n\nMaaf, tidak ada hasil untuk "' + query + '" saat ini.\nCoba lagi nanti atau cek langsung: https://beasiswaindonesia.com')
    }
    let text = '🎓 *Info Beasiswa' + (level ? ' ' + level.toUpperCase() : '') + '*\n(sumber: ' + source + ')\n\n'
    results.forEach((r, i) => {
      text += (i + 1) + '. ' + r.title.slice(0, 100) + '\n   ' + r.link.slice(0, 120) + (r.extra ? '\n   ' + r.extra : '') + '\n'
    })
    text += '\nFilter: ' + p + 'beasiswa s1|s2|s3|d3'
    return m.reply(text)
  } catch (e) {
    return m.reply('❌ Gagal mencari beasiswa: ' + String(e?.message || e).slice(0, 180))
  }
}

handler.command = ['beasiswa', 'bea']
handler.help = ['beasiswa [s1|s2|s3|d3]']
handler.tags = ['education']
module.exports = handler