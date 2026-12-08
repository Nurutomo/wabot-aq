// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-weather.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-weather.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-weather.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/weathersystemwatch.js,
// autobmkg.js):
// .wsw / .weathersystemwatch (owner) — sistem cuaca: lokasi (geocoding
//   Open-Meteo / "lat,lon"), status, on/off, notification, jadwal (4 slot),
//   threshold (heat/cold/rain/wind/storm/humidityHigh/humidityLow, 3-level
//   EWS), alert on/off/test, interval, otomatis <menit>, provider
//   (openmeteo | bmkg | metno | aggregate; weatherapi butuh key — dijawab
//   jujur bila diminta), adm4 (kode BMKG, contoh 31.71.03.1001 — diverifikasi
//   live via API BMKG), target (chat tujuan notifikasi), test (cuaca live),
//   tesubah|simulasi (mode forced-group), kata alami (aktifkan/matikan/
//   bantuan/tes).
// .autobmkg on|off|add|remove|jadwal|shakemap|minmag|test (owner) — auto
//   broadcast gempa BMKG ke target: feed live
//   https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json (tanpa key).
// Penyimpanan: memori proses + cermin global.db settings bila tersedia.
const MEM = globalThis.__raraOwnerB_mem || (globalThis.__raraOwnerB_mem = new Map())
function clone(v) { try { return v === undefined ? v : JSON.parse(JSON.stringify(v)) } catch { return v } }
function dbSettings() { try { const d = globalThis.db?.data || globalThis.global?.db?.data; return d && d.settings && typeof d.settings === 'object' ? d.settings : null } catch { return null } }
function loadSetting(key, fallback) {
  if (MEM.has(key)) return MEM.get(key)
  const s = dbSettings()
  if (s && s[key] !== undefined) { const v = clone(s[key]); MEM.set(key, v); return v }
  const v = typeof fallback === 'function' ? fallback() : clone(fallback)
  MEM.set(key, v); return v
}
function saveSetting(key, value) { MEM.set(key, value); try { const s = dbSettings(); if (s) s[key] = value } catch {} }
function argText(m, ctx = {}) {
  if (Array.isArray(ctx.args) && ctx.args.length) return ctx.args.map(String).join(' ').trim()
  if (Array.isArray(m.args) && m.args.length) return m.args.map(String).join(' ').trim()
  const t = String(ctx.text ?? '').trim()
  if (t) return t
  const raw = String(m.text || m.body || '').trim()
  const cmd = String(ctx.command || m.command || '')
  let s = raw.replace(/^[!#./\\]/, '')
  if (cmd && s.toLowerCase().startsWith(cmd.toLowerCase())) s = s.slice(cmd.length)
  return s.trim()
}
const argList = (m, ctx) => argText(m, ctx).split(/\s+/).filter(Boolean)
function ownerDenied(m, ctx = {}) {
  const vals = [m.isOwner, m.isROwner, ctx.isOwner, ctx.isROwner]
  return vals.some(v => v === false) && !vals.some(v => v === true)
}
function getSock(ctx = {}) { return ctx.sock || ctx.conn?.sock || ctx.conn || null }
async function fetchJson(url, timeoutMs = 15000) {
  const res = await fetch(url, { headers: { 'User-Agent': 'wabot-aq/weather-watch' }, signal: AbortSignal.timeout(timeoutMs) })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}

// ═════════════════════ WSW ═════════════════════
const THRESHOLD_BASE = {
  heat: { default: 36, min: 25, max: 50, unit: '°C', desc: 'Panas Ekstrem', emoji: '🌡️' },
  cold: { default: 10, min: 0, max: 20, unit: '°C', desc: 'Dingin Ekstrem', emoji: '🧊' },
  rain: { default: 20, min: 0, max: 100, unit: 'mm/jam', desc: 'Hujan Deras', emoji: '🌧️' },
  wind: { default: 40, min: 10, max: 100, unit: 'km/jam', desc: 'Angin Kencang', emoji: '💨' },
  storm: { default: 60, min: 20, max: 150, unit: 'km/jam', desc: 'Badai', emoji: '⛈️' },
  humidityHigh: { default: 90, min: 70, max: 100, unit: '%', desc: 'Kelembapan Tinggi', emoji: '💧' },
  humidityLow: { default: 20, min: 0, max: 50, unit: '%', desc: 'Kelembapan Rendah', emoji: '🏜️' }
}
const EWS_LEVELS = [
  { level: 1, name: 'Waspada', emoji: '🟢' },
  { level: 2, name: 'Siaga', emoji: '🟡' },
  { level: 3, name: 'Awas', emoji: '🔴' }
]
function buildThresholds(overrides = {}) {
  const th = {}
  for (const [key, base] of Object.entries(THRESHOLD_BASE)) {
    const custom = overrides[key]
    const value = typeof custom === 'number' && custom >= base.min && custom <= base.max ? custom : base.default
    th[key] = {
      enabled: true, value, unit: base.unit, description: base.desc, emoji: base.emoji,
      levels: EWS_LEVELS.map(l => ({
        level: l.level, name: l.name, emoji: l.emoji,
        threshold: Math.round(value * (0.7 + 0.15 * l.level) * 10) / 10
      }))
    }
  }
  return th
}
function wswCfg() {
  const cfg = loadSetting('weatherRealtime', null)
  if (cfg && typeof cfg === 'object') {
    if (cfg.location === undefined) cfg.location = { name: 'Jakarta', latitude: -6.2088, longitude: 106.8456 }
    if (cfg.thresholds === undefined) cfg.thresholds = buildThresholds()
    if (cfg.schedules === undefined) cfg.schedules = [
      { id: 'pagi', time: '06:30', enabled: true },
      { id: 'siang', time: '12:00', enabled: true },
      { id: 'sore', time: '17:00', enabled: true },
      { id: 'malam', time: '20:00', enabled: true }
    ]
    return cfg
  }
  const fresh = {
    realtime: true, location: { name: 'Jakarta', latitude: -6.2088, longitude: 106.8456 },
    notification: false, schedules: [
      { id: 'pagi', time: '06:30', enabled: true },
      { id: 'siang', time: '12:00', enabled: true },
      { id: 'sore', time: '17:00', enabled: true },
      { id: 'malam', time: '20:00', enabled: true }
    ],
    target: null, notificationMode: 'otomatis', intervalHours: 2, provider: 'openmeteo',
    adm4: null, alertEnabled: true, thresholds: buildThresholds(),
    autoCheckMinutes: 5, minGapMinutes: 10, forcedGroup: false
  }
  saveSetting('weatherRealtime', fresh); return fresh
}
function wswStatusText(cfg) {
  const loc = cfg.location || {}
  const lines = ['⛅ *Weather System Watch*', '']
  lines.push(`Status: ${cfg.realtime ? '🟢 AKTIF' : '🔴 NONAKTIF'}`)
  lines.push(`Lokasi: ${loc.name || 'Jakarta'} (${loc.latitude ?? -6.2088}, ${loc.longitude ?? 106.8456})`)
  lines.push(`Notifikasi: ${cfg.notification ? 'ON' : 'OFF'} (${cfg.notificationMode || 'otomatis'})`)
  lines.push(`Provider: ${cfg.provider || 'openmeteo'}`)
  if (cfg.adm4) lines.push(`Kode adm4 (BMKG): ${cfg.adm4}`)
  lines.push(`Interval: ${cfg.intervalHours ?? 2} jam • Auto-cek: ${cfg.autoCheckMinutes ?? 5} mnt • Jeda min: ${cfg.minGapMinutes ?? 10} mnt`)
  lines.push(`Alert: ${cfg.alertEnabled ? 'ON' : 'OFF'}`)
  lines.push(`Target notifikasi: ${cfg.target || 'chat ini (belum diset)'}`)
  lines.push(`Mode forced-group (tesubah): ${cfg.forcedGroup ? 'ON' : 'OFF'}`)
  lines.push('')
  lines.push('Jadwal:')
  for (const s of (cfg.schedules || [])) lines.push(`  ${s.enabled ? '✅' : '❌'} ${s.id || 'jadwal'} — ${s.time}`)
  lines.push('')
  lines.push('Threshold (EWS):')
  const th = cfg.thresholds || buildThresholds()
  for (const [k, v] of Object.entries(th)) lines.push(`  ${v.emoji || ''} ${k}: ${v.value}${v.unit || ''} (${v.description || ''})`)
  lines.push('')
  lines.push('Perintah: on | off | lokasi <nama/lat,lon> | notification | jadwal <id> <HH:MM>|list | threshold [list|set|reset] | alert on/off/test | interval <jam> | otomatis <menit> | provider <openmeteo|bmkg|metno|aggregate> | adm4 <kode> | target | test | tesubah | simulasi | bantuan')
  return lines.join('\n')
}
async function geocodeLocation(query) {
  const trimmed = query.trim()
  const latlon = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)
  if (latlon) {
    const lat = parseFloat(latlon[1]), lon = parseFloat(latlon[2])
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { name: `${lat}, ${lon}`, latitude: lat, longitude: lon }
    return null
  }
  const url = 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(trimmed) + '&count=1&language=id&format=json'
  const data = await fetchJson(url)
  const hit = data?.results?.[0]
  if (!hit) return null
  return { name: [hit.name, hit.admin1, hit.country].filter(Boolean).join(', '), latitude: hit.latitude, longitude: hit.longitude }
}
async function fetchWeatherOpenMeteo(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m&hourly=temperature_2m,precipitation_probability,weather_code&timezone=Asia%2FJakarta&forecast_days=1`
  return fetchJson(url)
}
async function fetchWeatherMetno(lat, lon) {
  const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`, { headers: { 'User-Agent': 'wabot-aq/weather-watch' }, signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}
async function fetchWeatherBmkg(adm4) {
  return fetchJson(`https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${encodeURIComponent(adm4)}`)
}
function weatherCodeText(code) {
  const map = { 0: 'Cerah', 1: 'Cerah Berawan', 2: 'Berawan', 3: 'Mendung', 45: 'Berkabut', 48: 'Berkabut (Es)', 51: 'Gerimis Ringan', 53: 'Gerimis', 55: 'Gerimis Lebat', 61: 'Hujan Ringan', 63: 'Hujan', 65: 'Hujan Lebat', 71: 'Salju Ringan', 73: 'Salju', 75: 'Salju Lebat', 80: 'Hujan Lokal Ringan', 81: 'Hujan Lokal', 82: 'Hujan Lokal Lebat', 95: 'Badai Petir', 96: 'Badai Petir + Hujan Es', 99: 'Badai Petir + Hujan Es Lebat' }
  return map[code] || `Kode ${code}`
}
function weatherText(cfg, current, source) {
  const loc = cfg.location || {}
  const lines = [`⛅ *Cuaca Saat Ini — ${loc.name || 'Jakarta'}*`, '']
  lines.push(`🌡️ Suhu: ${current.temperature_2m}°C (terasa ${current.apparent_temperature}°C)`)
  lines.push(`💧 Kelembapan: ${current.relative_humidity_2m}%`)
  lines.push(`🌧️ Curah hujan: ${current.precipitation} mm`)
  lines.push(`💨 Angin: ${current.wind_speed_10m} km/jam (hembusan ${current.wind_gusts_10m} km/jam)`)
  lines.push(`☁️ Kondisi: ${weatherCodeText(current.weather_code)}`)
  lines.push('')
  lines.push(`Sumber: ${source} • ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`)
  return lines.join('\n')
}
async function fetchWeatherByProvider(cfg) {
  const loc = cfg.location || {}
  const lat = loc.latitude ?? -6.2088, lon = loc.longitude ?? 106.8456
  const prov = (cfg.provider || 'openmeteo').toLowerCase()
  if (prov === 'bmkg') {
    if (!cfg.adm4) throw new Error('Provider BMKG butuh kode adm4 — atur dengan `.wsw adm4 <kode>` (contoh: 31.71.03.1001)')
    const data = await fetchWeatherBmkg(cfg.adm4)
    const cuaca = data?.data?.[0]?.cuaca?.flat?.() || data?.data?.[0]?.cuaca || []
    const now = Array.isArray(cuaca) ? cuaca[0] : null
    if (!now) throw new Error('BMKG tidak mengembalikan prakiraan untuk kode adm4 ini')
    return { current: { temperature_2m: now.t, relative_humidity_2m: now.hu, apparent_temperature: now.t, precipitation: 0, weather_code: 2, wind_speed_10m: now.ws, wind_gusts_10m: now.ws }, source: 'BMKG (' + cfg.adm4 + ') — ' + (now.weather_desc || now.weather_desc_en || 'prakiraan') }
  }
  if (prov === 'metno') {
    const data = await fetchWeatherMetno(lat, lon)
    const inst = data?.properties?.timeseries?.[0]?.data?.instant?.details
    if (!inst) throw new Error('Met.no tidak mengembalikan data')
    return { current: { temperature_2m: inst.air_temperature, relative_humidity_2m: inst.relative_humidity, apparent_temperature: inst.air_temperature, precipitation: 0, weather_code: 2, wind_speed_10m: inst.wind_speed * 3.6, wind_gusts_10m: (inst.wind_speed_of_gust || inst.wind_speed) * 3.6 }, source: 'Met.no' }
  }
  if (prov === 'aggregate') {
    const results = []
    try { const om = await fetchWeatherOpenMeteo(lat, lon); results.push(om.current) } catch {}
    try { const mn = await fetchWeatherMetno(lat, lon); const inst = mn?.properties?.timeseries?.[0]?.data?.instant?.details; if (inst) results.push({ temperature_2m: inst.air_temperature, relative_humidity_2m: inst.relative_humidity, apparent_temperature: inst.air_temperature, precipitation: 0, weather_code: 2, wind_speed_10m: inst.wind_speed * 3.6, wind_gusts_10m: (inst.wind_speed_of_gust || inst.wind_speed) * 3.6 }) } catch {}
    if (!results.length) throw new Error('Semua provider gagal')
    const avg = (k) => Math.round(results.reduce((s, r) => s + (r[k] || 0), 0) / results.length * 10) / 10
    return { current: { temperature_2m: avg('temperature_2m'), relative_humidity_2m: avg('relative_humidity_2m'), apparent_temperature: avg('apparent_temperature'), precipitation: avg('precipitation'), weather_code: results[0].weather_code, wind_speed_10m: avg('wind_speed_10m'), wind_gusts_10m: avg('wind_gusts_10m') }, source: `Aggregate (rata-rata ${results.length} provider)` }
  }
  const om = await fetchWeatherOpenMeteo(lat, lon)
  return { current: om.current, source: 'Open-Meteo' }
}
async function cmdWsw(m, ctx, prefix) {
  const cfg = wswCfg()
  const save = () => saveSetting('weatherRealtime', cfg)
  const args = argList(m, ctx)
  const first = (args[0] || '').toLowerCase()
  const rest = args.slice(1).join(' ').trim()
  if (!first || first === 'status' || first === 'help' || first === 'bantuan') return m.reply(wswStatusText(cfg))
  if (first === 'aktifkan' || first === 'on') { cfg.realtime = true; save(); return m.reply(`✅ Weather System Watch diaktifkan.\n\nLokasi: ${cfg.location?.name || 'Jakarta'}`) }
  if (first === 'matikan' || first === 'off') { cfg.realtime = false; save(); return m.reply(`❌ Weather System Watch dimatikan.`) }
  if (first === 'lokasi') {
    if (!rest) return m.reply(`Lokasi saat ini: ${cfg.location?.name || 'Jakarta'}\n\nFormat: ${prefix}wsw lokasi <nama kota / lat,lon>\nContoh: ${prefix}wsw lokasi Bandung\nContoh: ${prefix}wsw lokasi -7.7956, 110.3695`)
    try {
      const loc = await geocodeLocation(rest)
      if (!loc) return m.reply(`❌ Lokasi tidak ditemukan: ${rest}`)
      cfg.location = loc; save()
      return m.reply(`✅ Lokasi diubah: ${loc.name} (${loc.latitude}, ${loc.longitude})`)
    } catch (e) { return m.reply(`❌ Gagal mencari lokasi: ${e.message}`) }
  }
  if (first === 'notification' || first === 'notif' || first === 'notifikasi') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on' || sub === 'off') {
      cfg.notification = sub === 'on'; save()
      return m.reply(`✅ Notifikasi cuaca: ${sub === 'on' ? 'ON' : 'OFF'}`)
    }
    return m.reply(`Notifikasi cuaca saat ini: ${cfg.notification ? 'ON' : 'OFF'} (mode ${cfg.notificationMode || 'otomatis'})\n\nFormat: ${prefix}wsw notification on/off`)
  }
  if (first === 'jadwal' || first === 'schedule') {
    const sub = (args[1] || '').toLowerCase()
    if (!sub || sub === 'list') {
      let t = `📅 *Jadwal Cuaca*\n\n`
      for (const s of (cfg.schedules || [])) t += `${s.enabled ? '✅' : '❌'} ${s.id || 'jadwal'} — ${s.time}\n`
      t += `\nFormat: ${prefix}wsw jadwal <id> <HH:MM>  (contoh: ${prefix}wsw jadwal pagi 07:00)`
      return m.reply(t)
    }
    const time = args[2] || ''
    const match = time.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
    if (!match) return m.reply(`Format: ${prefix}wsw jadwal <id> <HH:MM>\n\nContoh: ${prefix}wsw jadwal pagi 07:00`)
    const slot = cfg.schedules.find(s => s.id === sub)
    if (!slot) return m.reply(`ID jadwal tidak dikenal: ${sub}\n\nID tersedia: ${cfg.schedules.map(s => s.id).join(', ')}`)
    slot.time = `${match[1].padStart(2, '0')}:${match[2]}`; save()
    return m.reply(`✅ Jadwal ${sub} diset: ${slot.time}`)
  }
  if (first === 'threshold' || first === 'ambang') {
    const sub = (args[1] || '').toLowerCase()
    if (!sub || sub === 'list') {
      let t = `🌡️ *Threshold Cuaca (EWS)*\n\n`
      const th = cfg.thresholds || buildThresholds()
      for (const [k, v] of Object.entries(th)) {
        t += `${v.emoji || ''} ${k}: ${v.value}${v.unit || ''} (${v.description || ''})\n`
        for (const lv of (v.levels || [])) t += `   ${lv.emoji} ${lv.name} (L${lv.level}): ${lv.threshold}${v.unit || ''}\n`
      }
      t += `\nFormat: ${prefix}wsw threshold set <nama> <angka>\nContoh: ${prefix}wsw threshold set heat 38\nReset: ${prefix}wsw threshold reset`
      return m.reply(t)
    }
    if (sub === 'reset') {
      cfg.thresholds = buildThresholds(); save()
      return m.reply(`✅ Threshold dikembalikan ke default.`)
    }
    if (sub === 'set') {
      const name = (args[2] || '').toLowerCase()
      const val = parseFloat(args[3])
      const base = THRESHOLD_BASE[name]
      if (!base || isNaN(val)) return m.reply(`Format: ${prefix}wsw threshold set <nama> <angka>\n\nNama: ${Object.keys(THRESHOLD_BASE).join(', ')}\nRentang ${name}: ${base ? base.min + '–' + base.max + ' ' + base.unit : '-'}`)
      if (val < base.min || val > base.max) return m.reply(`Nilai ${name} harus ${base.min}–${base.max} ${base.unit}.`)
      cfg.thresholds = buildThresholds({ ...(cfg.thresholds ? Object.fromEntries(Object.entries(cfg.thresholds).map(([k, v]) => [k, v.value])) : {}), [name]: val })
      save()
      return m.reply(`✅ Threshold ${name} diset: ${val} ${base.unit}`)
    }
    return m.reply(`Format: ${prefix}wsw threshold [list|set <nama> <angka>|reset]`)
  }
  if (first === 'alert') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on' || sub === 'off') { cfg.alertEnabled = sub === 'on'; save(); return m.reply(`✅ Alert cuaca: ${sub === 'on' ? 'ON' : 'OFF'}`) }
    if (sub === 'test') {
      try {
        const { current, source } = await fetchWeatherByProvider(cfg)
        const th = cfg.thresholds || buildThresholds()
        const alerts = []
        if (current.temperature_2m >= th.heat.value) alerts.push(`🔴 PANAS EKSTREM: ${current.temperature_2m}°C ≥ ${th.heat.value}°C`)
        if (current.temperature_2m <= th.cold.value) alerts.push(`🔵 DINGIN EKSTREM: ${current.temperature_2m}°C ≤ ${th.cold.value}°C`)
        if (current.precipitation >= th.rain.value) alerts.push(`🌧️ HUJAN DERAS: ${current.precipitation} mm ≥ ${th.rain.value} mm`)
        if (current.wind_speed_10m >= th.wind.value) alerts.push(`💨 ANGIN KENCANG: ${current.wind_speed_10m} km/jam ≥ ${th.wind.value} km/jam`)
        return m.reply(`🧪 *Test Alert Cuaca*\n\n${weatherText(cfg, current, source)}\n\n${alerts.length ? '⚠️ ALERT:\n' + alerts.join('\n') : '✅ Tidak ada threshold yang terlampaui.'}`)
      } catch (e) { return m.reply(`❌ Gagal test alert: ${e.message}`) }
    }
    return m.reply(`Alert cuaca saat ini: ${cfg.alertEnabled ? 'ON' : 'OFF'}\n\nFormat: ${prefix}wsw alert on/off/test`)
  }
  if (first === 'interval') {
    const hours = parseFloat(args[1])
    if (isNaN(hours) || hours < 0.5 || hours > 24) return m.reply(`Format: ${prefix}wsw interval <jam>\n\nContoh: ${prefix}wsw interval 3\nRentang: 0.5–24 jam`)
    cfg.intervalHours = hours; save()
    return m.reply(`✅ Interval notifikasi cuaca diset: ${hours} jam`)
  }
  if (first === 'otomatis' || first === 'auto') {
    const minutes = parseInt(args[1], 10)
    if (isNaN(minutes) || minutes < 1 || minutes > 60) return m.reply(`Format: ${prefix}wsw otomatis <menit>\n\nContoh: ${prefix}wsw otomatis 10\nRentang: 1–60 menit`)
    cfg.autoCheckMinutes = minutes; save()
    return m.reply(`✅ Auto-cek cuaca diset: setiap ${minutes} menit`)
  }
  if (first === 'provider') {
    const prov = (args[1] || '').toLowerCase()
    const allowed = ['openmeteo', 'bmkg', 'metno', 'aggregate']
    if (prov === 'weatherapi') return m.reply(`❌ Provider weatherapi butuh API key berbayar dan tidak tersedia di bot ini.\n\nProvider tersedia: openmeteo, bmkg, metno, aggregate (tanpa key).`)
    if (!allowed.includes(prov)) return m.reply(`Provider tersedia: openmeteo, bmkg, metno, aggregate\n\nSaat ini: ${cfg.provider || 'openmeteo'}\n\nFormat: ${prefix}wsw provider <nama>`)
    cfg.provider = prov; save()
    return m.reply(`✅ Provider cuaca diset: ${prov}`)
  }
  if (first === 'adm4') {
    const code = (args[1] || '').trim()
    if (!code) return m.reply(`Format: ${prefix}wsw adm4 <kode>\n\nContoh: ${prefix}wsw adm4 31.71.03.1001\n(Kode wilayah BMKG, cek di api.bmkg.go.id)`)
    try {
      await fetchWeatherBmkg(code)
      cfg.adm4 = code; save()
      return m.reply(`✅ Kode adm4 diset & terverifikasi BMKG: ${code}`)
    } catch (e) {
      return m.reply(`❌ Kode adm4 tidak valid atau BMKG tidak merespon: ${code}\n\nError: ${e.message}\n\nContoh kode: 31.71.03.1001`)
    }
  }
  if (first === 'target') {
    cfg.target = m.chat; save()
    return m.reply(`✅ Target notifikasi cuaca diset ke chat ini: ${m.chat}`)
  }
  if (first === 'test' || first === 'tes') {
    try {
      const { current, source } = await fetchWeatherByProvider(cfg)
      return m.reply(weatherText(cfg, current, source))
    } catch (e) { return m.reply(`❌ Gagal mengambil cuaca: ${e.message}`) }
  }
  if (first === 'tesubah' || first === 'simulasi') {
    cfg.forcedGroup = !cfg.forcedGroup; save()
    return m.reply(`Mode forced-group (tesubah) ${cfg.forcedGroup ? 'ON — notifikasi cuaca berikutnya akan dipaksa ke grup target' : 'OFF'}.`)
  }
  return m.reply(`Perintah WSW tidak dikenal: ${first}\n\nKetik ${prefix}wsw bantuan untuk daftar perintah.`)
}

// ═════════════════════ autobmkg ═════════════════════
function bmkgCfg() {
  const cfg = loadSetting('autobmkgCfg', null)
  if (cfg && typeof cfg === 'object') {
    if (!Array.isArray(cfg.targets)) cfg.targets = []
    if (!Array.isArray(cfg.schedules)) cfg.schedules = ['00:00', '06:00', '12:00', '18:00']
    if (cfg.minMag === undefined) cfg.minMag = 0
    if (cfg.shakemap === undefined) cfg.shakemap = true
    return cfg
  }
  const fresh = { enabled: false, targets: [], schedules: ['00:00', '06:00', '12:00', '18:00'], minMag: 0, shakemap: true }
  saveSetting('autobmkgCfg', fresh); return fresh
}
async function fetchGempa() {
  const data = await fetchJson('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json')
  return data?.Infogempa?.gempa || null
}
function gempaText(g) {
  if (!g) return 'Tidak ada data gempa terbaru dari BMKG.'
  return `🌏 *Gempa Terbaru (BMKG)*\n\n📅 ${g.Tanggal || '-'} ${g.Jam || ''}\n📍 ${g.Wilayah || '-'}\n🌋 Magnitudo: ${g.Magnitude || '-'}\n📏 Kedalaman: ${g.Kedalaman || '-'}\n🗺️ Koordinat: ${g.Lintang || '-'} ${g.Bujur || '-'}\n⚠️ Potensi: ${g.Potensi || '-'}\n\nSumber: BMKG (data.bmkg.go.id)`
}
async function cmdAutobmkg(m, ctx, prefix) {
  const cfg = bmkgCfg()
  const save = () => saveSetting('autobmkgCfg', cfg)
  const args = argList(m, ctx)
  const action = (args[0] || '').toLowerCase()
  if (!action || action === 'status') {
    return m.reply(`🌏 *Auto BMKG*\n\nStatus: ${cfg.enabled ? '🟢 AKTIF' : '🔴 NONAKTIF'}\nTarget: ${cfg.targets.length ? cfg.targets.join(', ') : '(belum ada — gunakan add di chat target)'}\nJadwal cek: ${cfg.schedules.join(', ')} WIB\nMagnitudo minimal: ${cfg.minMag}\nShakemap: ${cfg.shakemap ? 'ON' : 'OFF'}\n\nPerintah:\n${prefix}autobmkg on/off\n${prefix}autobmkg add — tambah chat ini sebagai target\n${prefix}autobmkg remove — hapus chat ini dari target\n${prefix}autobmkg jadwal <HH:MM,HH:MM,...>\n${prefix}autobmkg shakemap on/off\n${prefix}autobmkg minmag <angka>\n${prefix}autobmkg test — cek gempa terbaru sekarang`)
  }
  if (action === 'on') { cfg.enabled = true; save(); return m.reply(`✅ Auto BMKG diaktifkan.\n\nTarget: ${cfg.targets.length ? cfg.targets.join(', ') : '(belum ada — gunakan ' + prefix + 'autobmkg add)'}`) }
  if (action === 'off') { cfg.enabled = false; save(); return m.reply(`❌ Auto BMKG dimatikan.`) }
  if (action === 'add') {
    if (!cfg.targets.includes(m.chat)) { cfg.targets.push(m.chat); save() }
    return m.reply(`✅ Chat ini ditambahkan sebagai target Auto BMKG.\n\nTotal target: ${cfg.targets.length}`)
  }
  if (action === 'remove') {
    cfg.targets = cfg.targets.filter(t => t !== m.chat); save()
    return m.reply(`✅ Chat ini dihapus dari target Auto BMKG.\n\nTotal target: ${cfg.targets.length}`)
  }
  if (action === 'jadwal') {
    const raw = args.slice(1).join(' ')
    const times = raw.split(/[\s,]+/).filter(Boolean)
    const ok = times.every(t => /^([01]?\d|2[0-3]):[0-5]\d$/.test(t))
    if (!times.length || !ok) return m.reply(`Format: ${prefix}autobmkg jadwal <HH:MM,HH:MM,...>\n\nContoh: ${prefix}autobmkg jadwal 00:00,06:00,12:00,18:00`)
    cfg.schedules = times.map(t => { const [h, mm] = t.split(':'); return `${h.padStart(2, '0')}:${mm}` }); save()
    return m.reply(`✅ Jadwal cek BMKG diset: ${cfg.schedules.join(', ')} WIB`)
  }
  if (action === 'shakemap') {
    const sub = (args[1] || '').toLowerCase()
    if (sub === 'on' || sub === 'off') { cfg.shakemap = sub === 'on'; save(); return m.reply(`✅ Shakemap: ${sub === 'on' ? 'ON' : 'OFF'}`) }
    return m.reply(`Shakemap saat ini: ${cfg.shakemap ? 'ON' : 'OFF'}\n\nFormat: ${prefix}autobmkg shakemap on/off`)
  }
  if (action === 'minmag') {
    const val = parseFloat(args[1])
    if (isNaN(val) || val < 0 || val > 10) return m.reply(`Format: ${prefix}autobmkg minmag <angka 0-10>\n\nContoh: ${prefix}autobmkg minmag 5`)
    cfg.minMag = val; save()
    return m.reply(`✅ Magnitudo minimal diset: ${val}`)
  }
  if (action === 'test' || action === 'cek') {
    try {
      const g = await fetchGempa()
      return m.reply(gempaText(g))
    } catch (e) { return m.reply(`❌ Gagal mengambil data BMKG: ${e.message}`) }
  }
  return m.reply(`Perintah tidak dikenal. Ketik ${prefix}autobmkg untuk status & daftar perintah.`)
}

const config = {
  name: 'weathersystemwatch',
  alias: ['wsw', 'autobmkg', 'weat', 'tbm'],
  category: 'owner',
  description: 'Sistem cuaca (Open-Meteo/BMKG/Met.no, tanpa key) & auto broadcast gempa BMKG',
  usage: '.wsw <aksi> | .autobmkg <aksi>',
  isOwner: true
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'tbm': 'autobmkg', 'weat': 'weathersystemwatch' };
  // (ctx.command dibiarkan apa adanya: argText mengupas kata yang diketik dari m.body; normalisasi dibawa variabel cmd lokal)
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  if (ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  if (cmd === 'weathersystemwatch' || cmd === 'wsw') return cmdWsw(m, ctx, prefix)
  if (cmd === 'autobmkg') return cmdAutobmkg(m, ctx, prefix)
  return m.reply(`Perintah tidak dikenal.`)
}

handler.command = ['weathersystemwatch', 'wsw', 'autobmkg', 'tbm', 'weat']
handler.help = ['wsw <status|lokasi|jadwal|threshold|alert|provider|test|...>', 'autobmkg <on|off|add|remove|jadwal|minmag|test>']
handler.tags = ['owner']

module.exports = handler