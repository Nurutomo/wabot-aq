// Migrated from plugins-foreign/rara-rewrite/rara-otherA-web.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-web.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-web.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/browser/web.js): .web <preset|url> membangun tautan
// ke mesin pencari / sosmed / situs / game web lalu mengirimkannya. Versi referensi
// memakai kartu interaktif (cta_url); versi ini mengirim teks biasa berisi tautan
// (WA menautkannya otomatis) — tabel preset ditulis ulang dari nol.
const COMMANDS = ['web', 'webview', 'livehtml']

const config = {
  name: 'web',
  alias: ['webview', 'livehtml', 'webv', 'lvh'],
  category: 'browser',
  description: 'Buka situs web — preset mesin pencari, sosmed, game, atau URL bebas',
  usage: 'web <preset|url> [kata kunci] | web list [filter]'
}

const q = (base, tpl) => (args) => {
  const s = args.join(' ').trim()
  return s ? tpl.replace('{q}', encodeURIComponent(s)) : base
}
const PRESETS = {
  google: { title: 'Google', desc: 'Mesin pencari Google', group: 'search', build: q('https://www.google.com', 'https://www.google.com/search?q={q}') },
  bing: { title: 'Bing', desc: 'Mesin pencari Bing', group: 'search', build: q('https://www.bing.com', 'https://www.bing.com/search?q={q}') },
  duckduckgo: { title: 'DuckDuckGo', desc: 'Mesin pencari privat', group: 'search', build: q('https://duckduckgo.com', 'https://duckduckgo.com/?q={q}') },
  yahoo: { title: 'Yahoo', desc: 'Mesin pencari Yahoo', group: 'search', build: q('https://search.yahoo.com', 'https://search.yahoo.com/search?p={q}') },
  yandex: { title: 'Yandex', desc: 'Mesin pencari Yandex', group: 'search', build: q('https://yandex.com', 'https://yandex.com/search/?text={q}') },
  brave: { title: 'Brave Search', desc: 'Mesin pencari Brave', group: 'search', build: q('https://search.brave.com', 'https://search.brave.com/search?q={q}') },
  yt: { title: 'YouTube', desc: 'Cari video YouTube', group: 'sosmed', build: q('https://m.youtube.com', 'https://m.youtube.com/results?search_query={q}') },
  twitter: { title: 'X (Twitter)', desc: 'Cari di X', group: 'sosmed', build: q('https://x.com', 'https://x.com/search?q={q}') },
  facebook: { title: 'Facebook', desc: 'Cari di Facebook', group: 'sosmed', build: q('https://www.facebook.com', 'https://www.facebook.com/search/top?q={q}') },
  instagram: { title: 'Instagram', desc: 'Jelajah tag Instagram', group: 'sosmed', build: (a) => a.length ? `https://www.instagram.com/explore/tags/${encodeURIComponent(a.join('').replace(/\s+/g, ''))}/` : 'https://www.instagram.com' },
  tiktok: { title: 'TikTok', desc: 'Cari di TikTok', group: 'sosmed', build: q('https://www.tiktok.com', 'https://www.tiktok.com/search?q={q}') },
  threads: { title: 'Threads', desc: 'Cari di Threads', group: 'sosmed', build: q('https://www.threads.net', 'https://www.threads.net/search?q={q}') },
  reddit: { title: 'Reddit', desc: 'Cari di Reddit', group: 'sosmed', build: q('https://www.reddit.com', 'https://www.reddit.com/search/?q={q}') },
  pinterest: { title: 'Pinterest', desc: 'Cari pin Pinterest', group: 'sosmed', build: q('https://id.pinterest.com', 'https://id.pinterest.com/search/pins/?q={q}') },
  linkedin: { title: 'LinkedIn', desc: 'Cari di LinkedIn', group: 'sosmed', build: q('https://www.linkedin.com', 'https://www.linkedin.com/search/results/all/?keywords={q}') },
  telegram: { title: 'Telegram', desc: 'Buka channel/grup Telegram', group: 'sosmed', build: (a) => a.length ? `https://t.me/s/${encodeURIComponent(a.join(' ').replace(/^@/, '').replace(/\s+/g, ''))}` : 'https://web.telegram.org' },
  wiki: { title: 'Wikipedia', desc: 'Cari di Wikipedia Indonesia', group: 'lain', build: q('https://id.wikipedia.org', 'https://id.wikipedia.org/w/index.php?search={q}') },
  berita: { title: 'Berita', desc: 'Google News', group: 'lain', build: q('https://news.google.com', 'https://news.google.com/search?q={q}') },
  tokopedia: { title: 'Tokopedia', desc: 'Cari produk Tokopedia', group: 'lain', build: q('https://www.tokopedia.com', 'https://www.tokopedia.com/search?st=product&q={q}') },
  shopee: { title: 'Shopee', desc: 'Cari produk Shopee', group: 'lain', build: q('https://shopee.co.id', 'https://shopee.co.id/search?keyword={q}') },
  cuaca: { title: 'Cuaca', desc: 'Cuaca ringan via wttr.in', group: 'lain', build: (a) => `https://wttr.in/${encodeURIComponent(a.join('_') || 'Jakarta')}` },
  github: { title: 'GitHub', desc: 'Buka repo GitHub', group: 'lain', build: (a) => { const t = a.join(' ').trim(); if (!t) return 'https://github.com/'; if (/^https?:\/\//i.test(t)) return t; return `https://github.com/${t.replace(/^@/, '').replace(/^.*github\.com\//i, '')}` } },
  maps: { title: 'Google Maps', desc: 'Cari di Google Maps', group: 'lain', build: (a) => a.length ? `https://www.google.com/maps/search/${encodeURIComponent(a.join(' '))}` : 'https://www.google.com/maps' },
  game2048: { title: '2048', desc: 'Game 2048', group: 'game', build: async () => 'https://play2048.co' },
  dino: { title: 'Dino Run', desc: 'Game Dino Chrome', group: 'game', build: async () => 'https://chromedino.com' },
  wordle: { title: 'Wordle', desc: 'Game kata Wordle', group: 'game', build: async () => 'https://www.nytimes.com/games/wordle' },
  minesweeper: { title: 'Minesweeper', desc: 'Game Minesweeper', group: 'game', build: async () => 'https://minesweeper.online' },
  slither: { title: 'Slither.io', desc: 'Game ular Slither', group: 'game', build: async () => 'https://slither.io' },
  agar: { title: 'Agar.io', desc: 'Game Agar.io', group: 'game', build: async () => 'https://agar.io' },
  diep: { title: 'Diep.io', desc: 'Game tank Diep.io', group: 'game', build: async () => 'https://diep.io' },
  paperio: { title: 'Paper.io', desc: 'Game Paper.io', group: 'game', build: async () => 'https://paper-io.com' },
  krunker: { title: 'Krunker', desc: 'Game FPS Krunker', group: 'game', build: async () => 'https://krunker.io' },
  poki: { title: 'Poki', desc: 'Portal ribuan web game', group: 'game', build: q('https://poki.com', 'https://poki.com/en/search?q={q}') },
  crazygames: { title: 'CrazyGames', desc: 'Portal game online gratis', group: 'game', build: q('https://www.crazygames.com', 'https://www.crazygames.com/search?q={q}') },
  cookieclicker: { title: 'Cookie Clicker', desc: 'Game Cookie Clicker', group: 'game', build: async () => 'https://orteil.dashnet.org/cookieclicker' }
}
const ALIASES = {
  youtube: 'yt', x: 'twitter', tw: 'twitter', fb: 'facebook', ig: 'instagram', tt: 'tiktok',
  '2048': 'game2048', trex: 'dino', mines: 'minesweeper', slitherio: 'slither', agario: 'agar', papers: 'paperio'
}
const GROUPS = [['search', '🔍 SEARCH ENGINE'], ['sosmed', '💬 SOSMED'], ['game', '🎮 WEB GAME'], ['lain', '🌐 LAIN-LAIN']]

function presetListText(filter) {
  let out = '「 ✦ WEB PRESET ✦ 」\n'
  for (const [g, label] of GROUPS) {
    const items = Object.entries(PRESETS).filter(([, p]) => p.group === g)
      .filter(([k, p]) => !filter || k.includes(filter) || p.title.toLowerCase().includes(filter) || p.desc.toLowerCase().includes(filter))
    if (!items.length) continue
    out += `\n${label}\n` + items.map(([key, p]) => `• .web ${key} — ${p.desc}`).join('\n')
  }
  out += '\n\n• .web <url> [judul] — buka URL apa pun\n• .web list <kata> — filter preset'
  return out
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  if (!args.length) {
    await m.reply(`🌐 *WEB*\n\nFormat: ${p}web <preset|url> [kata kunci]\nContoh: ${p}web google cuaca jakarta\nKetik ${p}web list untuk semua preset.`)
    return
  }
  const key = String(args[0]).toLowerCase()
  if (key === 'list') {
    await m.reply(presetListText(String(args[1] || '').toLowerCase()))
    return
  }
  if (key === 'live') {
    await m.reply(`📡 *LIVE DASHBOARD*\n\nDashboard live bot belum tersedia di plugin ini.\nStatus bot: uptime ${(process.uptime() / 3600).toFixed(1)} jam · heap ${(process.memoryUsage().heapUsed / 1048576).toFixed(0)} MB`)
    return
  }
  const presetKey = ALIASES[key] || key
  const preset = PRESETS[presetKey]
  if (preset) {
    const url = await preset.build(args.slice(1))
    await m.reply(`🌐 *${preset.title}*\n\n${preset.desc}\n\n${url}\n\n_Klik tautan untuk membuka di browser._`)
    return
  }
  const maybeUrl = args[0]
  if (/^https?:\/\//i.test(maybeUrl)) {
    const title = args.slice(1).join(' ').trim()
    await m.reply(`🌐 *${title || 'TAUTAN'}*\n\n${maybeUrl}\n\n_Klik tautan untuk membuka di browser._`)
    return
  }
  const all = Object.keys(PRESETS).filter((k) => k.includes(key))
  if (all.length) {
    await m.reply(`Tidak ada preset "${key}". Mungkin maksudmu:\n${all.map((k) => `• ${p}web ${k} — ${PRESETS[k].desc}`).join('\n')}\n\nKetik ${p}web list buat lihat semua.`)
    return
  }
  await m.reply(`❌ Format salah. Ketik ${p}web list buat lihat semua preset, atau masukkan URL diawali http:// atau https://`)
}

handler.command = [...COMMANDS, "lvh", "webv"]
handler.help = ['web <preset|url>', 'web list']
handler.tags = ['browser']

module.exports = handler