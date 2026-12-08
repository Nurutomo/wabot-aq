// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-location.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-location.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-location.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/locationsearch.js): cari lokasi/tempat lalu
// kirim pin map (OpenStreetMap/Nominatim). Implementasi ini ditulis dari nol:
// Nominatim public API (tanpa key) + kirim location message Baileys.
// Alias 'cari' DIHAPUS (bentrok dengan plugin yang sudah termuat).
// Alias 'mapsearch' DITRIM 2026-11-29 (cek dispatch gabungan Wave 1: bentrok dgn rara-otherA-mapss.js — mapsearch tetap di sana).
const UA = 'wabot-toolsA/1.0 (kontak: owner bot)'
const config = {
  name: 'locationsearch',
  alias: ['carilokasi', 'findplace', 'loca', 'crl', 'fn'],
  category: 'tools',
  description: 'Cari lokasi/tempat + kirim pin map (OpenStreetMap Nominatim, tanpa key)',
  usage: '.locationsearch <nama tempat>'
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const command = String(ctx.command || m.command || '').toLowerCase()
  try {
    if (!arg) { await m.reply('Contoh: .locationsearch <nama tempat>\nContoh: .locationsearch Monas Jakarta'); return }
    const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=' + encodeURIComponent(arg)
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) })
    if (!res.ok) throw new Error('Nominatim HTTP ' + res.status)
    const list = await res.json()
    if (!Array.isArray(list) || !list.length) { await m.reply('Lokasi tidak ditemukan: ' + arg); return }
    const top = list[0]
    const lat = parseFloat(top.lat); const lon = parseFloat(top.lon)
    const lines = list.slice(0, 5).map((p, i) => `${i + 1}. ${p.display_name}`).join('\n')
    try {
      await sock.sendMessage(m.chat, { location: { degreesLatitude: lat, degreesLongitude: lon, name: String(top.display_name || arg).slice(0, 100) } }, { quoted: m })
    } catch {}
    await m.reply(`Lokasi: ${top.display_name}\nKoordinat: ${lat}, ${lon}\nPeta: https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}\n\nHasil lain:\n${lines}`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['locationsearch <nama tempat>']
handler.tags = ['tools']

module.exports = handler