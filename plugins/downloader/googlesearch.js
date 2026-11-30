// Migrated from plugins-foreign/rara-rewrite/rara-dl-googlesearch.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-googlesearch.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-googlesearch.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/googlesearch.js): .googlesearch/.gsearch
// <query> — cari via DuckDuckGo HTML (tanpa API key), tampilkan maks 5 hasil
// (judul + cuplikan + URL). Rewrite memakai axios POST ke
// https://html.duckduckgo.com/html/ (dicek LIVE 202 dari VPS) dengan parser
// regex sendiri atas markup hasil DDG.
// CATATAN: alias 'google' di referensi tidak dipakai — bukan bagian dari
// ref.commands klaster ini.
const axios = require('axios')

const DDG = 'https://html.duckduckgo.com/html/'
const UA = 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'

const config = {
  name: 'googlesearch',
  alias: ['gsearch', 'ggl', 'gse'],
  category: 'download',
  description: 'Cari di Google via DuckDuckGo (tanpa API key)',
  usage: '.googlesearch <kata kunci>'
}

const stripTags = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()

async function ddgSearch(query) {
  const { data } = await axios.post(DDG, `q=${encodeURIComponent(query)}`, {
    headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 20000, validateStatus: () => true
  })
  if (typeof data !== 'string') return []
  const links = [...data.matchAll(/result__a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)]
  const snippets = [...data.matchAll(/result__snippet[^>]*>(.*?)<\/a>/g)]
  const out = []
  links.forEach((match, i) => {
    let url = match[1] || ''
    if (url.includes('uddg=')) {
      try { url = decodeURIComponent(url.split('uddg=')[1].split('&')[0]) } catch {}
    }
    const title = stripTags(match[2])
    const snippet = stripTags(snippets[i]?.[1] || '')
    if (title && /^https?:\/\//.test(url)) out.push({ title, url, snippet })
  })
  return out
}

async function handler(m, ctx = {}) {
  const query = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!query) return m.reply(`🔍 *Google Search*\n\nContoh: ${p}googlesearch cara membuat nasi goreng`)
  try {
    const results = await ddgSearch(query)
    if (!results.length) return m.reply(`❌ Tidak ada hasil untuk: *${query}*`)
    const lines = [`🔍 *Google Search — ${query}*`, '']
    results.slice(0, 5).forEach((r, i) => {
      lines.push(`${i + 1}. ${r.title}`)
      if (r.snippet) lines.push(r.snippet.slice(0, 120))
      lines.push(r.url, '')
    })
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`❌ Google Search gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['googlesearch', 'gsearch', 'ggl', 'gse']
handler.help = ['googlesearch <kata kunci>']
handler.tags = ['downloader']

module.exports = handler