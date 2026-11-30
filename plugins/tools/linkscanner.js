// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-linkscanner.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-linkscanner.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-linkscanner.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/linkscanner.js): .linkscanner <url> —
// scan heuristik lokal: URL shortener, TLD mencurigakan, keyword phishing,
// IP langsung, subdomain berlebihan, karakter aneh, URL sangat panjang,
// hex encoding, typosquatting domain populer; skor risiko + vonis.
// Daftar ditulis ulang dari pengetahuan umum. Tanpa API/key.
const SHORTENERS = [
  'bit.ly', 'tinyurl.com', 'tiny.cc', 't.co', 'cutt.ly', 'is.gd', 'rb.gy', 'buff.ly',
  'ow.ly', 'short.io', 'lnkd.in', 'rebrand.ly', 'shorturl.at', 'adf.ly', 'bc.vc',
  'soo.gd', 'q.gs', 'shorte.st', 'sh.st', 'ity.im', 'viid.me', 'po.st'
]
const PHISHING_WORDS = [
  'login', 'verify', 'account', 'secure', 'update', 'confirm', 'bank', 'paypal',
  'free', 'gift', 'prize', 'winner', 'claim', 'otp', 'pin', 'password', 'reset',
  'unlock', 'suspended', 'diblokir', 'terkunci', 'hadiah', 'gratis', 'klaim',
  'blokir', 'verifikasi', 'akun', 'perbarui', 'konfirmasi'
]
const SUSPICIOUS_TLDS = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.click', '.country', '.stream', '.download', '.review', '.party', '.trade', '.win', '.loan', '.men', '.date', '.cricket', '.science', '.work', '.racing']
const LEGIT = ['google.com', 'facebook.com', 'instagram.com', 'whatsapp.com', 'youtube.com', 'twitter.com', 'tiktok.com', 'shopee.co.id', 'tokopedia.com', 'bca.co.id', 'bankmandiri.co.id', 'bni.co.id', 'bri.co.id', 'ovo.id', 'dana.id', 'gopay.co.id']

function extractDomain(url) {
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : 'https://' + url)
    return u.hostname.replace(/^www\./, '')
  } catch { return null }
}

function scan(url) {
  const domain = extractDomain(url)
  if (!domain) return { error: 'URL tidak valid' }
  const findings = []
  let risk = 0
  if (SHORTENERS.some((d) => domain === d || domain.endsWith('.' + d))) { findings.push('URL shortener terdeteksi — link asli tersembunyi'); risk += 20 }
  const tld = '.' + domain.split('.').pop()
  if (SUSPICIOUS_TLDS.includes(tld)) { findings.push(`TLD mencurigakan (${tld}) — sering dipakai scam`); risk += 25 }
  const lower = url.toLowerCase()
  const words = PHISHING_WORDS.filter((k) => lower.includes(k))
  if (words.length) { findings.push(`Keyword mencurigakan: ${words.join(', ')}`); risk += words.length * 10 }
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(domain)) { findings.push('Langsung ke IP address — sangat mencurigakan'); risk += 30 }
  const levels = domain.split('.').length - 1
  if (levels > 3) { findings.push(`Subdomain berlebihan (${levels} level) — mencurigakan`); risk += 15 }
  if (url.includes('@') || (url.indexOf('//') !== url.lastIndexOf('//') && !/^https?:\/\//.test(url))) { findings.push('Karakter aneh di URL (@ atau // ganda)'); risk += 15 }
  if (url.length > 150) { findings.push(`URL sangat panjang (${url.length} karakter) — mencurigakan`); risk += 10 }
  if (/%[0-9a-f]{2}/i.test(url)) { findings.push('Hex encoding terdeteksi — bisa menyembunyikan redirect'); risk += 10 }
  for (const legit of LEGIT) {
    const base = legit.replace(/\.(com|co\.id|id)$/, '')
    if (domain !== legit && domain.includes(base) && !domain.endsWith(legit)) {
      findings.push(`Kemiripan domain dengan ${legit} — kemungkinan typosquatting`)
      risk += 30
      break
    }
  }
  const verdict = risk >= 60 ? 'BERBAHAYA' : risk >= 35 ? 'MENCURIGAKAN' : risk >= 15 ? 'HATI-HATI' : 'AMAN'
  return { domain, risk, verdict, findings }
}

const config = {
  name: 'linkscanner',
  alias: ['lnk'],
  category: 'tools',
  description: 'Scan URL: cek phishing/malware/scam (heuristik)',
  usage: '.linkscanner <url>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const url = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)[0] || ''
  if (!url) {
    return m.reply(`🔍 *Link Scanner*\n\nScan URL untuk cek keamanan (phishing/malware/scam).\n\nContoh: ${p}linkscanner https://example.com\n\nDeteksi: URL shortener, TLD mencurigakan, keyword phishing, typosquatting, hex encoding, IP langsung.`)
  }
  const r = scan(url)
  if (r.error) return m.reply(`🔍 *Link Scanner*\n\nError: ${r.error}`)
  const emoji = r.verdict === 'AMAN' ? '✅' : r.verdict === 'HATI-HATI' ? '⚠️' : '🚫'
  const lines = [`🔍 *Link Scanner*`, '', `URL: ${url}`, `Domain: ${r.domain}`, '', `Hasil: ${emoji} *${r.verdict}*`, `Skor risiko: ${r.risk}/100`, '']
  if (r.findings.length) { lines.push('Detail temuan:'); r.findings.forEach((f, i) => lines.push(`${i + 1}. ${f}`)) }
  else lines.push('Tidak ada temuan mencurigakan.')
  lines.push('', r.verdict === 'AMAN' ? 'Link terlihat aman, tetap hati-hati sebelum login.' : 'Jangan login / memasukkan data di link ini sebelum yakin.')
  await m.reply(lines.join('\n'))
}

handler.command = ['linkscanner', 'lnk']
handler.help = ['linkscanner <url>']
handler.tags = ['tools']

module.exports = handler