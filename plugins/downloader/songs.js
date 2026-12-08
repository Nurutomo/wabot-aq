// Migrated from plugins-foreign/rara-rewrite/rara-dl-songs.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-songs.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-songs.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/songs.js): .songs/.playmusic <judul> —
// cari lagu di iTunes Search API (tanpa key, publik), kirim preview audio
// 30 detik dari hasil pertama + daftar 5 hasil (judul - artis, album).
// Rewrite memakai axios GET ke https://itunes.apple.com/search (dicek LIVE
// 200 dari VPS). CATATAN: alias 'play' di referensi tidak dipakai — bukan
// bagian dari ref.commands klaster ini (dan rawan bentrok).
const axios = require('axios')

const ITUNES = 'https://itunes.apple.com/search'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const config = {
  name: 'songs',
  alias: ['playmusic', 'plym'],
  category: 'download',
  description: 'Cari & preview lagu dari iTunes',
  usage: '.songs <judul lagu>'
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const query = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!query) return m.reply(`🎵 *Songs*\n\nContoh: ${p}songs Bohemian Rhapsody`)
  try {
    const res = await axios.get(ITUNES, {
      params: { term: query, limit: 5, media: 'music' },
      timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true
    })
    const results = res.data?.results || []
    if (!results.length) return m.reply('❌ Lagu tidak ditemukan!')
    const first = results[0]
    if (first.previewUrl) {
      await sock.sendMessage(m.chat, { audio: { url: first.previewUrl }, mimetype: 'audio/mpeg' }, { quoted: m })
    }
    const lines = [`🎵 *Hasil: ${query}*`, '']
    results.forEach((t, i) => {
      lines.push(`${i + 1}. ${t.trackName} - ${t.artistName}`)
      lines.push(`   Album: ${t.collectionName || 'Unknown'}`)
    })
    lines.push('', '_(Preview 30 detik dari iTunes)_')
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`❌ Songs gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['songs', 'playmusic', 'plym']
handler.help = ['songs <judul lagu>']
handler.tags = ['downloader']

module.exports = handler