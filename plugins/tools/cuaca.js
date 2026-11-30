// .cuaca — cek cuaca kota lewat rute lokal /internet/cuaca
// (api.jaky.dev /v1/internet/cuaca, sumber data wttr.in).
// Hanya menampilkan field yang benar-benar ada di respons;
// tidak ada data cuaca yang di-hardcode di sini.
let fetch = require('node-fetch')

/**
 * Ambil data cuaca mentah (objek `result` dari envelope Jaky).
 * @param {String} kota nama kota
 * @param {Function} [fetchFn] pengganti fetch (untuk tes)
 * @returns {Promise<Object>} result: { location, current, forecasts, source }
 */
async function fetchCuaca(kota, fetchFn) {
  const doFetch = fetchFn || fetch
  let res
  try {
    res = await doFetch(global.API('local', '/internet/cuaca', { city: kota }))
  } catch (e) {
    throw 'Gagal mengambil cuaca. Coba lagi sebentar lagi.'
  }
  let json
  try {
    json = await res.json()
  } catch (e) {
    throw 'Gagal mengambil cuaca. Coba lagi sebentar lagi.'
  }
  if (!json || json.status === false || !json.result) {
    throw `Tidak bisa mengambil cuaca untuk *${kota}*. Periksa ejaan kotanya, atau coba lagi nanti.`
  }
  return json.result
}

/**
 * Format data cuaca menjadi pesan bahasa Indonesia yang rapi.
 * Hanya field yang ada yang ditampilkan.
 * @param {Object} r result dari /internet/cuaca
 * @returns {String}
 */
function formatCuaca(r) {
  const loc = (r && r.location) || {}
  const cur = (r && r.current) || {}
  const lines = []
  const kota = [loc.city, loc.region, loc.country].filter(Boolean).join(', ')
  lines.push(`🌤️ *Cuaca ${kota || '—'}*`)
  if (cur.temperatureC != null && cur.temperatureC !== '') {
    let suhu = `🌡️ Suhu: ${cur.temperatureC}°C`
    if (cur.feelsLikeC != null && cur.feelsLikeC !== '') suhu += ` (terasa ${cur.feelsLikeC}°C)`
    lines.push(suhu)
  }
  if (cur.condition) lines.push(`☁️ Kondisi: ${cur.condition}`)
  if (cur.humidity) lines.push(`💧 Kelembapan: ${cur.humidity}`)
  if (cur.windSpeedKmh || cur.windDirection) {
    lines.push(`💨 Angin: ${[cur.windSpeedKmh, cur.windDirection].filter(Boolean).join(' ')}`)
  }
  if (cur.uvIndex != null && cur.uvIndex !== '') lines.push(`☀️ Indeks UV: ${cur.uvIndex}`)
  if (cur.visibilityKm) lines.push(`👁️ Jarak pandang: ${cur.visibilityKm}`)
  if (cur.pressureHpa) lines.push(`📊 Tekanan udara: ${cur.pressureHpa}`)
  if (cur.cloudCover) lines.push(`☁️ Tutupan awan: ${cur.cloudCover}`)
  const forecasts = Array.isArray(r && r.forecasts) ? r.forecasts.slice(0, 3) : []
  if (forecasts.length) {
    lines.push('')
    lines.push('📅 *Prakiraan:*')
    for (const f of forecasts) {
      const parts = []
      if (f.maxTempC != null && f.minTempC != null) parts.push(`${f.minTempC}–${f.maxTempC}°C`)
      else if (f.avgTempC != null) parts.push(`rata-rata ${f.avgTempC}°C`)
      const astro = f.astronomy || {}
      if (astro.sunrise && astro.sunset) parts.push(`matahari ${astro.sunrise}–${astro.sunset}`)
      if (f.date) lines.push(`• ${f.date}: ${parts.join(', ')}`)
    }
  }
  if (r && r.source) lines.push('', `Sumber: ${r.source}`)
  return lines.join('\n')
}

let handler = async (m, { text, usedPrefix, command }) => {
  let kota = (text || '').trim()
  if (!kota) throw `Mau cek cuaca kota apa?\nContoh: ${usedPrefix + command} Jakarta`
  let result = await fetchCuaca(kota)
  m.reply(formatCuaca(result))
}
handler.help = ['cuaca <kota>']
handler.tags = ['internet']
handler.command = /^(cuaca|weather)$/i
handler.limit = true

handler.fetchCuaca = fetchCuaca
handler.formatCuaca = formatCuaca

module.exports = handler
