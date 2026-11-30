// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-weather.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-weather.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-weather.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: autoweatherrain (.hujan/.hujannotif — peringatan hujan),
// wxalert (.wxalert/.nwsalert — peringatan cuaca NWS AS + NHC), disastersystemwatch
// (.dsw — pantau bencana), checkweather/checkweatherv2 (.cekcuaca — cuaca kota),
// weatherbmkg (.cuacav2 — cuaca BMKG), disaster (.disaster — gempa BMKG).
// Implementasi ditulis dari nol memakai API publik tanpa key:
//  Open-Meteo (geocoding + prakiraan hujan/cuaca), BMKG data.bmkg.go.id
//  (gempaterkini.json, autogempa.json, gempadirasakan.json), api.weather.gov (NWS).
//  OpenWeatherMap (dipakai referensi .cekcuacav2) TIDAK dipakai — butuh API key.
// Langganan notifikasi mengikuti pola rara-toolsA-cryptoalert.js (in-memory +
// polling, hilang saat bot restart; tidak ada state persisten).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const OM_GEO = 'https://geocoding-api.open-meteo.com/v1/search'
const OM_FC = 'https://api.open-meteo.com/v1/forecast'
const BMKG_QUAKE = 'https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json'
const BMKG_AUTO = 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json'
const BMKG_FELT = 'https://data.bmkg.go.id/DataMKG/TEWS/gempadirasakan.json'
const NWS = 'https://api.weather.gov/alerts/active'

const config = {
  name: 'cekcuaca',
  alias: ['hujan', 'hujannotif', 'hujannotify', 'peringatancuaca', 'rainalert', 'rainnotify', 'cuacaalert', 'ewsv2', 'nwsalert', 'wxalert', 'wxrundown', 'disastersystemwatch', 'dsw', 'cekcuacav2', 'cuacav2', 'disaster', 'ckcc', 'huj', 'huja', 'peri', 'rain', 'rnn', 'cua', 'nws', 'wx', 'wxr', 'disa', 'ce2', 'cuac', 'ds'],
  category: 'search',
  description: 'Cuaca & bencana: hujan (Open-Meteo), gempa BMKG, peringatan NWS AS',
  usage: '.cekcuaca <kota> | .hujan <kota> | .hujannotif <kota>|off | .disaster | .dsw [on|off] | .wxalert <kode negara bagian AS>'
}

const subs = [] // { kind: 'rain'|'dsw', chat, city, lat, lon, lastKey }
let timer = null
let lastSock = null

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200) return r.data
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
async function geocode(q) {
  const d = await getJson(`${OM_GEO}?name=${encodeURIComponent(q)}&count=1&language=id&format=json`)
  const r = (d?.results || [])[0]
  if (!r) return null
  return { name: [r.name, r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude }
}
async function forecast(lat, lon) {
  return getJson(`${OM_FC}?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m&hourly=precipitation_probability,precipitation,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&timezone=auto`)
}
const WMO = { 0: 'Cerah', 1: 'Cerah berawan', 2: 'Berawan', 3: 'Mendung', 45: 'Berkabut', 48: 'Berkabut (es)', 51: 'Gerimis ringan', 53: 'Gerimis', 55: 'Gerimis lebat', 61: 'Hujan ringan', 63: 'Hujan', 65: 'Hujan lebat', 71: 'Salju ringan', 73: 'Salju', 75: 'Salju lebat', 80: 'Hujan deras singkat', 81: 'Hujan deras', 82: 'Hujan sangat deras', 95: 'Badai petir', 96: 'Badai petir + hujan es' }
const wmo = (c) => WMO[c] || `Kode cuaca ${c}`
const fmtTime = (iso) => String(iso || '').slice(11, 16)

async function weatherText(city) {
  const g = await geocode(city)
  if (!g) return `Kota "${city}" tidak ditemukan.`
  const f = await forecast(g.lat, g.lon)
  const c = f.current || {}
  const lines = [`🌤️ *Cuaca: ${g.name}*`, ``, `Saat ini: ${c.temperature_2m}°C — ${wmo(c.weather_code)}`, `Kelembapan: ${c.relative_humidity_2m}% • Angin: ${c.wind_speed_10m} km/jam`, `Presipitasi: ${c.precipitation ?? 0} mm`]
  const days = (f.daily?.time || []).slice(0, 3)
  if (days.length) {
    lines.push(``, `Prakiraan:`)
    days.forEach((d, i) => lines.push(`• ${d}: ${f.daily.temperature_2m_min?.[i]}–${f.daily.temperature_2m_max?.[i]}°C, peluang hujan maks ${f.daily.precipitation_probability_max?.[i] ?? '-'}%`))
  }
  lines.push(``, `Sumber: Open-Meteo`)
  return lines.join('\n')
}

async function rainText(city) {
  const g = await geocode(city)
  if (!g) return `Kota "${city}" tidak ditemukan.`
  const f = await forecast(g.lat, g.lon)
  const now = new Date()
  const hours = (f.hourly?.time || []).map((t, i) => ({ t, p: f.hourly.precipitation_probability?.[i] ?? 0, mm: f.hourly.precipitation?.[i] ?? 0, code: f.hourly.weather_code?.[i] }))
  const upcoming = hours.filter((h) => new Date(h.t) >= new Date(now.getTime() - 3600 * 1000)).slice(0, 12)
  const rainy = upcoming.filter((h) => h.p >= 50 || h.mm > 0)
  const maxP = Math.max(0, ...upcoming.map((h) => h.p))
  let verdict = '☀️ Tidak ada hujan dalam 12 jam ke depan.'
  if (rainy.length) {
    const first = rainy[0]
    verdict = `🌧️ Hujan diperkirakan mulai sekitar pukul ${fmtTime(first.t)} (peluang ${first.p}%, ${wmo(first.code)}).`
  }
  const detail = upcoming.filter((_, i) => i % 3 === 0).map((h) => `• ${fmtTime(h.t)}: ${h.p}% (${h.mm} mm) — ${wmo(h.code)}`).join('\n')
  return `🌧️ *Hujan: ${g.name}*\n\n${verdict}\nPeluang hujan tertinggi 12 jam ke depan: ${maxP}%.\n\n${detail}\n\nSumber: Open-Meteo`
}

async function bmkgQuakes() {
  const d = await getJson(BMKG_QUAKE)
  const list = d?.Infogempa?.gempa || []
  return list
}
async function disasterText() {
  const list = await bmkgQuakes()
  if (!list.length) return 'Data gempa BMKG tidak tersedia saat ini.'
  const lines = list.slice(0, 5).map((g, i) => `${i + 1}. M${g.Magnitude} — ${g.Wilayah}\n   ${g.Tanggal} ${g.Jam} • Kedalaman ${g.Kedalaman} • ${g.Potensi || ''}`.trim())
  return `🌋 *Gempa Terkini (BMKG)*\n\n${lines.join('\n\n')}\n\nSumber: data.bmkg.go.id`
}

async function nwsText(area) {
  const a = (area || '').trim().toUpperCase()
  const url = a ? `${NWS}?area=${encodeURIComponent(a)}` : `${NWS}?status=actual&message_type=alert`
  const d = await getJson(url)
  const feats = d?.features || []
  if (!feats.length) return a ? `Tidak ada peringatan cuaca aktif untuk ${a} (NWS AS).` : 'Tidak ada peringatan cuaca aktif (NWS AS).'
  const lines = feats.slice(0, 8).map((f, i) => {
    const p = f.properties || {}
    return `${i + 1}. *${p.event || '?'}* — ${p.areaDesc || ''}\n   ${p.headline || ''}\n   Berlaku: ${String(p.effective || '').slice(0, 16)} s.d. ${String(p.expires || '').slice(0, 16)} • Level: ${p.severity || '-'}`
  })
  return `⚠️ *Peringatan Cuaca NWS (AS)${a ? ' — ' + a : ''}*\n\n${lines.join('\n\n')}\n\nSumber: api.weather.gov`
}

function startTimer() {
  if (timer) return
  timer = setInterval(async () => {
    if (!subs.length || !lastSock) return
    for (let i = subs.length - 1; i >= 0; i--) {
      const s = subs[i]
      try {
        if (s.kind === 'rain') {
          const f = await forecast(s.lat, s.lon)
          const now = new Date()
          const hours = (f.hourly?.time || []).map((t, j) => ({ t, p: f.hourly.precipitation_probability?.[j] ?? 0 }))
          const soon = hours.filter((h) => new Date(h.t) >= now && new Date(h.t) <= new Date(now.getTime() + 3 * 3600 * 1000))
          const maxP = Math.max(0, ...soon.map((h) => h.p))
          if (maxP >= 70 && s.lastKey !== 'rain:' + new Date().toISOString().slice(0, 13)) {
            s.lastKey = 'rain:' + new Date().toISOString().slice(0, 13)
            await lastSock.sendMessage(s.chat, { text: `🌧️ *Peringatan Hujan: ${s.city}*\n\nPeluang hujan ${maxP}% dalam 3 jam ke depan. Siapkan payung!` })
          }
        } else if (s.kind === 'dsw') {
          const d = await getJson(BMKG_AUTO)
          const g = d?.Infogempa?.gempa
          const key = g ? `${g.Tanggal}|${g.Jam}|${g.Magnitude}` : ''
          if (g && key !== s.lastKey) {
            const mag = parseFloat(g.Magnitude)
            if (mag >= 5 && s.lastKey) {
              await lastSock.sendMessage(s.chat, { text: `🌋 *Gempa Baru (BMKG)*\n\nM${g.Magnitude} — ${g.Wilayah}\n${g.Tanggal} ${g.Jam} • Kedalaman ${g.Kedalaman}\n${g.Potensi || ''}` })
            }
            s.lastKey = key
          }
        }
      } catch {}
    }
  }, 10 * 60 * 1000)
  timer.unref?.()
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ce2': 'cekcuacav2', 'ckcc': 'cekcuaca', 'cua': 'cuacaalert', 'cuac': 'cuacav2', 'disa': 'disastersystemwatch', 'ds': 'disaster', 'huj': 'hujannotif', 'huja': 'hujannotify', 'nws': 'nwsalert', 'peri': 'peringatancuaca', 'rain': 'rainalert', 'rnn': 'rainnotify', 'wx': 'wxalert', 'wxr': 'wxrundown' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (sock) lastSock = sock
  try {
    if (['cekcuaca', 'cekcuacav2', 'cuacav2'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}cekcuaca Jakarta`)
      return m.reply(await weatherText(text))
    }
    if (['hujan', 'peringatancuaca'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}hujan Jakarta`)
      return m.reply(await rainText(text))
    }
    if (['hujannotif', 'hujannotify', 'rainalert', 'rainnotify'].includes(command)) {
      const arg = text.toLowerCase()
      if (arg === 'off' || arg === 'stop' || arg === 'list') {
        if (arg === 'list') {
          const mine = subs.filter((s) => s.chat === m.chat)
          return m.reply(mine.length ? `Notifikasi aktif di chat ini:\n${mine.map((s, i) => `${i + 1}. ${s.kind} — ${s.city || 'BMKG'}`).join('\n')}` : 'Tidak ada notifikasi cuaca aktif di chat ini.')
        }
        const n0 = subs.length
        for (let i = subs.length - 1; i >= 0; i--) if (subs[i].chat === m.chat && subs[i].kind === 'rain') subs.splice(i, 1)
        return m.reply(n0 === subs.length ? 'Tidak ada notifikasi hujan aktif di chat ini.' : 'Notifikasi hujan dimatikan untuk chat ini.')
      }
      if (!text) return m.reply(`Contoh: ${p}hujannotif Jakarta — bot memberi tahu saat peluang hujan ≥70% dalam 3 jam. Matikan: ${p}hujannotif off`)
      const g = await geocode(text)
      if (!g) return m.reply(`Kota "${text}" tidak ditemukan.`)
      const ex = subs.find((s) => s.chat === m.chat && s.kind === 'rain' && s.city === g.name)
      if (!ex) subs.push({ kind: 'rain', chat: m.chat, city: g.name, lat: g.lat, lon: g.lon, lastKey: '' })
      startTimer()
      return m.reply(`🌧️ Notifikasi hujan aktif untuk *${g.name}* (dicek tiap 10 menit; hilang bila bot restart).\nMatikan: ${p}hujannotif off`)
    }
    if (['wxalert', 'nwsalert', 'cuacaalert', 'ewsv2'].includes(command)) {
      return m.reply(await nwsText(text))
    }
    if (command === 'wxrundown') {
      const d = await getJson(`${NWS}?status=actual&message_type=alert`)
      const feats = d?.features || []
      const byEvent = {}
      for (const f of feats) { const e = f.properties?.event || '?'; byEvent[e] = (byEvent[e] || 0) + 1 }
      const rows = Object.entries(byEvent).sort((a, b) => b[1] - a[1]).slice(0, 10)
      return m.reply(`⚠️ *Ringkasan Peringatan NWS (AS)*\n\nTotal aktif: ${feats.length}\n${rows.map(([e, n]) => `• ${e}: ${n}`).join('\n') || 'Tidak ada peringatan aktif.'}\n\nSumber: api.weather.gov`)
    }
    if (command === 'disaster') return m.reply(await disasterText())
    if (['disastersystemwatch', 'dsw'].includes(command)) {
      const arg = text.toLowerCase()
      if (arg === 'on') {
        if (!subs.find((s) => s.chat === m.chat && s.kind === 'dsw')) subs.push({ kind: 'dsw', chat: m.chat, city: 'Indonesia', lastKey: '' })
        startTimer()
        return m.reply('🌋 Disaster watch aktif: bot memberi tahu bila ada gempa baru M≥5 dari BMKG (dicek tiap 10 menit; hilang bila bot restart).\nMatikan: .dsw off')
      }
      if (arg === 'off' || arg === 'stop') {
        for (let i = subs.length - 1; i >= 0; i--) if (subs[i].chat === m.chat && subs[i].kind === 'dsw') subs.splice(i, 1)
        return m.reply('Disaster watch dimatikan untuk chat ini.')
      }
      return m.reply(await disasterText())
    }
    return m.reply(`Contoh: ${p}cekcuaca Jakarta | ${p}hujan Jakarta | ${p}disaster | ${p}dsw | ${p}wxalert CA`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['cekcuaca <kota>', 'hujan <kota>', 'hujannotif <kota>|off', 'disaster', 'dsw [on|off]', 'wxalert <kode AS>']
handler.tags = ['search']

module.exports = handler