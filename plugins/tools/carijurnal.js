// Migrated from plugins-foreign/rara-rewrite/rara-otherB-carijurnal.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-carijurnal.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-carijurnal.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/education/journalfinder.js): Cari jurnal/paper akademik lewat OpenAlex API (tanpa key, diverifikasi live 200 dari VPS): tampilkan judul, penulis pertama, tahun, dan link DOI/OpenAlex (maks. 5).
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// 

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const axios = require('axios')

const config = {
  name: 'carijurnal',
  alias: ['carijurnal', 'crj'],
  category: 'education',
  description: 'Cari jurnal/paper akademik via OpenAlex',
  usage: '.carijurnal <kata kunci>'
}
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const q = esc(ctx.text ?? '')
  if (!q) return m.reply('📚 *Cari Jurnal*\n\nCari paper akademik lewat OpenAlex (jutaan paper, gratis).\n\nCara pakai: ' + p + 'carijurnal <kata kunci>\nContoh: ' + p + 'carijurnal machine learning pendidikan')
  try {
    const res = await axios.get('https://api.openalex.org/works', { params: { search: q, 'per-page': 5 }, timeout: 30000, headers: { 'User-Agent': UA, Accept: 'application/json' }, validateStatus: () => true })
    const list = res.data?.results
    if (res.status !== 200 || !Array.isArray(list) || !list.length) throw new Error('tidak ada hasil (HTTP ' + res.status + ')')
    let text = '📚 *Hasil Jurnal: "' + q + '"*\n\n'
    list.forEach((w, i) => {
      const title = String(w.title || 'Tanpa judul').replace(/\s+/g, ' ').trim().slice(0, 120)
      const author = w.authorships?.[0]?.author?.display_name || '—'
      const year = w.publication_year || '—'
      const link = w.doi || w.id || ''
      text += (i + 1) + '. ' + title + '\n   👤 ' + author + ' • 📅 ' + year + (link ? '\n   🔗 ' + String(link).slice(0, 120) : '') + '\n'
    })
    return m.reply(text)
  } catch (e) {
    return m.reply('❌ Gagal mencari jurnal: ' + String(e?.message || e).slice(0, 180))
  }
}

handler.command = ['carijurnal', 'crj']
handler.help = ['carijurnal <kata kunci>']
handler.tags = ['education']
module.exports = handler