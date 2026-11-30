// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-headerscan.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-headerscan.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-headerscan.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/headerscan.js): .headerscan <url> —
// ambil header respons HTTP lalu laporkan header keamanan (CSP, HSTS,
// X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-
// Policy), server, content-type, dan status akhir setelah redirect.
// Tanpa API, tanpa key.
const SECURITY_HEADERS = [
  ['strict-transport-security', 'HSTS — paksa HTTPS'],
  ['content-security-policy', 'CSP — batasi sumber konten'],
  ['x-frame-options', 'X-Frame-Options — cegah clickjacking'],
  ['x-content-type-options', 'X-Content-Type-Options — cegah MIME sniffing'],
  ['referrer-policy', 'Referrer-Policy — kontrol info referrer'],
  ['permissions-policy', 'Permissions-Policy — batasi fitur browser'],
  ['cross-origin-opener-policy', 'COOP — isolasi origin'],
  ['cross-origin-resource-policy', 'CORP — batasi resource lintas origin']
]

const config = {
  name: 'headerscan',
  alias: ['head'],
  category: 'tools',
  description: 'Scan header HTTP & keamanan website',
  usage: '.headerscan <url>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const input = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)[0] || ''
  if (!input) return m.reply(`🛡️ *Header Scan*\n\nCek header HTTP & keamanan website.\n\nContoh: ${p}headerscan https://example.com`)
  const url = /^https?:\/\//i.test(input) ? input : 'https://' + input
  try {
    const res = await fetch(url, {
      method: 'GET', redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (wabot-aq headerscan)' },
      signal: AbortSignal.timeout(20000)
    })
    const headers = {}
    res.headers.forEach((v, k) => { headers[k.toLowerCase()] = v })
    const present = []
    const missing = []
    for (const [name, desc] of SECURITY_HEADERS) {
      if (headers[name]) present.push(`✅ ${name}: ${String(headers[name]).slice(0, 90)}`)
      else missing.push(`❌ ${name} — ${desc}`)
    }
    const score = Math.round((present.length / SECURITY_HEADERS.length) * 100)
    const lines = [
      `🛡️ *Header Scan: ${url.replace(/^https?:\/\//, '')}*`, '',
      `Status: ${res.status} ${res.statusText || ''}`,
      `URL akhir: ${res.url}`,
      `Server: ${headers.server || 'N/A'}`,
      `Content-Type: ${(headers['content-type'] || 'N/A').split(';')[0]}`,
      `Skor header keamanan: ${score}/100 (${present.length}/${SECURITY_HEADERS.length})`, '',
      'Header keamanan:'
    ]
    lines.push(...present, ...missing)
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`🛡️ *Header Scan*\n\nError: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['headerscan', 'head']
handler.help = ['headerscan <url>']
handler.tags = ['tools']

module.exports = handler