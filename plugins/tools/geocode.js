// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-geocode.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-geocode.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-geocode.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/geocode.js): .geocode <tempat> — cari
// koordinat + alamat lengkap suatu tempat, sertakan link peta OSM.
// Referensi memakai Nominatim; dari VPS IP ini Nominatim mengembalikan 403,
// jadi rewrite memakai Photon (photon.komoot.io, gratis tanpa key) sebagai
// sumber utama dengan Nominatim sebagai fallback.
const axios = require('axios')

const UA = 'wabot-aq/1.0 (geocode tool)'
const PHOTON = 'https://photon.komoot.io/api/'
const NOMINATIM = 'https://nominatim.openstreetmap.org/search'

async function photon(q) {
  const res = await axios.get(PHOTON, { params: { q, limit: 1, lang: 'id' }, timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status !== 200 || !Array.isArray(res.data?.features) || !res.data.features.length) return null
  const f = res.data.features[0]
  const p = f.properties || {}
  const parts = [p.name, p.street, p.district, p.city, p.state, p.country].filter(Boolean)
  return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], name: parts.join(', ') || p.name || q }
}

async function nominatim(q) {
  const res = await axios.get(NOMINATIM, { params: { q, format: 'json', limit: 1, 'accept-language': 'id' }, timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (res.status !== 200 || !Array.isArray(res.data) || !res.data.length) return null
  const r = res.data[0]
  return { lat: parseFloat(r.lat), lon: parseFloat(r.lon), name: r.display_name }
}

const config = {
  name: 'geocode',
  alias: ['geoc'],
  category: 'tools',
  description: 'Cari koordinat & alamat suatu tempat',
  usage: '.geocode <tempat>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const q = String(ctx.text ?? m.text ?? '').trim()
  if (!q) return m.reply(`📍 *Geocode*\n\nCari koordinat suatu tempat.\n\nContoh: ${p}geocode Monas Jakarta\nContoh: ${p}geocode Bandung`)
  try {
    let r = await photon(q).catch(() => null)
    if (!r) r = await nominatim(q).catch(() => null)
    if (!r) return m.reply(`📍 *Geocode*\n\nTempat "${q}" tidak ditemukan.\nCoba kata kunci lain (tambah kota/provinsi).`)
    await m.reply([
      `📍 *Geocode: ${q}*`, '',
      `Tempat: ${r.name}`,
      `Latitude: ${r.lat}`,
      `Longitude: ${r.lon}`,
      `Peta: https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=16/${r.lat}/${r.lon}`,
      `Google Maps: https://maps.google.com/?q=${r.lat},${r.lon}`
    ].join('\n'))
  } catch (e) {
    await m.reply(`📍 *Geocode*\n\nError: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['geocode', 'geoc']
handler.help = ['geocode <tempat>']
handler.tags = ['tools']

module.exports = handler