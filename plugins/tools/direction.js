// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-direction.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-direction.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-direction.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/direction.js): .direction <dari> | <ke> —
// geocode kedua tempat lalu beri tautan rute OpenStreetMap. Rewrite menambah
// ringkasan rute (jarak + durasi) dari OSRM demo server (gratis, tanpa key)
// bila tersedia; bila OSRM gagal, tetap kirim tautan rute OSM.
// Geocoding memakai Photon (Nominatim 403 dari IP VPS ini).
const axios = require('axios')

const UA = 'wabot-aq/1.0 (direction tool)'
const PHOTON = 'https://photon.komoot.io/api/'
const OSRM = 'https://router.project-osrm.org/route/v1/driving/'

async function geocodeOne(q) {
  const res = await axios.get(PHOTON, { params: { q, limit: 1, lang: 'id' }, timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status === 200 && Array.isArray(res.data?.features) && res.data.features.length) {
    const f = res.data.features[0]
    const p = f.properties || {}
    const parts = [p.name, p.city, p.state, p.country].filter(Boolean)
    return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], name: parts.join(', ') || p.name || q }
  }
  const nom = await axios.get('https://nominatim.openstreetmap.org/search', { params: { q, format: 'json', limit: 1, 'accept-language': 'id' }, timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true }).catch(() => null)
  if (nom?.status === 200 && Array.isArray(nom.data) && nom.data.length) {
    const r = nom.data[0]
    return { lat: parseFloat(r.lat), lon: parseFloat(r.lon), name: r.display_name }
  }
  return null
}

const config = {
  name: 'direction',
  alias: ['dire'],
  category: 'tools',
  description: 'Rute & jarak antara dua tempat (OSM)',
  usage: '.direction <dari> | <ke>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? m.text ?? '').trim()
  if (!raw || !raw.includes('|')) {
    return m.reply(`🧭 *Direction*\n\nRute dari satu tempat ke tempat lain.\n\nContoh: ${p}direction Monas Jakarta | Bandung`)
  }
  const [fromQ, toQ] = raw.split('|').map((s) => s.trim())
  if (!fromQ || !toQ) return m.reply(`❌ Butuh asal dan tujuan.\nContoh: ${p}direction Monas Jakarta | Bandung`)
  try {
    const [from, to] = [await geocodeOne(fromQ), await geocodeOne(toQ)]
    if (!from) return m.reply(`❌ Tempat asal "${fromQ}" tidak ditemukan.`)
    if (!to) return m.reply(`❌ Tujuan "${toQ}" tidak ditemukan.`)
    const lines = [
      `🧭 *Rute: ${fromQ} → ${toQ}*`, '',
      `Dari: ${from.name} (${from.lat}, ${from.lon})`,
      `Ke: ${to.name} (${to.lat}, ${to.lon})`, ''
    ]
    try {
      const r = await axios.get(`${OSRM}${from.lon},${from.lat};${to.lon},${to.lat}`, {
        params: { overview: 'false' }, timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true
      })
      const route = r.data?.routes?.[0]
      if (r.status === 200 && route) {
        const km = (route.distance / 1000).toFixed(1)
        const mins = Math.round(route.duration / 60)
        const hours = Math.floor(mins / 60)
        const dur = hours ? `${hours} jam ${mins % 60} mnt` : `${mins} mnt`
        lines.push(`Jarak (jalan): ${km} km`)
        lines.push(`Durasi (mobil): ${dur}`)
        lines.push('')
      }
    } catch { /* rute ringkas opsional */ }
    lines.push(`Rute OSM: https://www.openstreetmap.org/directions?from=${from.lat}%2C${from.lon}&to=${to.lat}%2C${to.lon}`)
    lines.push(`Google Maps: https://www.google.com/maps/dir/${from.lat},${from.lon}/${to.lat},${to.lon}`)
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`🧭 *Direction*\n\nError: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['direction', 'dire']
handler.help = ['direction <dari> | <ke>']
handler.tags = ['tools']

module.exports = handler