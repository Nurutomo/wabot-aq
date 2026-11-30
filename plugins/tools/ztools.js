// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ztools.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ztools.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ztools.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/ztools.js): tools ZelAPI — code runner,
// obfuscator, konverter ESM↔CJS, domain lookup, ambil source situs, speed test.
// Referensi butuh key zelapi (zelapi.eu.cc) yang tidak dimiliki bot — implementasi
// ini ditulis dari nol dengan cara lokal/publik: obfuscate via lib
// javascript-obfuscator, konverter ESM↔CJS lokal (transform regex), domain via
// DNS Node + ip-api.com, source via fetch, speed test via fetch + timing.
// DIKELUARKAN: zcode (menjalankan kode JS arbitrer = eksekusi kode, dilarang).
const dns = require('node:dns/promises')
const jsObf = require('javascript-obfuscator')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const TIMEOUT = 30000
const cut = (s, n = 3500) => { const t = String(s ?? ''); return t.length > n ? t.slice(0, n) + '\n…(dipotong)' : t }

const config = {
  name: 'ztools',
  alias: ['zconvert', 'zdomain', 'zesmcjs', 'zobfuscate', 'zsource', 'zspeedweb', 'zwebtest', 'zcon', 'zdo', 'zes', 'zob', 'zso', 'zspe', 'zwe'],
  category: 'tools',
  description: 'Z-Tools — obfuscator, konverter ESM/CJS, domain, source situs, speed test (lokal/publik)',
  usage: '.ztools | .zobfuscate <kode> | .zdomain <domain> | .zsource <url> | .zwebtest <url>'
}

function toEsm(code) {
  let out = code
  out = out.replace(/const\s+(\w+)\s*=\s*require\(['"]([^'"]+)['"]\)\s*;?/g, "import $1 from '$2'")
  out = out.replace(/const\s*\{\s*([^}]+)\s*\}\s*=\s*require\(['"]([^'"]+)['"]\)\s*;?/g, "import { $1 } from '$2'")
  out = out.replace(/module\.exports\s*=\s*/g, 'export default ')
  out = out.replace(/exports\.(\w+)\s*=/g, 'export const $1 =')
  return out
}
function toCjs(code) {
  let out = code
  out = out.replace(/import\s+(\w+)\s+from\s+['"]([^'"]+)['"]\s*;?/g, "const $1 = require('$2')")
  out = out.replace(/import\s*\{\s*([^}]+)\s*\}\s*from\s+['"]([^'"]+)['"]\s*;?/g, "const { $1 } = require('$2')")
  out = out.replace(/export\s+default\s+/g, 'module.exports = ')
  out = out.replace(/export\s+const\s+(\w+)\s*=/g, 'const $1 =')
  out = out.replace(/export\s+\{([^}]+)\}\s*;?/g, (_, names) => 'module.exports = { ' + names.split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).join(', ') + ' }')
  return out
}
async function convert(code, dir, m) {
  if (!code) { await m.reply('Contoh: .zconvert <kode JS> (atau reply pesan kode)\nArah: ESM→CJS. Pakai .zesmcjs untuk CJS→ESM.'); return }
  const out = dir === 'toesm' ? toEsm(code) : toCjs(code)
  await m.reply(cut(out))
}
async function domain(arg, m) {
  const host = String(arg || '').trim().replace(/^https?:\/\//, '').split('/')[0]
  if (!host) { await m.reply('Contoh: .zdomain <domain>\nContoh: .zdomain google.com'); return }
  const lines = [`Domain: ${host}`]
  try {
    const addrs = await dns.lookup(host, { all: true })
    lines.push('IP: ' + addrs.map((a) => `${a.address} (IPv${a.family})`).join(', '))
    const ip = addrs.find((a) => a.family === 4)?.address || addrs[0]?.address
    if (ip) {
      const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,isp,org,as,query`, { signal: AbortSignal.timeout(TIMEOUT) })
      const j = await res.json()
      if (j?.status === 'success') lines.push(`Lokasi: ${j.city || '-'}, ${j.regionName || '-'}, ${j.country || '-'}`, `ISP: ${j.isp || '-'}`, `ASN: ${j.as || '-'}`)
    }
  } catch (e) { lines.push('DNS lookup gagal: ' + String(e?.message || e).slice(0, 100)) }
  await m.reply(lines.join('\n'))
}
async function source(arg, m) {
  if (!arg || !/^https?:\/\//i.test(arg)) { await m.reply('Contoh: .zsource <url lengkap>'); return }
  const res = await fetch(arg, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(TIMEOUT) })
  const body = await res.text()
  await m.reply(`Status: HTTP ${res.status}\nUkuran: ${(body.length / 1024).toFixed(1)} KB\n\n${cut(body, 3000)}`)
}
async function webtest(arg, m, quick) {
  if (!arg || !/^https?:\/\//i.test(arg)) { await m.reply('Contoh: .zwebtest <url lengkap>'); return }
  const t0 = Date.now()
  const res = await fetch(arg, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) })
  const ttfb = Date.now() - t0
  let bytes = 0
  if (!quick) {
    const buf = Buffer.from(await res.arrayBuffer())
    bytes = buf.length
  } else {
    bytes = parseInt(res.headers.get('content-length') || '0', 10) || 0
  }
  const total = Date.now() - t0
  const grade = total < 800 ? 'Cepat' : total < 2500 ? 'Sedang' : 'Lambat'
  await m.reply(`Speed test: ${arg}\nStatus: HTTP ${res.status}\nTTFB: ${ttfb} ms\nTotal: ${total} ms (${grade})\nUkuran: ${bytes ? (bytes / 1024).toFixed(1) + ' KB' : 'tidak diketahui'}\nServer: ${res.headers.get('server') || '-'}`)
}
async function obfuscate(code, m) {
  if (!code) { await m.reply('Contoh: .zobfuscate <kode JS> (atau reply pesan kode)'); return }
  try {
    const out = jsObf.obfuscate(code, { compact: true, stringArray: true, stringArrayThreshold: 0.75 }).getObfuscatedCode()
    await m.reply(cut(out))
  } catch (e) { await m.reply('Gagal obfuscate: ' + String(e.message).slice(0, 150)) }
}

const MENU = 'Z-TOOLS\n\n'
  + '.zconvert <kode> — ESM → CJS (reply kode juga bisa)\n'
  + '.zesmcjs <kode> — CJS → ESM\n'
  + '.zdomain <domain> — lookup IP + lokasi + ISP\n'
  + '.zsource <url> — tampilkan source HTML situs\n'
  + '.zwebtest <url> — speed test lengkap (unduh penuh)\n'
  + '.zspeedweb <url> — speed test cepat (TTFB + header)\n'
  + '.zobfuscate <kode> — obfuscator JavaScript lokal\n'
  + '\n.zcode tidak tersedia (menjalankan kode arbitrer tidak diizinkan).'

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'zcon': 'zconvert', 'zdo': 'zdomain', 'zes': 'zesmcjs', 'zob': 'zobfuscate', 'zso': 'zsource', 'zspe': 'zspeedweb', 'zwe': 'zwebtest' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const quotedCode = (m.quoted && (m.quoted.text || '')) || ''
  try {
    switch (command) {
      case 'ztools': await m.reply(MENU); return
      case 'zconvert': await convert(arg || quotedCode, 'tocjs', m); return
      case 'zesmcjs': await convert(arg || quotedCode, 'toesm', m); return
      case 'zdomain': await domain(arg, m); return
      case 'zsource': await source(arg, m); return
      case 'zwebtest': await webtest(arg, m, false); return
      case 'zspeedweb': await webtest(arg, m, true); return
      case 'zobfuscate': await obfuscate(arg || quotedCode, m); return
      default: await m.reply(MENU)
    }
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['ztools', 'zobfuscate <kode>', 'zdomain <domain>', 'zsource <url>', 'zwebtest <url>']
handler.tags = ['tools']

module.exports = handler