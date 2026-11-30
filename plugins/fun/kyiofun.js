// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-kyiofun.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-kyiofun.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-kyiofun.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: KyioAPI kategori Fun (api.kyio.web.id, free tier tanpa key,
// 10 RPM). Engine tabel generik ditulis ulang dari nol — BUKAN salinan
// src/lib/rara-kyio.js. Endpoint dicek live dari VPS 2026-11-29 (trivia,
// dongeng, giphy, pantunis, stickerly, kisah-nabi 200; lahelu/factslides
// 429 saat limit habis — ditangani retry + fallback lokal).
const MEM = {}
const KYIO = 'https://api.kyio.web.id'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function kyioFetch(path) {
  let last = null
  for (let a = 0; a < 3; a++) {
    try {
      const c = new AbortController()
      const t = setTimeout(() => c.abort(), 20000)
      const res = await fetch(KYIO + path, { signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; wabot/1.0)' } })
      clearTimeout(t)
      if (res.status === 429) { last = new Error('RATE_LIMIT'); await sleep(20000 * (a + 1)); continue }
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return await res.json()
    } catch (e) { last = e; if (String(e?.message).includes('RATE_LIMIT')) continue; await sleep(1000 * (a + 1)) }
  }
  throw last || new Error('Kyio gagal')
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const FALLBACK_TRIVIA = [
  { q: 'Planet apa yang paling dekat dengan Matahari?', opts: ['Merkurius', 'Venus', 'Bumi', 'Mars'], ans: 'Merkurius' },
  { q: 'Berapa jumlah pemain sepak bola dalam satu tim di lapangan?', opts: ['9', '10', '11', '12'], ans: '11' },
  { q: 'Ibu kota Australia adalah?', opts: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], ans: 'Canberra' }
]
function renderResult(cmd, j, q) {
  const r = j?.result
  if (r == null) return null
  if (Array.isArray(r)) {
    if (!r.length) return null
    if (cmd === 'kyiotrivia') {
      const t = r[0]
      const opts = [...(t.incorrect_answers || []), t.correct_answer].sort(() => Math.random() - 0.5)
      return `❓ *TRIVIA* (${t.category || '-'} · ${t.difficulty || '-'})\n\n${t.question}\n\n${opts.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n')}\n\n_Jawaban: ${t.correct_answer}_`
    }
    if (cmd === 'kyiogiphy') {
      const g = r[0]
      return { text: `🎬 *GIPHY — ${q}*\n\n${g.title || 'GIF'}`, media: g.url || g.media_url || g.gif_url, kind: 'gif' }
    }
    if (cmd === 'kyiostickerly') {
      const s = r[0]
      return `🌟 *STICKERLY — ${q}*\n\nPaket: ${s.name || '-'}\nAuthor: ${s.author || '-'}\nStiker: ${s.stickerCount ?? '-'} · Dilihat: ${s.viewCount ?? '-'}\n\n_Cari paket ini di aplikasi Sticker.ly dengan kata kunci "${q}"._`
    }
    return `✨ *${cmd.toUpperCase()}*\n\n${r.slice(0, 5).map((x) => typeof x === 'string' ? '• ' + x : '• ' + JSON.stringify(x).slice(0, 200)).join('\n')}`
  }
  if (typeof r === 'object') {
    if (cmd === 'kyiodongeng') {
      const story = String(r.story || r.cerita || r.text || '').replace(/<[^>]+>/g, '').slice(0, 3000)
      return `📖 *DONGENG — ${r.title || q}*\n${r.author ? `Penulis: ${r.author}\n` : ''}\n${story || 'Cerita tidak tersedia.'}`
    }
    if (cmd === 'kyiopantunis') {
      const list = r.results || []
      if (!list.length) return null
      const pantun = list.map((x) => String(x.pantun || x.text || x.body || '').replace(/<[^>]+>/g, '').trim()).filter(Boolean)
      return `🎤 *PANTUN — "${q}"* (${r.total ?? list.length} ditemukan)\n\n${pantun.slice(0, 3).join('\n\n---\n\n')}`
    }
    if (cmd === 'kyiolahelu' || cmd === 'kyiofactslides') {
      const img = r.image || r.url || r.thumbnail
      const txt = r.title || r.text || r.caption || ''
      if (img && /^https?:\/\//.test(img)) return { text: `🖼️ *${cmd === 'kyiolahelu' ? 'LAHELU' : 'FACT SLIDES'}*\n\n${txt}`, media: img, kind: 'image' }
      return `🖼️ *${cmd.toUpperCase()}*\n\n${txt || JSON.stringify(r).slice(0, 1000)}`
    }
    return `✨ *${cmd.toUpperCase()}*\n\n${JSON.stringify(r).slice(0, 2000)}`
  }
  return String(r).slice(0, 3000)
}

const TABLE = {
  kyiotrivia: { path: () => '/api/v2/fun/trivia?amount=1&difficulty=easy&category=general', needQ: false },
  kyiodongeng: { path: (q) => '/api/v2/fun/dongeng?q=' + encodeURIComponent(q), needQ: true },
  kyiofactslides: { path: () => '/api/v2/fun/factslides', needQ: false },
  kyiogiphy: { path: (q) => '/api/v2/fun/giphy?q=' + encodeURIComponent(q), needQ: true },
  kyiostickerly: { path: (q) => '/api/v2/fun/stickerly?q=' + encodeURIComponent(q), needQ: true },
  kyiolahelu: { path: () => '/api/v2/fun/lahelu', needQ: false },
  kyiopantunis: { path: (q) => '/api/v2/fun/pantunis?q=' + encodeURIComponent(q), needQ: true }
}
const COMMANDS = ['kyiofun', 'kyiotrivia', 'kyiodongeng', 'kyiofactslides', 'kyiogiphy', 'kyiostickerly', 'kyiolahelu', 'kyiopantunis']
const config = { name: 'kyiofun', alias: [...COMMANDS.slice(1), 'kyfn', 'kia', 'kydn', 'kyfc', 'khy', 'kyst', 'kylh', 'kyis'], category: 'fun', description: 'KyioAPI Fun tanpa key (trivia, dongeng, giphy, stickerly, lahelu, pantun)', usage: 'kyiotrivia · kyiodongeng <judul> · kyiogiphy <kata kunci> · kyiopantunis <kata> · kyiostickerly <kata> · kyiolahelu · kyiofactslides' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'khy': 'kyiogiphy', 'kia': 'kyiotrivia', 'kydn': 'kyiodongeng', 'kyfc': 'kyiofactslides', 'kyfn': 'kyiofun', 'kyis': 'kyiopantunis', 'kylh': 'kyiolahelu', 'kyst': 'kyiostickerly' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn

  if (cmd === 'kyiofun' || !TABLE[cmd]) {
    await m.reply(`🎉 *KYIO FUN*\n\n${p}kyiotrivia — trivia acak\n${p}kyiodongeng <judul> — dongeng anak\n${p}kyiogiphy <kata kunci> — cari GIF\n${p}kyiostickerly <kata kunci> — cari paket stiker\n${p}kyiolahelu — meme lahelu acak\n${p}kyiopantunis <kata> — cari pantun\n${p}kyiofactslides — fakta acak\n\n_Sumber: api.kyio.web.id (free tier, limit 10/menit)._`)
    return
  }
  const spec = TABLE[cmd]
  if (spec.needQ && !text) {
    await m.reply(`Cara: ${p}${cmd} <kata kunci>\nContoh: ${p}${cmd} ${cmd === 'kyiodongeng' ? 'Kancil' : cmd === 'kyiopantunis' ? 'cinta' : 'kucing'}`)
    return
  }
  try {
    const j = await kyioFetch(spec.path(text))
    const out = renderResult(cmd, j, text)
    if (out == null) throw new Error('Respons kosong')
    if (typeof out === 'object' && out.media) {
      if (out.kind === 'gif') {
        await sock.sendMessage(m.chat, { video: { url: out.media }, gifPlayback: true, caption: out.text })
      } else {
        await sock.sendMessage(m.chat, { image: { url: out.media }, caption: out.text })
      }
      return
    }
    await m.reply(String(out))
  } catch (e) {
    if (String(e?.message).includes('RATE_LIMIT')) {
      if (cmd === 'kyiotrivia') {
        const t = pick(FALLBACK_TRIVIA)
        await m.reply(`❓ *TRIVIA* (mode lokal — limit Kyio habis, coba lagi ±1 menit)\n\n${t.q}\n\n${t.opts.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n')}\n\n_Jawaban: ${t.ans}_`)
        return
      }
      await m.reply(`⏳ Limit Kyio (10/menit) sedang habis. Coba lagi sekitar 1 menit lagi.`)
      return
    }
    await m.reply(`❌ Gagal mengambil dari Kyio: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "khy", "kia", "kydn", "kyfc", "kyfn", "kyis", "kylh", "kyst"]
handler.help = ['kyiotrivia', 'kyiodongeng <judul>', 'kyiogiphy <kata kunci>', 'kyiostickerly <kata kunci>', 'kyiolahelu', 'kyiopantunis <kata>', 'kyiofactslides']
handler.tags = ['fun']

module.exports = handler