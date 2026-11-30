// Migrated from plugins-foreign/rara-rewrite/rara-otherA-mapss.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-mapss.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-mapss.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/browser/mapss.js): cari tempat → screenshot hasil
// Google Maps (chromium) + list bernomor + balas nomor untuk detail. Chromium
// tidak tersedia di plugin asing, jadi ditulis ulang dari nol memakai geocoder
// publik Photon (Komoot, tanpa key — terverifikasi 200 dari VPS): daftar tempat
// + pin lokasi WA + tautan Google Maps. Tanpa sesi/balasan nomor (butuh hook);
// pilih hasil dengan argumen angka: .mapss <tempat> [nomor].
const axios = require('axios')

const COMMANDS = ['mapss', 'mapsearch', 'googlemaps', 'caritempat']
const UA = 'wabot-maps/1.0 (WhatsApp bot place search)'

const config = {
  name: 'mapss',
  alias: ['mapsearch', 'googlemaps', 'caritempat', 'maps', 'gglm', 'crt'],
  category: 'browser',
  description: 'Cari tempat — daftar + pin lokasi (Photon geocoder, tanpa key)',
  usage: 'mapss <tempat> [nomor hasil]'
}

const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }

function fmtPlace(i, f) {
  const p = f.properties || {}
  const name = p.name || p.street || 'Tempat tanpa nama'
  const bits = [p.street, p.housenumber, p.city, p.state, p.country].filter(Boolean)
  const addr = bits.join(', ')
  const kind = [p.osm_value, p.type].filter(Boolean).filter((v, idx, a) => a.indexOf(v) === idx).join(' · ')
  return `${i}. *${name}*${kind ? ` — ${kind}` : ''}${addr ? `\n   📍 ${addr}` : ''}`
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? '').trim()
  if (!raw) {
    await m.reply(
      `🗺️ *GOOGLE MAPS SEARCH*\n\n` +
      `Cari tempat — hasil daftar + pin lokasi WhatsApp.\n\n` +
      `📌 Format: ${p}mapss <tempat>\n` +
      `💡 Contoh:\n` +
      `     ${p}mapss cafe di jakarta\n` +
      `     ${p}mapss monas 2 — pin hasil nomor 2`
    )
    return
  }
  const parts = raw.split(/\s+/)
  let pick = 1
  const last = parts[parts.length - 1]
  if (/^\d{1,2}$/.test(last) && parts.length > 1) { pick = Number(last); parts.pop() }
  const query = parts.join(' ')
  try {
    await react(m, '🕒')
    const res = await axios.get('https://photon.komoot.io/api/', {
      params: { q: query, limit: 5 },
      timeout: 30000, headers: { 'User-Agent': UA }, validateStatus: () => true
    })
    if (res.status !== 200 || !Array.isArray(res.data?.features)) {
      throw new Error(`geocoder HTTP ${res.status}`)
    }
    const feats = res.data.features.filter((f) => Array.isArray(f.geometry?.coordinates))
    if (!feats.length) {
      await react(m, '🚫')
      await m.reply(`❌ Tidak ada tempat yang cocok dengan "${query}".\nCoba kata kunci lain, mis. ${p}mapss ${query} jakarta`)
      return
    }
    const idx = Math.min(Math.max(pick, 1), feats.length) - 1
    const lines = [`🗺️ *Hasil "${query}": ${feats.length} tempat*`, '']
    feats.forEach((f, i) => lines.push(fmtPlace(i + 1, f)))
    lines.push('', `👉 Pin lokasi di bawah adalah hasil no. ${idx + 1}. Untuk hasil lain: ${p}mapss ${query} <nomor>`)
    lines.push(`🌐 Buka di Maps: https://www.google.com/maps/search/${encodeURIComponent(query)}`)
    await m.reply(lines.join('\n'))
    const chosen = feats[idx]
    const [lng, lat] = chosen.geometry.coordinates
    const props = chosen.properties || {}
    await sock.sendMessage(m.chat, {
      location: {
        degreesLatitude: lat,
        degreesLongitude: lng,
        name: String(props.name || query).slice(0, 100),
        address: String([props.street, props.city, props.country].filter(Boolean).join(', ')).slice(0, 200)
      }
    }, { quoted: m }).catch(() => {})
    await react(m, '⚡')
  } catch (e) {
    await react(m, '❌')
    await m.reply(`❌ Gagal mencari tempat: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "crt", "gglm", "maps"]
handler.help = ['mapss <tempat>']
handler.tags = ['browser']

module.exports = handler