// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-domaincheck.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-domaincheck.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-domaincheck.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/domaincheck.js): .domaincheck <domain> —
// cek status registrasi domain lewat RDAP publik (rdap.org, tanpa key):
// status, tanggal registrasi/expired, registrar, dan nameserver.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const config = {
  name: 'domaincheck',
  alias: ['doma'],
  category: 'tools',
  description: 'Cek status registrasi domain via RDAP',
  usage: '.domaincheck <domain>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const domain = String(ctx.text ?? m.text ?? '').trim().toLowerCase().split(/\s+/)[0].replace(/^https?:\/\//, '').split('/')[0] || ''
  if (!domain) return m.reply(`🌐 *Domain Check*\n\nCek status registrasi domain via RDAP.\n\nContoh: ${p}domaincheck example.com`)
  if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain)) return m.reply('❌ Domain tidak valid.')
  try {
    const res = await axios.get('https://rdap.org/domain/' + encodeURIComponent(domain), {
      timeout: 20000, maxRedirects: 5, headers: { 'User-Agent': UA, Accept: 'application/json' }, validateStatus: () => true
    })
    if (res.status === 404) return m.reply(`🌐 *Domain Check: ${domain}*\n\nStatus: ✅ Kemungkinan TERSEDIA (tidak terdaftar di RDAP)`)
    if (res.status !== 200) throw new Error(`RDAP HTTP ${res.status}`)
    const d = res.data || {}
    const events = {}
    for (const ev of Array.isArray(d.events) ? d.events : []) {
      if (ev.eventAction && ev.eventDate) events[ev.eventAction] = ev.eventDate.slice(0, 10)
    }
    let registrar = '-'
    for (const ent of Array.isArray(d.entities) ? d.entities : []) {
      if ((ent.roles || []).includes('registrar')) {
        registrar = ent.vcardArray?.[1]?.find((x) => x[0] === 'fn')?.[3] || ent.handle || '-'
        break
      }
    }
    const ns = Array.isArray(d.nameservers) ? d.nameservers.map((n) => n.ldhName).filter(Boolean) : []
    const lines = [
      `🌐 *Domain Check: ${domain}*`, '',
      `Status: 📌 Terdaftar`,
      `Status RDAP: ${(Array.isArray(d.status) ? d.status : []).join(', ') || '-'}`,
      `Terdaftar: ${events.registration || '-'}`,
      `Kadaluarsa: ${events.expiration || '-'}`,
      `Terakhir diubah: ${events['last changed'] || '-'}`,
      `Registrar: ${registrar}`,
      `Nameserver: ${ns.length ? ns.join(', ') : '-'}`
    ]
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`🌐 *Domain Check*\n\nError: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['domaincheck', 'doma']
handler.help = ['domaincheck <domain>']
handler.tags = ['tools']

module.exports = handler