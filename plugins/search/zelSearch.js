// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-zelSearch.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-zelSearch.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-zelSearch.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/search/zsearch.js): suite pencarian zelapi —
// apk mod, resep, berita, deviantart, DNS, grup WA, twixtor, jadwal TV, acode.
// zelapi.eu.cc BUTUH API KEY -> TIDAK dipakai. Implementasi ditulis dari nol:
//  - acode/apkmody: Kyio free tier (api.kyio.web.id)
//  - berita/detik: Google News RSS (site:detik.com)
//  - resep: TheMealDB (tanpa key) + fallback DuckDuckGo
//  - deviantart: backend.deviantart.com/rss.xml (publik)
//  - dns: Google DNS-over-HTTPS (dns.google, tanpa key)
//  - twixtor: pencarian YouTube; jadwal TV: DuckDuckGo
// zcariwa & zgroupwa TIDAK ditulis ulang: pencarian grup WhatsApp tidak punya
// sumber publik terverifikasi (indeks tautan undangan, rawan spam) -> dropped.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const KYIO = 'https://api.kyio.web.id'

const config = {
  name: 'zsearch',
  alias: ['zacode', 'zapkmod', 'zapkmody', 'zberita', 'zcookpad', 'zdetik', 'zdeviant', 'zdeviantart', 'zdns', 'zjadwaltv', 'zjadwaltv2', 'zresep', 'ztwixtor', 'zse', 'zapk', 'zpk', 'zb', 'zcoo', 'zdev', 'zdv', 'zja', 'zjad', 'ztw'],
  category: 'search',
  description: 'Pencarian: apk, resep, berita, deviantart, DNS, twixtor, jadwal TV',
  usage: '.zsearch | .zapkmody <apk> | .zcookpad <masakan> | .zdetik <topik> | .zdns <domain> | .zjadwaltv <channel>'
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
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
function renderKyio(title, d, n = 6) {
  const res = d?.result ?? d?.data ?? d
  const arr = Array.isArray(res) ? res : (res?.results || res?.data || [])
  if (!Array.isArray(arr) || !arr.length) {
    if (typeof res === 'string' && res.trim()) return `${title}\n\n${res.trim().slice(0, 1500)}`
    if (res && typeof res === 'object') {
      const lines = Object.entries(res).slice(0, 12).map(([k, v]) => `• ${k}: ${short(typeof v === 'string' ? v : JSON.stringify(v), 120)}`)
      if (lines.length) return `${title}\n\n${lines.join('\n')}`
    }
    return `${title}\n\nTidak ada hasil ditemukan.`
  }
  const lines = arr.slice(0, n).map((it, i) => {
    if (typeof it === 'string') return `${i + 1}. ${short(it, 200)}`
    const title2 = it.title || it.name || it.judul || it.app || '?'
    const extra = it.url || it.link || it.download || it.version || it.developer || ''
    return `${i + 1}. ${short(title2, 120)}${extra ? `\n   ${short(String(extra), 150)}` : ''}`
  })
  return `${title}\n\n${lines.join('\n\n')}`
}
function parseRss(xml) {
  const items = []
  const blocks = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || []
  for (const b of blocks) {
    const tag = (name) => {
      const m = b.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'))
      if (!m) return ''
      let v = m[1].trim()
      const c = v.match(/<!\[CDATA\[([\s\S]*?)\]\]>/)
      if (c) v = c[1]
      return stripTags(v)
    }
    const title = tag('title')
    const link = tag('link')
    if (title && link) items.push({ title, link, date: tag('pubDate') })
  }
  return items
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
async function recipeText(q) {
  try {
    const d = await getJson(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(q)}`, 2)
    const meals = d?.meals || []
    if (meals.length) {
      const lines = meals.slice(0, 3).map((m2, i) => {
        const ings = []
        for (let k = 1; k <= 8; k++) { const ing = m2[`strIngredient${k}`]; if (ing) ings.push(`${ing} (${m2[`strMeasure${k}`] || ''})`.trim()) }
        return `${i + 1}. *${m2.strMeal}* (${m2.strArea || ''} • ${m2.strCategory || ''})\n   Bahan: ${ings.join(', ') || '-'}\n   Resep: ${m2.strSource || m2.strYoutube || ''}`
      })
      return `🍳 *Resep: ${q} (TheMealDB)*\n\n${lines.join('\n\n')}`
    }
  } catch {}
  const results = await webResults('resep ' + q, 5)
  if (!results.length) return `Resep "${q}" tidak ditemukan.`
  return `🍳 *Resep: ${q}*\n\n${results.map((r, i) => `${i + 1}. ${r.title}\n   ${short(r.snip, 140)}\n   ${r.href}`).join('\n\n')}`
}
async function dnsText(domain) {
  const d = String(domain || '').trim().replace(/^https?:\/\//, '').split('/')[0]
  if (!d) throw new Error('contoh: .zdns google.com')
  const out = []
  for (const type of ['A', 'AAAA', 'MX', 'TXT']) {
    try {
      const r = await getJson(`https://dns.google/resolve?name=${encodeURIComponent(d)}&type=${type}`, 2)
      const ans = r?.Answer || []
      if (ans.length) out.push(`*${type}:*\n${ans.slice(0, 5).map((a) => `• ${a.data} (TTL ${a.TTL}s)`).join('\n')}`)
    } catch {}
  }
  if (!out.length) return `Domain "${d}" tidak ditemukan / tidak punya record DNS publik.`
  return `🌐 *DNS: ${d}*\n\n${out.join('\n\n')}\n\nSumber: Google DNS-over-HTTPS`
}
function parseYtSearch(html) {
  const videos = []
  const chunks = String(html || '').split('"videoRenderer":')
  for (const c of chunks.slice(1)) {
    const vid = c.match(/"videoId":"([\w-]{11})"/)
    if (!vid) continue
    const title = c.match(/"title":\s*\{\s*"runs":\s*\[\s*\{\s*"text":"((?:[^"\\]|\\.)*)"/)
    videos.push({ id: vid[1], title: title ? title[1].replace(/\\"/g, '"') : '(tanpa judul)' })
    if (videos.length >= 5) break
  }
  return videos
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'zapk': 'zapkmod', 'zb': 'zberita', 'zcoo': 'zcookpad', 'zdev': 'zdeviant', 'zdv': 'zdeviantart', 'zja': 'zjadwaltv', 'zjad': 'zjadwaltv2', 'zpk': 'zapkmody', 'zse': 'zsearch', 'ztw': 'ztwixtor' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  try {
    if (command === 'zsearch') {
      return m.reply(`🔎 *ZSearch*\n\n▸ ${p}zacode <plugin> — cari plugin Acode\n▸ ${p}zapkmody <apk> — cari APK mod\n▸ ${p}zcookpad <masakan> — resep masakan\n▸ ${p}zdetik <topik> — berita Detik\n▸ ${p}zdeviant <kata> — karya DeviantArt\n▸ ${p}zdns <domain> — cek DNS\n▸ ${p}zjadwaltv <channel> — jadwal TV\n▸ ${p}ztwixtor <kata> — klip Twixtor (YouTube)`)
    }
    if (command === 'zacode') {
      if (!text) return m.reply(`Contoh: ${p}zacode <nama plugin>`)
      const d = await getJson(`${KYIO}/api/v2/search/acode?q=${encodeURIComponent(text)}`, 2)
      return m.reply(renderKyio(`🧩 *Acode: ${text}*`, d))
    }
    if (['zapkmod', 'zapkmody'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}zapkmody whatsapp`)
      const d = await getJson(`${KYIO}/api/v2/apkmody?q=${encodeURIComponent(text)}`, 2)
      return m.reply(renderKyio(`📦 *APK Mod: ${text}*`, d))
    }
    if (['zberita', 'zdetik'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}zdetik teknologi`)
      const xml = await getText('https://news.google.com/rss/search?q=' + encodeURIComponent('site:detik.com ' + text) + '&hl=id&gl=ID&ceid=ID:id')
      let items = parseRss(xml).slice(0, 6)
      if (!items.length) {
        const xml2 = await getText('https://news.google.com/rss/search?q=' + encodeURIComponent('detik ' + text) + '&hl=id&gl=ID&ceid=ID:id')
        items = parseRss(xml2).slice(0, 6)
      }
      if (!items.length) return `Berita "${text}" tidak ditemukan.`
      return m.reply(`📰 *Berita Detik: ${text}*\n\n${items.map((it, i) => `${i + 1}. ${it.title}\n   ${it.link}`).join('\n\n')}`)
    }
    if (['zcookpad', 'zresep'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}zcookpad rendang`)
      return m.reply(await recipeText(text))
    }
    if (['zdeviant', 'zdeviantart'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}zdeviant anime`)
      try {
        const xml = await getText(`https://backend.deviantart.com/rss.xml?q=${encodeURIComponent(text)}&type=deviation`, 2)
        const items = parseRss(xml).slice(0, 6)
        if (items.length) return m.reply(`🎨 *DeviantArt: ${text}*\n\n${items.map((it, i) => `${i + 1}. ${it.title}\n   ${it.link}`).join('\n\n')}`)
      } catch {}
      const results = await webResults(`site:deviantart.com ${text}`, 5)
      if (!results.length) return m.reply(`Karya DeviantArt "${text}" tidak ditemukan.`)
      return m.reply(`🎨 *DeviantArt: ${text}*\n\n${results.map((r, i) => `${i + 1}. ${r.title}\n   ${r.href}`).join('\n\n')}`)
    }
    if (command === 'zdns') return m.reply(await dnsText(text))
    if (['zjadwaltv', 'zjadwaltv2'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}zjadwaltv gtv`)
      const results = await webResults(`jadwal acara tv ${text} hari ini`, 5)
      if (!results.length) return m.reply(`Jadwal TV "${text}" tidak ditemukan.`)
      return m.reply(`📺 *Jadwal TV: ${text}*\n\n${results.map((r, i) => `${i + 1}. ${r.title}\n   ${short(r.snip, 140)}\n   ${r.href}`).join('\n\n')}`)
    }
    if (command === 'ztwixtor') {
      if (!text) return m.reply(`Contoh: ${p}ztwixtor naruto`)
      const html = await getText('https://www.youtube.com/results?search_query=' + encodeURIComponent('twixtor ' + text) + '&hl=en')
      const videos = parseYtSearch(html)
      if (!videos.length) return `Klip Twixtor "${text}" tidak ditemukan.`
      return m.reply(`🎬 *Twixtor: ${text}*\n\n${videos.map((v, i) => `${i + 1}. ${v.title}\n   https://youtu.be/${v.id}`).join('\n\n')}`)
    }
    return m.reply(`Contoh: ${p}zsearch`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['zsearch', 'zapkmody <apk>', 'zcookpad <masakan>', 'zdetik <topik>', 'zdns <domain>', 'zjadwaltv <channel>']
handler.tags = ['search']

module.exports = handler