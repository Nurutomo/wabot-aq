// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-emailguard.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-emailguard.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-emailguard.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/emailguard.js): .emailguard <email> —
// validasi format, deteksi domain disposable/temp-mail, reputasi provider
// umum, TLD mencurigakan, plus-addressing, lalu skor risiko 0-100 dengan
// vonis AMAN / HATI-HATI / MENCURIGAKAN / BERBAHAYA. Murni logika lokal
// (daftar domain ditulis ulang dari pengetahuan umum), tanpa API/key.
const DISPOSABLE = new Set([
  '10minutemail.com', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org',
  'mailinator.com', 'tempmail.net', 'tempmail.org', 'tempmail.io', 'temp-mail.org',
  'throwaway.email', 'fakeinbox.com', 'getnada.com', 'yopmail.com', 'sharklasers.com',
  'dispostable.com', 'maildrop.cc', 'mintemail.com', 'tempinbox.com', 'mohmal.com',
  'emailfake.com', 'tempr.email', 'burnermail.io', 'trashmail.com', 'mailnesia.com',
  'discard.email', 'mailtemp.net', 'tempmailo.com', 'emailondeck.com', 'spam4.me',
  'tmpmail.org', 'fakeemail.net', 'mailcatch.com', 'inboxbear.com', 'deadaddress.com',
  'jetable.net', 'mailnull.com', 'spamgourmet.com', 'grr.la', 'trbvm.com', 'trbvn.com'
])

const POPULAR = {
  'gmail.com': ['Google Gmail', 'trusted'], 'googlemail.com': ['Google Gmail', 'trusted'],
  'yahoo.com': ['Yahoo Mail', 'trusted'], 'yahoo.co.id': ['Yahoo Indonesia', 'trusted'],
  'hotmail.com': ['Microsoft Hotmail', 'trusted'], 'outlook.com': ['Microsoft Outlook', 'trusted'],
  'live.com': ['Microsoft Live', 'trusted'], 'icloud.com': ['Apple iCloud', 'trusted'],
  'protonmail.com': ['ProtonMail', 'trusted'], 'proton.me': ['Proton Mail', 'trusted'],
  'tutanota.com': ['Tutanota', 'trusted'], 'zoho.com': ['Zoho Mail', 'trusted'],
  'aol.com': ['AOL Mail', 'trusted'], 'mail.com': ['Mail.com', 'trusted'],
  'gmx.com': ['GMX Mail', 'trusted'], 'yandex.com': ['Yandex Mail', 'caution'],
  'yandex.ru': ['Yandex Russia', 'caution']
}

const SUSPICIOUS_TLDS = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.click', '.buzz', '.work', '.loan']

function analyze(email) {
  const info = []
  let risk = 0
  const match = email.toLowerCase().match(/^[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})$/)
  if (!match) return { valid: false, risk: 100, info, errors: ['Format email tidak valid'] }
  const local = email.split('@')[0]
  const domain = match[1]
  if (DISPOSABLE.has(domain)) { risk += 50; info.push(`Domain disposable terdeteksi: ${domain}`) }
  const popular = POPULAR[domain]
  if (popular) {
    info.push(`Provider: ${popular[0]} (${popular[1]})`)
    if (popular[1] === 'caution') { risk += 15; info.push('Catatan: provider perlu hati-hati') }
  } else if (!DISPOSABLE.has(domain)) { risk += 10; info.push('Domain tidak dikenal — perlu hati-hati') }
  const tld = '.' + domain.split('.').pop()
  if (SUSPICIOUS_TLDS.includes(tld)) { risk += 25; info.push(`TLD mencurigakan: ${tld} — sering dipakai scam`) }
  if (local.length < 3) { risk += 10; info.push(`Nama email terlalu pendek (${local.length} karakter)`) }
  if (local.length > 64) { risk += 10; info.push(`Nama email terlalu panjang (${local.length} karakter)`) }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(domain)) { risk += 30; info.push('Domain berupa IP address — sangat mencurigakan') }
  if (local.includes('+')) info.push('Plus addressing terdeteksi (alias Gmail) — bisa untuk filter spam')
  if ((local.match(/\./g) || []).length > 3) { risk += 5; info.push('Banyak titik di nama email — bisa mencurigakan') }
  const verdict = risk >= 60 ? 'BERBAHAYA' : risk >= 35 ? 'MENCURIGAKAN' : risk >= 15 ? 'HATI-HATI' : 'AMAN'
  return { valid: true, domain, local, risk, verdict, info, errors: [] }
}

const config = {
  name: 'emailguard',
  alias: ['ema'],
  category: 'tools',
  description: 'Validasi email + deteksi disposable & skor risiko',
  usage: '.emailguard <email>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const email = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)[0] || ''
  if (!email) return m.reply(`📧 *Email Guard*\n\nValidasi email + deteksi disposable/temp mail.\n\nContoh: ${p}emailguard test@gmail.com`)
  const r = analyze(email)
  if (!r.valid) return m.reply(`📧 *Email Guard*\n\nEmail: ${email}\nHasil: ❌ Format email tidak valid`)
  const emoji = r.verdict === 'AMAN' ? '✅' : r.verdict === 'HATI-HATI' ? '⚠️' : '🚫'
  const lines = [`📧 *Email Guard*`, '', `Email: ${email}`, `Domain: ${r.domain}`, '', `Hasil: ${emoji} *${r.verdict}*`, `Skor risiko: ${r.risk}/100`, '']
  if (r.info.length) { lines.push('Detail:'); r.info.forEach((x, i) => lines.push(`${i + 1}. ${x}`)) }
  else lines.push('Tidak ada temuan.')
  await m.reply(lines.join('\n'))
}

handler.command = ['emailguard', 'ema']
handler.help = ['emailguard <email>']
handler.tags = ['tools']

module.exports = handler