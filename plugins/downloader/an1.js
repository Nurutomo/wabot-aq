// Migrated from plugins-foreign/rara-rewrite/rara-dl-an1.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-an1.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-an1.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/an1.js): .an1/.an1dl <nama game> —
// cari game mod di an1.com (scrape langsung, tanpa API key), tampilkan
// maks 8 hasil (judul + link). Bila input berupa link halaman AN1, ambil
// daftar link unduhan (.apk/download) + versi + ukuran dari halaman itu.
// Rewrite memakai axios + cheerio (keduanya tersedia di node_modules bot)
// dengan selektor ditulis sendiri. an1.com dicek LIVE 200 dari VPS.
const axios = require('axios')
const cheerio = require('cheerio')

const BASE = 'https://an1.com'
const UA = 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'

const config = {
  name: 'an1',
  alias: ['an1dl'],
  category: 'download',
  description: 'Cari game mod di AN1 (judul + link unduhan)',
  usage: '.an1 <nama game> | .an1dl <link halaman AN1>'
}

async function searchAn1(query) {
  const { data } = await axios.get(`${BASE}/?s=${encodeURIComponent(query)}`, {
    headers: { 'User-Agent': UA }, timeout: 20000, validateStatus: () => true
  })
  if (typeof data !== 'string') return []
  const $ = cheerio.load(data)
  const out = []
  const seen = new Set()
  $('article a[href], .post-item a[href], h2 a[href], h3 a[href]').each((_, el) => {
    const link = $(el).attr('href')
    const title = $(el).text().trim().replace(/\s+/g, ' ')
    if (link && title && title.length > 3 && link.includes('an1.com') && !seen.has(link)) {
      seen.add(link)
      out.push({ title: title.slice(0, 100), url: link.startsWith('http') ? link : BASE + link })
    }
  })
  if (!out.length) {
    $('a[href*=".html"]').each((_, el) => {
      const link = $(el).attr('href')
      const title = $(el).text().trim().replace(/\s+/g, ' ')
      if (link && title && title.length > 3 && link.includes('an1.com') && !seen.has(link)) {
        seen.add(link)
        out.push({ title: title.slice(0, 100), url: link.startsWith('http') ? link : BASE + link })
      }
    })
  }
  return out
}

async function downloadPage(url) {
  const { data } = await axios.get(url, { headers: { 'User-Agent': UA }, timeout: 20000, validateStatus: () => true })
  if (typeof data !== 'string') return { links: [], version: '', size: '' }
  const $ = cheerio.load(data)
  const links = []
  const seen = new Set()
  $('a[href]').each((_, el) => {
    const link = $(el).attr('href') || ''
    const text = $(el).text().trim().replace(/\s+/g, ' ').slice(0, 60)
    if ((link.includes('.apk') || /download/i.test(link)) && !seen.has(link)) {
      seen.add(link)
      links.push({ text: text || 'Download', url: link.startsWith('http') ? link : BASE + link })
    }
  })
  const version = $('.version, .info-version').first().text().trim().slice(0, 40)
  const size = $('.size, .info-size').first().text().trim().slice(0, 40)
  return { links, version, size }
}

async function handler(m, ctx = {}) {
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`🎮 *AN1 — Cari Game Mod*\n\nContoh: ${p}an1 minecraft\n${p}an1dl <link halaman AN1>`)
  try {
    if (/^https?:\/\/\S+$/i.test(arg) && /an1\.com/i.test(arg)) {
      const { links, version, size } = await downloadPage(arg)
      if (!links.length) return m.reply('❌ Tidak ada link unduhan di halaman itu.')
      const lines = [`📥 *AN1 Download*`, version ? `Versi: ${version}` : '', size ? `Ukuran: ${size}` : '', '']
      links.slice(0, 8).forEach((l, i) => lines.push(`${i + 1}. ${l.text}\n${l.url}`))
      return m.reply(lines.filter(Boolean).join('\n'))
    }
    const results = await searchAn1(arg)
    if (!results.length) return m.reply(`❌ Game tidak ditemukan untuk: *${arg}*`)
    const lines = [`🎮 *Hasil AN1: ${arg}*`, '']
    results.slice(0, 8).forEach((r, i) => lines.push(`${i + 1}. ${r.title}\n${r.url}`))
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`❌ AN1 gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['an1', 'an1dl']
handler.help = ['an1 <nama game>', 'an1dl <link AN1>']
handler.tags = ['downloader']

module.exports = handler