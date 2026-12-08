// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-news.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-news.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-news.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: 17 klaster berita Rara-AI (plugins/berita/*.js + newsnotify +
// fullnews + tribunnewsxemoz): berita per media (CNN, Detik, Kompas, Tempo, ...),
// berita bola, berita viral, berita lengkap (isi penuh artikel), notifikasi berita.
// Implementasi ditulis dari nol memakai RSS publik tanpa key:
//  - RSS langsung: rss.kompas.com, rss.tempo.co (keduanya hidup dari VPS)
//  - Google News RSS (news.google.com/rss) untuk media lain — RSS langsung
//    detik/cnnindonesia/okezone/sindonews TIDAK bisa dijangkau dari VPS
//    (gagal DNS, dites 2026-11-29), jadi dilewatkan Google News.
//  - Isi penuh artikel: fetch + cheerio (terpasang di /root/wabot/node_modules).
//  - api-xemoz-official.my.id (tribunnewsxemoz) mati (404) -> diganti Google News.
// Langganan berita mengikuti pola rara-toolsA-cryptoalert.js (in-memory + polling
// 30 menit, hilang saat bot restart).
const axios = require('axios')
const cheerio = require('cheerio')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const GN = 'https://news.google.com/rss?hl=id&gl=ID&ceid=ID:id'
const GN_SEARCH = 'https://news.google.com/rss/search?q='

const config = {
  name: 'dailynews',
  alias: ['beritabola', 'beritav2', 'cnnnews', 'detiknews', 'indozone', 'inews', 'infobola', 'kompasnews', 'kontan', 'okezone', 'sindo', 'tempo', 'viral', 'autonews', 'beritabarak', 'beritanotify', 'newsnotify', 'beritalengkap', 'tribunnewsxemoz', 'dlyn', 'beri', 'brtv', 'cnnn', 'deti', 'ndz', 'nfbl', 'komp', 'ok', 'tnw', 'bek', 'bey', 'nw', 'brtl', 'trib'],
  category: 'search',
  description: 'Berita Indonesia per media (RSS + Google News), berita lengkap & notifikasi',
  usage: '.dailynews | .cnnnews | .detiknews | .beritabola | .viral | .beritalengkap <url/keyword> | .newsnotify [on|off]'
}

// media -> sumber (rss langsung bila hidup dari VPS, kalau tidak Google News)
const OUTLETS = {
  cnnnews: { label: 'CNN Indonesia', gq: 'site:cnnindonesia.com', fb: 'CNN Indonesia' },
  detiknews: { label: 'Detik', gq: 'site:detik.com', fb: 'detik' },
  kompasnews: { label: 'Kompas', rss: 'https://rss.kompas.com/', gq: 'site:kompas.com', fb: 'kompas' },
  tempo: { label: 'Tempo', rss: 'https://rss.tempo.co/', gq: 'site:tempo.co', fb: 'tempo' },
  okezone: { label: 'Okezone', gq: 'site:okezone.com', fb: 'okezone' },
  sindo: { label: 'SindoNews', gq: 'site:sindonews.com', fb: 'sindonews' },
  indozone: { label: 'Indozone', gq: 'site:indozone.id', fb: 'indozone' },
  inews: { label: 'iNews', gq: 'site:inews.id', fb: 'inews' },
  kontan: { label: 'Kontan', gq: 'site:kontan.co.id', fb: 'kontan' },
  tribunnewsxemoz: { label: 'Tribunnews', gq: 'site:tribunnews.com', fb: 'tribunnews' }
}

const subs = [] // { chat, lastKey }
let timer = null
let lastSock = null

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getText(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200) return String(r.data || '')
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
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
    if (title && link) items.push({ title, link, date: tag('pubDate'), desc: tag('description') })
  }
  return items
}
async function googleNews(q, n = 7) {
  const xml = await getText(GN_SEARCH + encodeURIComponent(q) + '&hl=id&gl=ID&ceid=ID:id')
  return parseRss(xml).slice(0, n)
}
async function topHeadlines(n = 7) {
  const xml = await getText(GN)
  return parseRss(xml).slice(0, n)
}
function renderList(title, items) {
  if (!items.length) return `${title}\n\nTidak ada berita ditemukan saat ini.`
  const lines = items.map((it, i) => `${i + 1}. ${it.title}\n   ${it.link}${it.date ? `\n   (${it.date})` : ''}`)
  return `${title}\n\n${lines.join('\n\n')}`
}
async function outletNews(cmd) {
  const o = OUTLETS[cmd]
  if (!o) return null
  if (o.rss) {
    try {
      const xml = await getText(o.rss)
      const items = parseRss(xml).slice(0, 7)
      if (items.length) return renderList(`📰 *Berita ${o.label}*`, items)
    } catch {}
  }
  let items = []
  try { items = await googleNews(o.gq, 7) } catch {}
  if (!items.length && o.fb) { try { items = await googleNews(o.fb, 7) } catch {} }
  return renderList(`📰 *Berita ${o.label}*`, items)
}

function startTimer() {
  if (timer) return
  timer = setInterval(async () => {
    if (!subs.length || !lastSock) return
    try {
      const items = await topHeadlines(3)
      const top = items[0]
      if (!top) return
      for (const s of subs) {
        if (s.lastKey && s.lastKey !== top.link) {
          try { await lastSock.sendMessage(s.chat, { text: `📰 *Berita Terbaru*\n\n${top.title}\n${top.link}` }) } catch {}
        }
        s.lastKey = top.link
      }
    } catch {}
  }, 30 * 60 * 1000)
  timer.unref?.()
}

async function fullArticle(arg) {
  let url = ''
  const m = String(arg || '').match(/https?:\/\/\S+/)
  if (m) url = m[0]
  else {
    if (!arg) throw new Error('contoh: .beritalengkap <url artikel> atau <kata kunci>')
    const items = await googleNews(arg, 3)
    if (!items.length) return `Artikel tentang "${arg}" tidak ditemukan.`
    url = items[0].link
  }
  // Google News sering membungkus link asli di news.google.com/rss/articles/...
  const html = await getText(url)
  const $ = cheerio.load(html)
  $('script, style, nav, header, footer, aside, noscript, iframe').remove()
  const title = $('h1').first().text().trim() || $('title').text().trim()
  const paras = []
  $('article p, .detail p, .content p, p').each((_, el) => {
    const t = $(el).text().trim()
    if (t.length > 60) paras.push(t)
  })
  const body = paras.slice(0, 12).join('\n\n')
  if (!body) return `Gagal membaca isi artikel:\n${url}\n\n(Kemungkinan situs memblokir pembaca otomatis — buka tautannya langsung.)`
  return `📰 *${title}*\n\n${body.slice(0, 3000)}${body.length > 3000 ? '\n\n...(dipotong)' : ''}\n\nSumber: ${url}`
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'bek': 'beritabarak', 'beri': 'beritabola', 'bey': 'beritanotify', 'brtl': 'beritalengkap', 'brtv': 'beritav2', 'cnnn': 'cnnnews', 'deti': 'detiknews', 'dlyn': 'dailynews', 'komp': 'kompasnews', 'ndz': 'indozone', 'nfbl': 'infobola', 'nw': 'newsnotify', 'ok': 'okezone', 'tnw': 'autonews', 'trib': 'tribunnewsxemoz' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (sock) lastSock = sock
  try {
    if (['autonews', 'beritanotify', 'newsnotify'].includes(command)) {
      const arg = text.toLowerCase()
      if (arg === 'on') {
        if (!subs.find((s) => s.chat === m.chat)) {
          const items = await topHeadlines(1)
          subs.push({ chat: m.chat, lastKey: items[0]?.link || '' })
        }
        startTimer()
        return m.reply('📰 Notifikasi berita aktif: bot mengirim headline terbaru tiap 30 menit (hilang bila bot restart).\nMatikan: .newsnotify off')
      }
      if (arg === 'off' || arg === 'stop') {
        for (let i = subs.length - 1; i >= 0; i--) if (subs[i].chat === m.chat) subs.splice(i, 1)
        return m.reply('Notifikasi berita dimatikan untuk chat ini.')
      }
      if (arg === 'list') return m.reply(subs.some((s) => s.chat === m.chat) ? 'Notifikasi berita AKTIF di chat ini.' : 'Notifikasi berita tidak aktif di chat ini.')
      const items = await topHeadlines(7)
      return m.reply(renderList('📰 *Berita Terbaru*', items))
    }
    if (command === 'beritalengkap') return m.reply(await fullArticle(text))
    if (OUTLETS[command]) return m.reply(await outletNews(command))
    if (['beritabola', 'infobola'].includes(command)) {
      const items = await googleNews('sepak bola', 7)
      return m.reply(renderList('⚽ *Berita Bola*', items))
    }
    if (command === 'viral') {
      const items = await googleNews('viral', 7)
      return m.reply(renderList('🔥 *Berita Viral*', items))
    }
    if (command === 'beritabarak') {
      const items = await topHeadlines(7)
      return m.reply(renderList('📰 *Berita Terbaru*', items))
    }
    if (command === 'beritav2') {
      const items = await topHeadlines(7)
      const lines = items.map((it, i) => `${i + 1}. ${it.title}\n   ${it.desc ? stripTags(it.desc).slice(0, 200) + '\n   ' : ''}${it.link}`)
      return m.reply(`📰 *Berita Terkini*\n\n${lines.join('\n\n') || 'Tidak ada berita ditemukan.'}`)
    }
    // dailynews (default)
    const items = await topHeadlines(7)
    return m.reply(renderList('📰 *Berita Hari Ini*', items))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['dailynews', 'cnnnews', 'detiknews', 'kompasnews', 'tempo', 'beritabola', 'viral', 'beritalengkap <url/keyword>', 'newsnotify [on|off]']
handler.tags = ['search']

module.exports = handler