// .ip — lacak IP dari URL / domain / IP, format "IP TRACK RESULT".
// Upgrade 2026-11-30 (permintaan user, contoh screenshot .ip https://arxhi.bond):
// versi lama (RYO-YAMADA-MD, Stage 13) hanya terima IP mentah dan membalas
// JSON ipwho.is apa adanya. Versi ini terima URL/domain/IP, resolve DNS ke IP,
// lalu ambil geolokasi dari ip-api.com (field-nya sama persis dengan contoh:
// country, countryCode, regionName, region, city, zip, timezone, isp, org,
// as, lat, lon) dengan fallback ipwho.is bila ip-api gagal.
// Bukan duplikat .trackipv2 (premium, hanya terima IP mentah, output lebih
// kaya + kirim location & bendera) — .ip ini yang gratis dan sesuai contoh.
// IP privat / reserved ditolak (tidak ada gunanya dilacak + hindari recon).
const dns = require('dns')
let fetch = require('node-fetch')

const IP_API_FIELDS = 'status,message,country,countryCode,regionName,region,city,zip,timezone,isp,org,as,lat,lon,query'

function isIPv4(s) {
  return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(s || '')
}

function isPrivateIPv4(ip) {
  const p = (ip || '').split('.').map(Number)
  if (p.length !== 4 || p.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true
  if (p[0] === 10) return true
  if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true
  if (p[0] === 192 && p[1] === 168) return true
  if (p[0] === 127) return true
  if (p[0] === 169 && p[1] === 254) return true
  if (p[0] === 0) return true
  if (p[0] >= 224) return true
  return false
}

/**
 * Ambil hostname dari input user: URL lengkap, domain, atau IP mentah.
 * @param {String} raw input user
 * @returns {String} hostname / IP tanpa protokol, path, query, port
 */
function extractHost(raw) {
  let s = (raw || '').trim()
  s = s.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '')
  s = s.split('/')[0].split('?')[0].split('#')[0]
  s = s.replace(/:\d+$/, '')
  s = s.replace(/\.$/, '')
  return s.trim()
}

/**
 * Resolve hostname menjadi IPv4 (atau pakai langsung bila input sudah IP).
 * @param {String} host hostname / IP
 * @param {Function} [dnsFn] pengganti DNS (untuk tes): async (host) => ip
 * @returns {Promise<String>} IPv4
 */
async function resolveTarget(host, dnsFn) {
  if (!host) throw 'Mau lacak apa?'
  if (isIPv4(host)) return host
  if (/:/.test(host)) throw `IPv6 belum didukung, pakai IPv4 atau domain saja.`
  const resolve = dnsFn || (async (h) => {
    try {
      const addrs = await dns.promises.resolve4(h)
      return addrs && addrs[0]
    } catch (e) {
      const r = await dns.promises.lookup(h, { family: 4 })
      return r && r.address
    }
  })
  let ip
  try {
    ip = await resolve(host)
  } catch (e) {
    throw `Tidak bisa menemukan *${host}*. Periksa ejaannya, atau coba lagi nanti.`
  }
  if (!ip || !isIPv4(ip)) throw `Tidak bisa menemukan *${host}*. Periksa ejaannya, atau coba lagi nanti.`
  return ip
}

/**
 * Ambil info geolokasi IP dari ip-api.com (utama) atau ipwho.is (fallback).
 * @param {String} ip IPv4
 * @param {Function} [fetchFn] pengganti fetch (untuk tes)
 * @returns {Promise<Object>} bentuk umum: { ip, country, countryCode, regionName, region, city, zip, timezone, isp, org, as, lat, lon }
 */
async function fetchIpInfo(ip, fetchFn) {
  const doFetch = fetchFn || fetch
  try {
    const res = await doFetch(`http://ip-api.com/json/${ip}?fields=${IP_API_FIELDS}`, { timeout: 10000 })
    const j = await res.json()
    if (j && j.status === 'success') {
      return {
        ip: j.query || ip,
        country: j.country || '-', countryCode: j.countryCode || '',
        regionName: j.regionName || '-', region: j.region || '',
        city: j.city || '-', zip: j.zip || '-', timezone: j.timezone || '-',
        isp: j.isp || '-', org: j.org || '-', as: j.as || '-',
        lat: j.lat, lon: j.lon,
      }
    }
  } catch (e) { /* jatuh ke fallback */ }
  try {
    const res = await doFetch(`https://ipwho.is/${ip}`, { timeout: 10000 })
    const j = await res.json()
    if (j && j.success !== false) {
      return {
        ip: j.ip || ip,
        country: j.country || '-', countryCode: j.country_code || '',
        regionName: j.region || '-', region: '',
        city: j.city || '-', zip: j.postal || '-', timezone: (j.timezone && j.timezone.id) || '-',
        isp: (j.connection && j.connection.isp) || '-', org: (j.connection && j.connection.org) || '-',
        as: (j.connection && j.connection.asn) ? `AS${j.connection.asn}` : '-',
        lat: j.latitude, lon: j.longitude,
      }
    }
  } catch (e) { /* gagal semua */ }
  throw 'Gagal mengambil info IP. Coba lagi sebentar lagi.'
}

/**
 * Format info IP menjadi pesan "IP TRACK RESULT" seperti contoh user.
 * @param {Object} d info dari fetchIpInfo
 * @returns {String}
 */
function formatIpTrack(d) {
  const v = (x) => (x === undefined || x === null || x === '' ? '-' : String(x))
  const country = d.countryCode ? `${v(d.country)} (${d.countryCode})` : v(d.country)
  const region = d.region ? `${v(d.regionName)} (${d.region})` : v(d.regionName)
  const lines = [
    'IP TRACK RESULT',
    '',
    `${'IP'.padEnd(10)}: ${v(d.ip)}`,
    `${'Country'.padEnd(10)}: ${country}`,
    `${'Region'.padEnd(10)}: ${region}`,
    `${'City'.padEnd(10)}: ${v(d.city)}`,
    `${'ZIP'.padEnd(10)}: ${v(d.zip)}`,
    `${'Timezone'.padEnd(10)}: ${v(d.timezone)}`,
    '',
    `${'ISP'.padEnd(10)}: ${v(d.isp)}`,
    `${'Org'.padEnd(10)}: ${v(d.org)}`,
    `${'AS'.padEnd(10)}: ${v(d.as)}`,
    '',
    'Location',
    `${'Latitude'.padEnd(10)}: ${v(d.lat)}`,
    `${'Longitude'.padEnd(10)}: ${v(d.lon)}`,
  ]
  return '```\n' + lines.join('\n') + '\n```'
}

let handler = async (m, { text, usedPrefix, command }) => {
  let raw = (text || '').trim()
  if (!raw) throw `Mau lacak IP apa?\nContoh: ${usedPrefix + command} https://arxhi.bond\natau: ${usedPrefix + command} 104.21.90.141`
  let host = extractHost(raw)
  if (!host) throw `Alamatnya tidak bisa dibaca. Contoh: ${usedPrefix + command} https://arxhi.bond`
  // Panggil lewat handler.* supaya tes bisa mengganti resolve/fetch (mock).
  let ip = await handler.resolveTarget(host)
  if (isPrivateIPv4(ip)) throw `IP *${ip}* itu IP privat / lokal, tidak bisa dilacak.`
  let info = await handler.fetchIpInfo(ip)
  return m.reply(formatIpTrack(info))
}
handler.help = ['ip <url/domain/ip>']
handler.tags = ['tools']
handler.command = /^(ip|iptrack|lacakip)$/i
handler.limit = true
handler.register = true

handler.extractHost = extractHost
handler.resolveTarget = resolveTarget
handler.fetchIpInfo = fetchIpInfo
handler.formatIpTrack = formatIpTrack
handler.isPrivateIPv4 = isPrivateIPv4

module.exports = handler
