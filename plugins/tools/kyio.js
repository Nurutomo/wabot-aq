// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-kyio.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-kyio.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-kyio.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/kyiotools.js): 72 sub-command .kyio* lewat satu
// agregator publik https://api.kyio.web.id (free tier tanpa key, 10 RPM; key opsional
// tidak dipakai di sini). Tiap command = satu endpoint GET/POST dengan param url/q/text.
// Implementasi ini ditulis dari nol: tabel endpoint + runner generik + implementasi
// lokal (Node crypto/qrcode/dll) untuk util murni agar tidak tergantung API.
// DIKELUARKAN (tidak ditulis ulang): kyioamprem/amprem2/ampremverify + kyionftoken/
// nftoken2 (akun premium/token berbayar gratis = bypass berbayar), kyiobycf
// (bypass Cloudflare). kyioleak/kyiopasswordcheck TIDAK dikirim ke Kyio: leak dicek
// via HIBP k-anonymity (hanya prefix SHA-1), password dicek lokal.
const crypto = require('node:crypto')
const QRCode = require('qrcode')
const jsObf = require('javascript-obfuscator')

const BASE = 'https://api.kyio.web.id'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const TIMEOUT = 45000
const MAX_BYTES = 20 * 1024 * 1024

// [cmd, path, param('url'|'q'|'text'|'none'), method, hasil('auto'|'image'|'text')]
const TABLE = [
  ['kyiowhatsappreact', '/api/v2/tools/whatsapp-react', 'url', 'GET', 'auto'],
  ['kyiohamr', '/api/v2/tools/hamr', 'url', 'GET', 'auto'],
  ['kyiooriginality', '/api/v2/tools/originality', 'q', 'GET', 'auto'],
  ['kyiofirecrawl', '/api/v2/tools/firecrawl', 'url', 'GET', 'auto'],
  ['kyiomyip', '/api/v2/tools/myip', 'none', 'GET', 'auto'],
  ['kyionsfwcheck', '/api/v2/tools/nsfw', 'url', 'GET', 'auto'],
  ['kyioantinsfw', '/api/v2/tools/antinsfw', 'url', 'GET', 'auto'],
  ['kyiospotifycard', '/api/v2/tools/spotify-card', 'q', 'GET', 'image'],
  ['kyioyttranscript', '/api/v2/tools/transcript', 'url', 'GET', 'text'],
  ['kyioytsummary', '/api/v2/youtube-summary', 'url', 'GET', 'text'],
  ['kyioakunlama', '/api/v2/tools/akunlama', 'none', 'GET', 'auto'],
  ['kyiotempmail2', '/api/v2/tools/tempmail-v2', 'none', 'GET', 'auto'],
  ['kyiotempgmail', '/api/v2/tools/tempgmail', 'none', 'GET', 'auto'],
  ['kyioemailnator', '/api/v2/tools/emailnator', 'none', 'GET', 'auto'],
  ['kyiotempmailcreate', '/api/v2/tools/temp-mail', 'none', 'GET', 'auto'],
  ['kyiotempmailinbox', '/api/v2/tools/temp-mail-inbox', 'q', 'GET', 'auto'],
  ['kyiotempmailread', '/api/v2/tools/temp-mail-read', 'q', 'GET', 'auto'],
  ['kyiovp', '/api/v2/tools/vp', 'q', 'GET', 'auto'],
  ['kyiosql', '/api/v2/tools/sql-prettify', 'q', 'POST', 'text'],
  ['kyioanonto', '/api/v2/tools/anonto', 'url', 'GET', 'auto'],
  ['kyiobomso', '/api/v2/tools/bomso', 'url', 'GET', 'auto'],
  ['kyiocjstoesm', '/api/v2/tools/cjstoesm', 'q', 'POST', 'text'],
  ['kyioesmtocjs', '/api/v2/tools/esmtocjs', 'q', 'POST', 'text'],
  ['kyiowhatsappchannel', '/api/v2/tools/whatsappchannel', 'url', 'GET', 'auto'],
  ['kyioroblox', '/api/v2/tools/roblox', 'q', 'GET', 'auto'],
  ['kyioaidetector', '/api/v2/tools/ai-detector', 'q', 'GET', 'auto'],
  ['kyiossweb', '/api/v2/tools/ssweb', 'url', 'GET', 'image'],
  ['kyioremini', '/api/v2/tools/remini', 'url', 'POST', 'image'],
  ['kyioimgcompress', '/api/v2/tools/iloveimg-compress', 'url', 'POST', 'image'],
  ['kyioimgresize', '/api/v2/tools/iloveimg-resize', 'url', 'POST', 'image'],
  ['kyiounblur', '/api/v2/tools/unblur', 'url', 'POST', 'image'],
  ['kyiomaclookup', '/api/v2/tools/mac-lookup', 'q', 'GET', 'auto'],
  ['kyiowifiqr', '/api/v2/tools/wifi-qr', 'q', 'GET', 'image'],
  ['kyioproxy', '/api/v2/tools/proxy', 'none', 'GET', 'auto'],
  ['kyioipcheck', '/api/v2/tools/ipcheck', 'q', 'GET', 'auto'],
  ['kyioimgur', '/api/v2/tools/imgur', 'url', 'POST', 'auto'],
  ['kyioimgbb', '/api/v2/tools/imgbb', 'url', 'POST', 'auto'],
  ['kyiogofile', '/api/v2/tools/gofile', 'url', 'POST', 'auto'],
  ['kyiosfile', '/api/v2/tools/sfile', 'url', 'POST', 'auto'],
  ['kyiotop4top', '/api/v2/tools/top4top', 'url', 'POST', 'auto'],
  ['kyiogenemail', '/api/v2/tools/generator-email', 'none', 'GET', 'auto']
]
const ROWS = Object.fromEntries(TABLE.map((r) => [r[0], r]))
const HINTS = {
  kyiowhatsappreact: '<url pesan WA>', kyiohamr: '<link panjang>', kyiooriginality: '<teks>',
  kyiofirecrawl: '<url>', kyiomyip: '', kyionsfwcheck: '<url gambar>', kyioantinsfw: '<url gambar>',
kyiospotifycard: '<judul lagu>', kyioyttranscript: '<link YouTube>',
  kyioytsummary: '<link YouTube>', kyioakunlama: '', kyiotempmail2: '', kyiotempgmail: '',
  kyioemailnator: '', kyiotempmailcreate: '', kyiotempmailinbox: '<alamat email>',
  kyiotempmailread: '<id pesan>', kyiovp: '<teks>', kyiosql: '<query SQL>', kyioanonto: '<link panjang>',
  kyiobomso: '<link panjang>', kyiocjstoesm: '<kode CJS>', kyioesmtocjs: '<kode ESM>',
  kyiowhatsappchannel: '<link saluran WA>', kyioroblox: '<username Roblox>', kyioaidetector: '<teks>',
  kyiossweb: '<url website>', kyioremini: '<url foto>', kyioimgcompress: '<url foto>',
  kyioimgresize: '<url foto>', kyiounblur: '<url foto>', kyiomaclookup: '<MAC address>',
  kyiowifiqr: '<ssid|password>', kyioproxy: '', kyioipcheck: '<ip>', kyioimgur: '<url foto>',
  kyioimgbb: '<url foto>', kyiogofile: '<url file>', kyiosfile: '<url file>',
  kyiotopup: '<url file>', kyiotop4top: '<url file>', kyiogenemail: ''
}
const NEED_ARG = new Set(Object.keys(HINTS).filter((k) => HINTS[k]))

const config = {
  name: 'kyiotools',
  alias: ['kyio', ...TABLE.map((r) => r[0]),
    'kyiohash', 'kyiobase64', 'kyiojwt', 'kyiouuid', 'kyioslugify', 'kyiotextstats',
    'kyioroman', 'kyiourlcodec', 'kyiolorem', 'kyiosubnet', 'kyiomacgen', 'kyiorandomname',
    'kyiocron', 'kyiopasswordcheck', 'kyioleak', 'kyionikparser', 'kyioaes', 'kyiojsonminify',
    'kyioyamljson', 'kyiojsonxml', 'kyiomarkdown', 'kyioobfuscate', 'kyioqrcode', 'kyiobasicauth', 'kls', 'kywh', 'kyhm', 'kyrg', 'kyfr', 'kip', 'kck', 'kfw', 'krd', 'kpt', 'kry', 'kykn', 'kor', 'kyie', 'kox', 'kad', 'kysq', 'kto', 'kybm', 'kycj', 'kysm', 'kel', 'kyrb', 'kyss', 'kni', 'kymg', 'kze', 'kynb', 'kymc', 'kywf', 'kxy', 'kypc', 'kyib', 'kygf', 'kysf', 'kytp', 'ksh', 'kybs', 'kyjw', 'kid', 'kfy', 'kan', 'kyrl', 'kylr', 'kysb', 'kyrn', 'kycr', 'kyps', 'kak', 'kynk', 'kyym', 'kml', 'kymr', 'kybf', 'kyqr', 'kth'],
  category: 'tools',
  description: 'Kyio Tools — 67 command (API publik api.kyio.web.id + util lokal)',
  usage: '.kyiotools | .kyioqrcode <teks> | .kyiohash <teks> | .kyiossweb <url>'
}

// ---------- util lokal ----------
const isUrl = (s) => /^https?:\/\/\S+$/i.test(s || '')
const cut = (s, n = 3500) => { const t = String(s ?? ''); return t.length > n ? t.slice(0, n) + '\n…(dipotong)' : t }
const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

function sha1hex(s) { return crypto.createHash('sha1').update(s).digest('hex') }
function localHash(arg) {
  if (!arg) return 'Contoh: .kyiohash <teks>\nMengembalikan MD5, SHA-1, SHA-256 dan SHA-512 dari teks.'
  return ['MD5: ' + crypto.createHash('md5').update(arg).digest('hex'),
    'SHA-1: ' + sha1hex(arg),
    'SHA-256: ' + crypto.createHash('sha256').update(arg).digest('hex'),
    'SHA-512: ' + crypto.createHash('sha512').update(arg).digest('hex')].join('\n')
}
function localBase64(arg) {
  const m = arg.match(/^(enc|decode|dec)\s*\|?\s*([\s\S]+)$/i)
  if (!m) return 'Contoh: .kyiobase64 enc|<teks> atau .kyiobase64 dec|<base64>'
  if (/^enc/i.test(m[1])) return Buffer.from(m[2], 'utf8').toString('base64')
  try { return Buffer.from(m[2].trim(), 'base64').toString('utf8') } catch { return 'Base64 tidak valid.' }
}
function localJwt(arg) {
  if (!arg) return 'Contoh: .kyiojwt <token JWT>'
  const parts = arg.trim().split('.')
  if (parts.length !== 3) return 'Token JWT harus punya 3 bagian dipisah titik.'
  try {
    const dec = (p) => JSON.parse(Buffer.from(p, 'base64').toString('utf8'))
    const h = dec(parts[0]); const p = dec(parts[1])
    const exp = p.exp ? `\nKadaluarsa: ${new Date(p.exp * 1000).toLocaleString('id-ID')} (${p.exp * 1000 < Date.now() ? 'SUDAH LEWAT' : 'masih berlaku'})` : ''
    return `Header:\n${JSON.stringify(h, null, 2)}\n\nPayload:\n${JSON.stringify(p, null, 2)}${exp}`
  } catch { return 'Token JWT tidak bisa di-decode (bukan JSON/base64 valid).' }
}
function localSlugify(arg) {
  if (!arg) return 'Contoh: .kyioslugify <teks>'
  return arg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || '(kosong)'
}
function localTextStats(arg) {
  if (!arg) return 'Contoh: .kyiotextstats <teks>'
  const words = arg.trim().split(/\s+/).filter(Boolean)
  const sentences = arg.split(/[.!?]+/).filter((s) => s.trim()).length
  const paras = arg.split(/\n\s*\n/).filter((s) => s.trim()).length
  return [`Karakter: ${arg.length}`, `Karakter (tanpa spasi): ${arg.replace(/\s/g, '').length}`,
    `Kata: ${words.length}`, `Kalimat: ${sentences}`, `Paragraf: ${paras}`,
    `Waktu baca: ~${Math.max(1, Math.ceil(words.length / 200))} menit`].join('\n')
}
const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
function localRoman(arg) {
  if (!arg) return 'Contoh: .kyioroman <angka 1-3999> atau <angka Romawi>'
  if (/^\d+$/.test(arg.trim())) {
    let n = parseInt(arg, 10)
    if (n < 1 || n > 3999) return 'Angka harus 1-3999.'
    let out = ''
    for (const [v, s] of ROMAN) while (n >= v) { out += s; n -= v }
    return `${arg.trim()} = ${out}`
  }
  const up = arg.trim().toUpperCase()
  if (!/^[MDCLXVI]+$/.test(up)) return 'Masukkan angka (1-3999) atau angka Romawi yang valid.'
  let total = 0
  const val = { M: 1000, D: 500, C: 100, L: 50, X: 10, V: 5, I: 1 }
  for (let i = 0; i < up.length; i++) total += val[up[i]] < (val[up[i + 1]] || 0) ? -val[up[i]] : val[up[i]]
  return `${up} = ${total}`
}
function localUrlCodec(arg) {
  const m = arg.match(/^(enc|decode|dec)\s*\|?\s*([\s\S]+)$/i)
  if (!m) return 'Contoh: .kyiourlcodec enc|<teks> atau .kyiourlcodec dec|<teks>'
  try { return /^enc/i.test(m[1]) ? encodeURIComponent(m[2]) : decodeURIComponent(m[2]) } catch { return 'Teks tidak bisa di-decode sebagai URL.' }
}
const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in culpa qui officia deserunt mollit anim id est laborum'.split(' ')
function localLorem(arg) {
  const n = Math.min(500, Math.max(1, parseInt(arg, 10) || 50))
  const out = []
  for (let i = 0; i < n; i++) out.push(LOREM[Math.floor(Math.random() * LOREM.length)])
  return out.join(' ')
}
function localSubnet(arg) {
  const m = String(arg || '').trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/)
  if (!m) return 'Contoh: .kyiosubnet 192.168.1.0/24'
  const oct = m.slice(1, 5).map(Number); const bits = parseInt(m[5], 10)
  if (oct.some((o) => o > 255) || bits > 32) return 'CIDR tidak valid.'
  const ip = ((oct[0] << 24) | (oct[1] << 16) | (oct[2] << 8) | oct[3]) >>> 0
  const mask = bits === 0 ? 0 : (0xFFFFFFFF << (32 - bits)) >>> 0
  const net = (ip & mask) >>> 0; const bc = (net | (~mask >>> 0)) >>> 0
  const f = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
  const hosts = bits >= 31 ? 0 : Math.pow(2, 32 - bits) - 2
  return [`Network: ${f(net)}`, `Broadcast: ${f(bc)}`, `Netmask: ${f(mask)}`, `Host pertama: ${bits >= 31 ? '-' : f(net + 1)}`, `Host terakhir: ${bits >= 31 ? '-' : f(bc - 1)}`, `Jumlah host: ${hosts}`].join('\n')
}
function localMacGen() {
  const b = crypto.randomBytes(6); b[0] = (b[0] & 0xFE) | 0x02
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join(':').toUpperCase()
}
const FIRST = ['Aldi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fitri', 'Gilang', 'Hana', 'Irfan', 'Joko', 'Kirana', 'Lukman', 'Maya', 'Nadia', 'Putri', 'Raka', 'Sinta', 'Tono', 'Wulan', 'Yoga']
const LAST = ['Saputra', 'Wijaya', 'Pratama', 'Kusuma', 'Santoso', 'Nugroho', 'Rahmawati', 'Setiawan', 'Hidayat', 'Lestari']
function localRandomName() { return FIRST[Math.floor(Math.random() * FIRST.length)] + ' ' + LAST[Math.floor(Math.random() * LAST.length)] }
function localCron(arg) {
  if (!arg) return 'Contoh: .kyiocron 0 9 * * *\nFormat: menit jam tanggal bulan hari (0-6, 0=Minggu).'
  const p = arg.trim().split(/\s+/)
  if (p.length !== 5) return 'Ekspresi cron harus 5 kolom: menit jam tanggal bulan hari.'
  const names = ['menit', 'jam', 'tanggal', 'bulan', 'hari']
  const ranges = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]]
  const lines = p.map((v, i) => {
    if (v === '*') return `${names[i]}: setiap`
    if (/^\d+$/.test(v)) { const n = +v; return n < ranges[i][0] || n > ranges[i][1] ? `${names[i]}: ${v} (DI LUAR RENTANG ${ranges[i][0]}-${ranges[i][1]})` : `${names[i]}: ${v}` }
    if (v.startsWith('*/')) return `${names[i]}: tiap ${v.slice(2)}`
    return `${names[i]}: ${v}`
  })
  return ['Cron: ' + arg.trim(), ...lines].join('\n')
}
function localPasswordCheck(arg) {
  if (!arg) return 'Contoh: .kyiopasswordcheck <password>\nPassword TIDAK dikirim ke server mana pun — dicek lokal.'
  let score = 0
  if (arg.length >= 8) score++
  if (arg.length >= 12) score++
  if (arg.length >= 16) score++
  if (/[a-z]/.test(arg) && /[A-Z]/.test(arg)) score++
  if (/\d/.test(arg)) score++
  if (/[^A-Za-z0-9]/.test(arg)) score++
  const label = ['Sangat lemah', 'Lemah', 'Lemah', 'Sedang', 'Cukup kuat', 'Kuat', 'Sangat kuat'][score]
  const tips = []
  if (arg.length < 12) tips.push('minimal 12 karakter')
  if (!/[A-Z]/.test(arg)) tips.push('tambah huruf besar')
  if (!/\d/.test(arg)) tips.push('tambah angka')
  if (!/[^A-Za-z0-9]/.test(arg)) tips.push('tambah simbol')
  return `Kekuatan: ${label} (${score}/6)\nPanjang: ${arg.length} karakter${tips.length ? '\nSaran: ' + tips.join(', ') : ''}`
}
async function localLeak(arg) {
  if (!arg) return 'Contoh: .kyioleak <password>\nDicek via HIBP k-anonymity: hanya 5 karakter pertama hash SHA-1 yang dikirim, password utuh tidak pernah keluar.'
  const h = sha1hex(arg).toUpperCase()
  const res = await fetch('https://api.pwnedpasswords.com/range/' + h.slice(0, 5), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error('HIBP HTTP ' + res.status)
  const body = await res.text()
  const hit = body.split('\n').find((l) => l.split(':')[0].trim() === h.slice(5))
  if (!hit) return 'Password ini TIDAK ditemukan di database kebocoran Have I Been Pwned. (Tetap pakai password unik per layanan.)'
  return `Password ini SUDAH BOCOR — muncul ${parseInt(hit.split(':')[1], 10).toLocaleString('id-ID')} kali di database kebocoran. Ganti segera dan jangan dipakai lagi.`
}
const PROV = { 11: 'Aceh', 12: 'Sumatera Utara', 13: 'Sumatera Barat', 14: 'Riau', 15: 'Jambi', 16: 'Sumatera Selatan', 17: 'Bengkulu', 18: 'Lampung', 19: 'Kep. Bangka Belitung', 21: 'Kep. Riau', 31: 'DKI Jakarta', 32: 'Jawa Barat', 33: 'Jawa Tengah', 34: 'DI Yogyakarta', 35: 'Jawa Timur', 36: 'Banten', 51: 'Bali', 52: 'Nusa Tenggara Barat', 53: 'Nusa Tenggara Timur', 61: 'Kalimantan Barat', 62: 'Kalimantan Tengah', 63: 'Kalimantan Selatan', 64: 'Kalimantan Timur', 65: 'Kalimantan Utara', 71: 'Sulawesi Utara', 72: 'Sulawesi Tengah', 73: 'Sulawesi Selatan', 74: 'Sulawesi Tenggara', 75: 'Gorontalo', 76: 'Sulawesi Barat', 81: 'Maluku', 82: 'Maluku Utara', 91: 'Papua', 92: 'Papua Barat' }
const BULAN = { '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April', '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus', '09': 'September', 10: 'Oktober', 11: 'November', 12: 'Desember' }
function localNik(arg) {
  const nik = String(arg || '').replace(/\D/g, '')
  if (nik.length !== 16) return 'Contoh: .kyionikparser <16 digit NIK>\nHanya format NIK yang di-decode secara lokal (provinsi, tanggal lahir, gender).'
  const tgl = parseInt(nik.slice(6, 8), 10); const bln = nik.slice(8, 10); const thn = nik.slice(10, 12)
  const perempuan = tgl > 40; const hari = perempuan ? tgl - 40 : tgl
  const tahun = parseInt(thn, 10) > 50 ? '19' + thn : '20' + thn
  if (hari < 1 || hari > 31 || !BULAN[bln]) return 'NIK tidak valid (tanggal lahir tidak masuk akal).'
  return [`Provinsi: ${PROV[nik.slice(0, 2)] || 'Kode ' + nik.slice(0, 2)}`, `Kab/Kota: kode ${nik.slice(0, 4)}`,
    `Tanggal lahir: ${hari} ${BULAN[bln]} ${tahun}`, `Jenis kelamin: ${perempuan ? 'Perempuan' : 'Laki-laki'}`,
    `Nomor urut: ${nik.slice(12)}`].join('\n')
}
function localAes(arg) {
  const m = arg.match(/^(enc|dec)\s*\|\s*([^|]+)\s*\|\s*([\s\S]+)$/)
  if (!m) return 'Contoh: .kyioaes enc|passphrase|teks atau .kyioaes dec|passphrase|teks-enkripsi (format iv:ct base64).'
  const key = crypto.scryptSync(m[2], 'kyio-aes-salt', 32)
  if (m[1] === 'enc') {
    const iv = crypto.randomBytes(16)
    const c = crypto.createCipheriv('aes-256-cbc', key, iv)
    return iv.toString('base64') + ':' + Buffer.concat([c.update(m[3], 'utf8'), c.final()]).toString('base64')
  }
  const parts = m[3].split(':')
  if (parts.length !== 2) return 'Format hasil enkripsi harus iv:ct (base64).'
  try {
    const d = crypto.createDecipheriv('aes-256-cbc', key, Buffer.from(parts[0], 'base64'))
    return Buffer.concat([d.update(Buffer.from(parts[1], 'base64')), d.final()]).toString('utf8')
  } catch { return 'Gagal dekripsi — passphrase salah atau data rusak.' }
}
function localJsonMinify(arg) {
  if (!arg) return 'Contoh: .kyiojsonminify {"a": 1}'
  try { return JSON.stringify(JSON.parse(arg)) } catch { return 'JSON tidak valid.' }
}
function localYamlJson(arg) {
  if (!arg) return 'Contoh: .kyioyamljson nama: budi\\nusia: 20 (mapping datar, 1 level).'
  try {
    const out = {}
    for (const line of arg.split('\n')) {
      const t = line.trim()
      if (!t || t.startsWith('#')) continue
      const i = t.indexOf(':')
      if (i < 0) throw new Error('baris tanpa titik dua: ' + t)
      const k = t.slice(0, i).trim(); let v = t.slice(i + 1).trim()
      if (/^-?\d+$/.test(v)) v = parseInt(v, 10)
      else if (/^-?\d+\.\d+$/.test(v)) v = parseFloat(v)
      else if (v === 'true') v = true
      else if (v === 'false') v = false
      else if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
      out[k] = v
    }
    return JSON.stringify(out, null, 2)
  } catch (e) { return 'YAML tidak bisa diparse: ' + e.message }
}
function localJsonXml(arg) {
  if (!arg) return 'Contoh: .kyiojsonxml {"nama":"budi"}'
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const build = (v, tag) => {
    if (v === null || v === undefined) return `<${tag}/>`
    if (Array.isArray(v)) return v.map((x) => build(x, tag)).join('')
    if (typeof v === 'object') return `<${tag}>${Object.entries(v).map(([k, x]) => build(x, k.replace(/[^A-Za-z0-9_]/g, '_'))).join('')}</${tag}>`
    return `<${tag}>${esc(v)}</${tag}>`
  }
  try { return '<?xml version="1.0" encoding="UTF-8"?>\n' + build(JSON.parse(arg), 'root') } catch { return 'JSON tidak valid.' }
}
function localMarkdown(arg) {
  if (!arg) return 'Contoh: .kyiomarkdown # Judul\\n**tebal** dan *miring*'
  return arg.replace(/^#{1,6}\s*/gm, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1').replace(/_([^_]+)_/g, '$1').replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^[-*]\s+/gm, '• ').trim()
}
function localBasicAuth(arg) {
  const m = arg.match(/^(enc|dec)\s*\|\s*([\s\S]+)$/)
  if (!m) return 'Contoh: .kyiobasicauth enc|username:password atau .kyiobasicauth dec|<base64>'
  if (m[1] === 'enc') return 'Basic ' + Buffer.from(m[2], 'utf8').toString('base64')
  try {
    const s = Buffer.from(m[2].replace(/^Basic\s+/i, ''), 'base64').toString('utf8')
    return s.includes(':') ? s : 'Hasil decode bukan format username:password.'
  } catch { return 'Base64 tidak valid.' }
}
async function localQr(arg, m, sock) {
  if (!arg) { await m.reply('Contoh: .kyioqrcode <teks/url>'); return }
  const png = await QRCode.toBuffer(arg, { width: 512, margin: 2 })
  await sock.sendMessage(m.chat, { image: png, caption: 'QR: ' + arg.slice(0, 200) }, { quoted: m })
}
async function localObfuscate(arg, m) {
  if (!arg) { await m.reply('Contoh: .kyioobfuscate <kode JS> (atau reply pesan kode)'); return }
  try {
    const out = jsObf.obfuscate(arg, { compact: true, controlFlowFlattening: false, stringArray: true, stringArrayThreshold: 0.75 }).getObfuscatedCode()
    await m.reply(cut(out, 3500))
  } catch (e) { await m.reply('Gagal obfuscate: ' + String(e.message).slice(0, 150)) }
}
const LOCAL = {
  kyiohash: (a) => localHash(a), kyiobase64: (a) => localBase64(a), kyiojwt: (a) => localJwt(a),
  kyiouuid: () => crypto.randomUUID(), kyioslugify: (a) => localSlugify(a),
  kyiotextstats: (a) => localTextStats(a), kyioroman: (a) => localRoman(a),
  kyiourlcodec: (a) => localUrlCodec(a), kyiolorem: (a) => localLorem(a),
  kyiosubnet: (a) => localSubnet(a), kyiomacgen: () => localMacGen(),
  kyiorandomname: () => localRandomName(), kyiocron: (a) => localCron(a),
  kyiopasswordcheck: (a) => localPasswordCheck(a), kyioleak: (a) => localLeak(a),
  kyionikparser: (a) => localNik(a), kyioaes: (a) => localAes(a),
  kyiojsonminify: (a) => localJsonMinify(a), kyioyamljson: (a) => localYamlJson(a),
  kyiojsonxml: (a) => localJsonXml(a), kyiomarkdown: (a) => localMarkdown(a),
  kyiobasicauth: (a) => localBasicAuth(a)
}

// ---------- runner Kyio ----------
function pickUrls(obj, depth = 0, out = []) {
  if (!obj || depth > 4) return out
  if (typeof obj === 'string') { if (isUrl(obj)) out.push(obj); return out }
  if (Array.isArray(obj)) { for (const v of obj) pickUrls(v, depth + 1, out); return out }
  if (typeof obj === 'object') {
    for (const k of ['download_url', 'downloadUrl', 'url', 'link', 'download', 'image', 'image_url', 'result', 'file', 'audio', 'video']) {
      if (typeof obj[k] === 'string' && isUrl(obj[k])) out.push(obj[k])
    }
    for (const v of Object.values(obj)) pickUrls(v, depth + 1, out)
  }
  return out
}
function prettyJson(data) {
  if (typeof data === 'string') return data
  const flat = []
  const walk = (o, pre = '') => {
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      for (const [k, v] of Object.entries(o)) {
        if (v && typeof v === 'object') walk(v, pre + k + '.')
        else if (v !== null && v !== undefined && v !== '') flat.push(`${pre}${k}: ${v}`)
      }
    }
  }
  walk(data)
  if (flat.length) return flat.slice(0, 30).join('\n')
  return cut(JSON.stringify(data, null, 2), 3000)
}
async function runKyio(cmd, arg, m, sock) {
  const row = ROWS[cmd]
  const url = new URL(BASE + row[1])
  let res
  if (row[3] === 'POST') {
    const body = row[2] === 'url' ? { url: arg } : row[2] === 'text' ? { text: arg } : { q: arg }
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT) })
  } else {
    if (row[2] === 'url') url.searchParams.set('url', arg)
    else if (row[2] === 'q') url.searchParams.set('q', arg)
    else if (row[2] === 'text') url.searchParams.set('text', arg)
    res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(TIMEOUT) })
  }
  if (!res.ok) throw new Error(`Kyio HTTP ${res.status}`)
  const ctype = String(res.headers.get('content-type') || '')
  if (ctype.includes('image/')) {
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length < 200) throw new Error('gambar hasil kosong')
    await sock.sendMessage(m.chat, { image: buf, caption: `Hasil ${cmd}` }, { quoted: m })
    return
  }
  const textBody = await res.text()
  let data
  try { data = JSON.parse(textBody) } catch { data = textBody }
  const urls = pickUrls(data)
  if (row[4] === 'image' || (urls.length && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(urls[0]))) {
    const imgUrl = urls[0]
    const head = await fetch(imgUrl, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(TIMEOUT) })
    if (!head.ok) throw new Error(`unduh gambar HTTP ${head.status}`)
    const buf = Buffer.from(await head.arrayBuffer())
    const headStr = buf.subarray(0, 120).toString('utf8').trimStart().toLowerCase()
    if (buf.length < 200 || headStr.startsWith('<!doctype html') || headStr.startsWith('<html')) throw new Error('server mengembalikan halaman web, bukan gambar')
    await sock.sendMessage(m.chat, { image: buf, caption: `Hasil ${cmd}` }, { quoted: m })
    return
  }
  if (urls.length && row[4] === 'auto') {
    await m.reply(`Hasil ${cmd}:\n${urls.slice(0, 5).join('\n')}`)
    return
  }
  const out = typeof data === 'string' ? data : prettyJson(data)
  if (!String(out || '').trim()) throw new Error('API tidak mengembalikan hasil')
  await m.reply(cut(out))
}

const MENU = 'KYIO TOOLS — 67 command (api.kyio.web.id, free tanpa key)\n\n'
  + 'Gambar/link: .kyiossweb <url> · .kyiospotifycard <lagu> · .kyiowifiqr <ssid|pass> · .kyioremini <url foto> · .kyioimgcompress/.kyioimgresize/.kyiounblur <url foto>\n'
  + 'Teks/cek: .kyioaidetector/.kyiooriginality <teks> · .kyioyttranscript/.kyioytsummary <link YT> · .kyioroblox <user> · .kyioipcheck <ip> · .kyiomyip · .kyioproxy · .kyiomaclookup <MAC>\n'
  + 'Email sekali pakai: .kyiotempmailcreate · .kyiotempmailinbox <email> · .kyiotempmailread <id> · .kyiotempgmail · .kyiotempmail2 · .kyioemailnator · .kyiogenemail · .kyioakunlama\n'
  + 'Shortlink: .kyiohamr/.kyioanonto/.kyiobomso <link> · .kyiofirecrawl <url> · .kyiowhatsappchannel <link> · .kyiowhatsappreact <url>\n'
  + 'Upload: .kyioimgur/.kyioimgbb/.kyiogofile/.kyiosfile/.kyiotop4top <url file>\n'
  + 'Kode: .kyiosql <query> · .kyiocjstoesm/.kyioesmtocjs <kode> · .kyioobfuscate <kode>\n'
  + 'Util lokal: .kyiohash .kyiobase64 .kyiojwt .kyiouuid .kyioslugify .kyiotextstats .kyioroman .kyiourlcodec .kyiolorem .kyiosubnet .kyiomacgen .kyiorandomname .kyiocron .kyiopasswordcheck .kyioleak .kyionikparser .kyioaes .kyiojsonminify .kyioyamljson .kyiojsonxml .kyiomarkdown .kyiobasicauth .kyioqrcode\n'
  + 'Tidak tersedia: amprem/nftoken/bycf (bypass berbayar) tidak ditulis ulang.'

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'kad': 'kyiotempmailread', 'kak': 'kyioleak', 'kan': 'kyioroman', 'kck': 'kyionsfwcheck', 'kel': 'kyiowhatsappchannel', 'kfw': 'kyioantinsfw', 'kfy': 'kyioslugify', 'kid': 'kyiouuid', 'kip': 'kyiomyip', 'kls': 'kyiotools', 'kml': 'kyiojsonxml', 'kni': 'kyioremini', 'kor': 'kyioemailnator', 'kox': 'kyiotempmailinbox', 'kpt': 'kyioyttranscript', 'krd': 'kyiospotifycard', 'kry': 'kyioytsummary', 'ksh': 'kyiohash', 'kth': 'kyiobasicauth', 'kto': 'kyioanonto', 'kxy': 'kyioproxy', 'kybf': 'kyioobfuscate', 'kybm': 'kyiobomso', 'kybs': 'kyiobase64', 'kycj': 'kyiocjstoesm', 'kycr': 'kyiocron', 'kyfr': 'kyiofirecrawl', 'kygf': 'kyiogofile', 'kyhm': 'kyiohamr', 'kyib': 'kyioimgbb', 'kyie': 'kyiotempmailcreate', 'kyjw': 'kyiojwt', 'kykn': 'kyioakunlama', 'kylr': 'kyiolorem', 'kymc': 'kyiomaclookup', 'kymg': 'kyioimgcompress', 'kymr': 'kyiomarkdown', 'kynb': 'kyiounblur', 'kynk': 'kyionikparser', 'kypc': 'kyioipcheck', 'kyps': 'kyiopasswordcheck', 'kyqr': 'kyioqrcode', 'kyrb': 'kyioroblox', 'kyrg': 'kyiooriginality', 'kyrl': 'kyiourlcodec', 'kyrn': 'kyiorandomname', 'kysb': 'kyiosubnet', 'kysf': 'kyiosfile', 'kysm': 'kyioesmtocjs', 'kysq': 'kyiosql', 'kyss': 'kyiossweb', 'kytp': 'kyiotop4top', 'kywf': 'kyiowifiqr', 'kywh': 'kyiowhatsappreact', 'kyym': 'kyioyamljson', 'kze': 'kyioimgresize' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    if (command === 'kyio' || command === 'kyiotools') { await m.reply(MENU); return }
    if (command === 'kyioqrcode') { await localQr(arg, m, sock); return }
    if (command === 'kyioobfuscate') {
      const src = arg || (m.quoted && (m.quoted.text || '')) || ''
      await localObfuscate(src, m); return
    }
    if (LOCAL[command]) {
      const out = await LOCAL[command](arg)
      await m.reply(cut(String(out)))
      return
    }
    if (!ROWS[command]) { await m.reply(MENU); return }
    if (NEED_ARG.has(command) && !arg) { await m.reply(`Contoh: .${command} ${HINTS[command]}`); return }
    if (ROWS[command][2] === 'url' && arg && !isUrl(arg)) { await m.reply('Kirim link lengkap (https://...).'); return }
    await runKyio(command, arg, m, sock)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['kyiotools', 'kyioqrcode <teks>', 'kyiohash <teks>', 'kyiossweb <url>', 'kyiotempmailcreate']
handler.tags = ['tools']

module.exports = handler