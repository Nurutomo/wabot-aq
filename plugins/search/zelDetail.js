// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-zelDetail.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-zelDetail.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-zelDetail.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/stalker/zeldetail.js): detail App Store, Play Store,
// GMaps, IDN Live, SpeedTest, Channel WA, produk Xiaomi.
// zelapi.eu.cc BUTUH API KEY -> TIDAK dipakai. Implementasi ditulis dari nol:
//  - App Store: iTunes Search API (tanpa key)
//  - Play Store: Kyio free tier (fallback: pencarian web)
//  - GMaps: Nominatim OpenStreetMap (tanpa key)
//  - Xiaomi: Kyio GSMArena search (fallback: pencarian web)
//  - SpeedTest: ukur unduh dari speed.cloudflare.com (publik)
// zchannel (info channel WhatsApp) & zidnlive (IDN Live) TIDAK ditulis ulang:
// keduanya hanya tersedia lewat zelapi ber-key; tidak ada sumber publik
// terverifikasi -> dropped.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const NOM_UA = 'wabot-search/1.0 (research bot; contact: owner)'
const KYIO = 'https://api.kyio.web.id'

const config = {
  name: 'zeldetail',
  alias: ['zappstore', 'zdetail', 'zgmaps', 'zplaystore', 'zspeedtest', 'zxiaomi', 'zeld', 'zap', 'zdet', 'zpl', 'zsp', 'zx'],
  category: 'search',
  description: 'Detail App Store / Play Store / GMaps / Xiaomi / SpeedTest',
  usage: '.zeldetail <kind> <query> | .zappstore <nama> | .zplaystore <nama> | .zgmaps <tempat> | .zxiaomi <tipe> | .zspeedtest'
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, tries = 3, headers = {}) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA, ...headers }, validateStatus: () => true })
      if (r.status === 200) return r.data
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
async function getText(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200 || r.status === 202) return String(r.data || '')
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()
const short = (s, n = 160) => { const t = stripTags(s); return t.length > n ? t.slice(0, n) + '…' : t }
function renderKyio(title, d, n = 5) {
  const res = d?.result ?? d?.data ?? d
  const arr = Array.isArray(res) ? res : (res?.results || res?.data || [])
  if (!Array.isArray(arr) || !arr.length) {
    if (typeof res === 'string' && res.trim()) return `${title}\n\n${res.trim().slice(0, 1500)}`
    if (res && typeof res === 'object') {
      const lines = Object.entries(res).slice(0, 10).map(([k, v]) => `• ${k}: ${short(typeof v === 'string' ? v : JSON.stringify(v), 120)}`)
      if (lines.length) return `${title}\n\n${lines.join('\n')}`
    }
    return `${title}\n\nTidak ada hasil ditemukan.`
  }
  const lines = arr.slice(0, n).map((it, i) => {
    if (typeof it === 'string') return `${i + 1}. ${short(it, 200)}`
    const t = it.title || it.name || it.app || '?'
    const extra = it.url || it.link || it.version || it.developer || it.rating || ''
    return `${i + 1}. ${short(t, 120)}${extra ? `\n   ${short(String(extra), 150)}` : ''}`
  })
  return `${title}\n\n${lines.join('\n\n')}`
}
async function webResults(q, n = 5) {
  // Pencarian web: Bing dulu (DDG lite/html diblokir challenge dari VPS, dites 2026-11-29).
  try {
    const html = await getText('https://www.bing.com/search?q=' + encodeURIComponent(q), 2)
    const results = []
    const blocks = String(html).split('b_algo')
    for (const b of blocks.slice(1)) {
      const titleM = b.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)
      if (!titleM) continue
      const hrefM = titleM[1].match(/href="([^"]+)"/) || b.match(/<a[^>]*href="([^"]+)"/)
      if (!hrefM) continue
      let href = stripTags(hrefM[1])
      if (/bing\.com\/ck\/a/i.test(href)) {
        try {
          const u = new URL(href).searchParams.get('u')
          if (u) {
            const dec = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4), 'base64').toString('utf8')
            for (const cand of [u.slice(2), u]) {
              const d = dec(cand)
              if (/^https?:\/\//i.test(d)) { href = d; break }
            }
          }
        } catch {}
      }
      if (!/^https?:\/\//i.test(href) || /bing\.com/i.test(href)) continue
      const snipM = b.match(/<p[^>]*>([\s\S]*?)<\/p>/)
      results.push({ title: stripTags(titleM[1]), href, snip: snipM ? stripTags(snipM[1]) : '' })
      if (results.length >= n) break
    }
    if (results.length) return results
  } catch {}
  // Fallback: DuckDuckGo Lite (sering challenge, tapi kadang lolos)
  try {
    const html = await getText('https://lite.duckduckgo.com/lite/?q=' + encodeURIComponent(q), 2)
    const results = []
    const linkRe = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
    const snipRe = /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi
    const links = [...html.matchAll(linkRe)]
    const snips = [...html.matchAll(snipRe)]
    links.slice(0, n).forEach((m2, i) => {
      let href = stripTags(m2[1])
      try { const u = new URL(href, 'https://lite.duckduckgo.com'); const ud = u.searchParams.get('uddg'); if (ud) href = ud } catch {}
      results.push({ title: stripTags(m2[2]), href, snip: snips[i] ? stripTags(snips[i][1]) : '' })
    })
    return results
  } catch { return [] }
}

async function appstoreText(q) {
  const d = await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=software&limit=5&country=ID`, 2)
  const items = d?.results || []
  if (!items.length) return `Aplikasi "${q}" tidak ditemukan di App Store.`
  const lines = items.map((a, i) => `${i + 1}. *${a.trackName}* — ${a.artistName || ''}\n   ${a.primaryGenreName || ''} • ⭐ ${a.averageUserRating ? Number(a.averageUserRating).toFixed(1) : '-'} (${(a.userRatingCount || 0).toLocaleString('id-ID')} ulasan) • ${a.formattedPrice || 'Gratis'}\n   ${short(a.description || '', 120)}\n   ${a.trackViewUrl || ''}`)
  return `🍎 *App Store: ${q}*\n\n${lines.join('\n\n')}`
}
async function playstoreText(q) {
  try {
    const d = await getJson(`${KYIO}/api/v2/search/playstore?q=${encodeURIComponent(q)}`, 2)
    const txt = renderKyio(`▶️ *Play Store: ${q}*`, d)
    if (!/Tidak ada hasil/.test(txt)) return txt
  } catch {}
  const results = await webResults(`site:play.google.com ${q}`, 5)
  if (!results.length) return `Aplikasi "${q}" tidak ditemukan di Play Store.`
  return `▶️ *Play Store: ${q}*\n\n${results.map((r, i) => `${i + 1}. ${r.title}\n   ${r.href}`).join('\n\n')}`
}
async function gmapsText(q) {
  const d = await getJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&extratags=1&limit=3`, 2, { 'User-Agent': NOM_UA })
  if (!Array.isArray(d) || !d.length) return `Tempat "${q}" tidak ditemukan di OpenStreetMap.`
  const lines = d.map((r, i) => {
    const tags = r.extratags || {}
    const bits = [`${i + 1}. *${r.display_name}*`]
    if (r.lat) bits.push(`Koordinat: ${r.lat}, ${r.lon}`)
    if (tags.opening_hours) bits.push(`Jam buka: ${tags.opening_hours}`)
    if (tags.phone || tags['contact:phone']) bits.push(`Telp: ${tags.phone || tags['contact:phone']}`)
    bits.push(`Peta: https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lon}#map=17/${r.lat}/${r.lon}`)
    return bits.join('\n   ')
  })
  return `🗺️ *Lokasi: ${q}*\n\n${lines.join('\n\n')}`
}
async function xiaomiText(q) {
  try {
    const d = await getJson(`${KYIO}/api/v2/search/gsmarena?q=${encodeURIComponent(q)}`, 2)
    const txt = renderKyio(`📱 *Xiaomi / HP: ${q}*`, d)
    if (!/Tidak ada hasil/.test(txt)) return txt
  } catch {}
  const results = await webResults(`xiaomi ${q} spesifikasi`, 5)
  if (!results.length) return `Produk "${q}" tidak ditemukan.`
  return `📱 *Xiaomi: ${q}*\n\n${results.map((r, i) => `${i + 1}. ${r.title}\n   ${short(r.snip, 140)}\n   ${r.href}`).join('\n\n')}`
}
async function speedtestText() {
  const sizes = [1000000, 5000000]
  let best = null
  for (const bytes of sizes) {
    try {
      const t0 = Date.now()
      const r = await axios.get(`https://speed.cloudflare.com/__down?bytes=${bytes}`, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      const ms = Date.now() - t0
      if (r.status === 200 && r.data?.byteLength > 1000 && ms > 50) {
        const mbps = (r.data.byteLength * 8) / (ms / 1000) / 1e6
        best = { mbps, ms, bytes: r.data.byteLength }
        if (bytes === 5000000) break
      }
    } catch {}
  }
  // latensi
  let latency = '-'
  try {
    const t0 = Date.now()
    await axios.get('https://speed.cloudflare.com/__down?bytes=0', { timeout: 10000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    latency = `${Date.now() - t0} ms`
  } catch {}
  if (!best) return 'SpeedTest gagal: tidak bisa mengunduh data uji dari Cloudflare.'
  return `🚀 *SpeedTest (VPS → Cloudflare)*\n\nUnduh: ${best.mbps.toFixed(1)} Mbps (${(best.bytes / 1e6).toFixed(1)} MB dalam ${(best.ms / 1000).toFixed(2)} dtk)\nLatensi: ${latency}\n\nCatatan: ini kecepatan server bot (VPS), bukan kecepatan HP kamu.`
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'zap': 'zappstore', 'zdet': 'zdetail', 'zeld': 'zeldetail', 'zpl': 'zplaystore', 'zsp': 'zspeedtest', 'zx': 'zxiaomi' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  try {
    if (['zeldetail', 'zdetail'].includes(command)) {
      const [kind, ...rest] = text.split(/\s+/)
      const q = rest.join(' ')
      if (!kind) {
        return m.reply(`🔎 *ZelDetail*\n\n▸ ${p}zappstore <nama> — detail App Store\n▸ ${p}zplaystore <nama> — detail Play Store\n▸ ${p}zgmaps <tempat> — lokasi di peta\n▸ ${p}zxiaomi <tipe> — spesifikasi HP\n▸ ${p}zspeedtest — tes kecepatan server\n\nAtau: ${p}zeldetail <kind> <query> — kind: appstore, googleplay, gmaps, xiaomi, speedtest`)
      }
      const k = kind.toLowerCase()
      if (k === 'appstore') return m.reply(await appstoreText(q))
      if (k === 'googleplay' || k === 'playstore') return m.reply(await playstoreText(q))
      if (k === 'gmaps') return m.reply(await gmapsText(q))
      if (k === 'xiaomi') return m.reply(await xiaomiText(q))
      if (k === 'speedtest') return m.reply(await speedtestText())
      return m.reply(`Kind "${kind}" tidak dikenal. Kind: appstore, googleplay, gmaps, xiaomi, speedtest.`)
    }
    if (command === 'zappstore') {
      if (!text) return m.reply(`Contoh: ${p}zappstore whatsapp`)
      return m.reply(await appstoreText(text))
    }
    if (command === 'zplaystore') {
      if (!text) return m.reply(`Contoh: ${p}zplaystore whatsapp`)
      return m.reply(await playstoreText(text))
    }
    if (command === 'zgmaps') {
      if (!text) return m.reply(`Contoh: ${p}zgmaps monas`)
      return m.reply(await gmapsText(text))
    }
    if (command === 'zxiaomi') {
      if (!text) return m.reply(`Contoh: ${p}zxiaomi redmi note 13`)
      return m.reply(await xiaomiText(text))
    }
    if (command === 'zspeedtest') return m.reply(await speedtestText())
    return m.reply(`Contoh: ${p}zappstore whatsapp | ${p}zgmaps monas | ${p}zspeedtest`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['zeldetail <kind> <query>', 'zappstore <nama>', 'zplaystore <nama>', 'zgmaps <tempat>', 'zxiaomi <tipe>', 'zspeedtest']
handler.tags = ['search']

module.exports = handler