// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-certcompare.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-certcompare.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-certcompare.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/certcompare.js): .certcompare <domain1>
// <domain2> — ambil sertifikat TLS kedua domain (node:tls, tanpa key),
// bandingkan issuer, subject, masa berlaku, dan sisa hari. Tanpa API.
const tls = require('node:tls')

function getCert(host) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host, port: 443, servername: host, timeout: 12000 }, () => {
      try {
        const cert = socket.getPeerCertificate(true)
        socket.destroy()
        if (!cert || !cert.subject) return reject(new Error('tidak ada sertifikat'))
        resolve({ subject: cert.subject.CN || '', issuer: cert.issuer?.O || cert.issuer?.CN || '', validFrom: cert.valid_from, validTo: cert.valid_to, daysLeft: Math.floor((new Date(cert.valid_to) - Date.now()) / 86400000) })
      } catch (e) { socket.destroy(); reject(e) }
    })
    socket.on('error', reject)
    socket.on('timeout', () => { socket.destroy(); reject(new Error('timeout')) })
  })
}

function cleanDomain(s) {
  return String(s || '').toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0]
}

const config = {
  name: 'certcompare',
  alias: ['cert'],
  category: 'tools',
  description: 'Bandingkan sertifikat TLS dua domain',
  usage: '.certcompare <domain1> <domain2>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const parts = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)
  const d1 = cleanDomain(parts[0])
  const d2 = cleanDomain(parts[1])
  if (!d1 || !d2) return m.reply(`🔐 *CertCompare*\n\nBandingkan sertifikat TLS dua domain.\n\nContoh: ${p}certcompare google.com cloudflare.com`)
  const results = []
  for (const d of [d1, d2]) {
    try { results.push({ domain: d, ...(await getCert(d)) }) }
    catch (e) { results.push({ domain: d, error: String(e?.message || e).slice(0, 80) }) }
  }
  const fmt = (r) => r.error
    ? `❌ ${r.domain}: ${r.error}`
    : [
      `📌 ${r.domain}`,
      `  Subject: ${r.subject || '-'}`,
      `  Issuer: ${r.issuer || '-'}`,
      `  Berlaku: ${r.validFrom} s/d ${r.validTo}`,
      `  Sisa: ${r.daysLeft} hari ${r.daysLeft < 0 ? '(KADALUARSA!)' : r.daysLeft < 30 ? '(segera habis)' : ''}`
    ].join('\n')
  const lines = [`🔐 *CertCompare: ${d1} vs ${d2}*`, '', fmt(results[0]), '', fmt(results[1])]
  if (!results[0].error && !results[1].error) {
    lines.push('')
    lines.push(`Issuer sama: ${results[0].issuer === results[1].issuer ? 'Ya' : 'Tidak'}`)
    const sooner = results[0].daysLeft <= results[1].daysLeft ? results[0] : results[1]
    lines.push(`Paling cepat kadaluarsa: ${sooner.domain} (${sooner.daysLeft} hari)`)
  }
  await m.reply(lines.join('\n'))
}

handler.command = ['certcompare', 'cert']
handler.help = ['certcompare <domain1> <domain2>']
handler.tags = ['tools']

module.exports = handler