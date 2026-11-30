// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-doh.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-doh.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-doh.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/doh.js): .doh <domain> [tipe] —
// DNS-over-HTTPS: tanya Cloudflare (1.1.1.1), Google (8.8.8.8), dan
// Quad9 lewat endpoint JSON publik mereka, tampilkan jawaban A/AAAA/MX/
// TXT/NS/CNAME + waktu respons. Tanpa key.
const axios = require('axios')

const PROVIDERS = [
  { name: 'Cloudflare', url: 'https://cloudflare-dns.com/dns-query', params: (n, t) => ({ name: n, type: t }), headers: { Accept: 'application/dns-json' } },
  { name: 'Google', url: 'https://dns.google/resolve', params: (n, t) => ({ name: n, type: t }), headers: {} },
  { name: 'Quad9', url: 'https://dns.quad9.net:5053/dns-query', params: (n, t) => ({ name: n, type: t }), headers: { Accept: 'application/dns-json' } }
]

const TYPE_NAMES = { 1: 'A', 2: 'NS', 5: 'CNAME', 15: 'MX', 16: 'TXT', 28: 'AAAA', 257: 'CAA' }
const VALID_TYPES = ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME', 'CAA']

const config = {
  name: 'doh',
  alias: [],
  category: 'tools',
  description: 'DNS-over-HTTPS: cek record domain via Cloudflare/Google/Quad9',
  usage: '.doh <domain> [tipe]'
}

async function queryOne(provider, name, type) {
  const t0 = Date.now()
  const res = await axios.get(provider.url, {
    params: provider.params(name, type), headers: provider.headers, timeout: 12000, validateStatus: () => true
  })
  const ms = Date.now() - t0
  if (res.status !== 200 || !res.data) throw new Error(`HTTP ${res.status}`)
  const answers = Array.isArray(res.data.Answer) ? res.data.Answer : []
  return { provider: provider.name, ms, status: res.data.Status, answers }
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const parts = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)
  const domain = (parts[0] || '').replace(/^https?:\/\//, '').split('/')[0]
  let type = (parts[1] || 'A').toUpperCase()
  if (!domain) return m.reply(`🌐 *DNS-over-HTTPS*\n\nCek record DNS domain.\n\nContoh: ${p}doh example.com\nContoh: ${p}doh example.com MX\nTipe: ${VALID_TYPES.join(', ')}`)
  if (!VALID_TYPES.includes(type)) type = 'A'
  if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain)) return m.reply('❌ Domain tidak valid.')
  const lines = [`🌐 *DoH: ${domain} (${type})*`, '']
  let anyOk = false
  for (const provider of PROVIDERS) {
    try {
      const r = await queryOne(provider, domain, type)
      anyOk = true
      if (r.status !== 0) { lines.push(`${r.provider} (${r.ms}ms): ❌ Status ${r.status} (tidak ada jawaban)`); continue }
      if (!r.answers.length) { lines.push(`${r.provider} (${r.ms}ms): (kosong)`); continue }
      lines.push(`${r.provider} (${r.ms}ms):`)
      for (const a of r.answers.slice(0, 8)) {
        const tname = TYPE_NAMES[a.type] || a.type
        lines.push(`  ${tname} ${a.data}`)
      }
    } catch (e) {
      lines.push(`${provider.name}: ❌ ${String(e?.message || e).slice(0, 80)}`)
    }
  }
  if (!anyOk) lines.push('', 'Semua provider DoH gagal — coba lagi nanti.')
  await m.reply(lines.join('\n'))
}

handler.command = ['doh']
handler.help = ['doh <domain> [tipe]']
handler.tags = ['tools']

module.exports = handler