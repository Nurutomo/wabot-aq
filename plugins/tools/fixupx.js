// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-fixupx.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-fixupx.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-fixupx.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/fixupx.js): lihat isi tweet (teks + media +
// statistik) dari link twitter.com/x.com. Referensi memakai zelapi (butuh key
// yang tidak dimiliki bot) — implementasi ini ditulis dari nol memakai
// api.fxtwitter.com (publik, tanpa key) yang mengembalikan teks, author, media,
// dan statistik tweet.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const config = {
  name: 'fixupx',
  alias: ['xfix', 'tweetfix', 'cektweet', 'twe', 'cekt'],
  category: 'tools',
  description: 'Lihat isi tweet (teks + media + stats) dari link twitter.com/x.com (fxtwitter publik)',
  usage: '.fixupx <link tweet>'
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const url = text.trim()
  try {
    if (!url) {
      await m.reply('Kirim link tweet (twitter.com / x.com), sistem ambil teks + media + statistiknya.\n\nContoh:\n.fixupx https://x.com/jack/status/20')
      return
    }
    if (!/^https?:\/\//i.test(url)) { await m.reply('URL tidak valid — kirim link lengkap (harus diawali http:// atau https://).'); return }
    const mm = url.match(/(?:twitter\.com|x\.com)\/([^/]+)\/status\/(\d+)/i)
    if (!mm) { await m.reply('Link bukan link tweet (harus bentuk x.com/<user>/status/<id>).'); return }
    const res = await fetch(`https://api.fxtwitter.com/${mm[1]}/status/${mm[2]}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) })
    if (!res.ok) throw new Error(`fxtwitter HTTP ${res.status} (tweet mungkin dihapus/privat)`)
    const j = await res.json()
    const tw = j?.tweet
    if (!tw) throw new Error('tweet tidak ditemukan')
    const stats = []
    if (typeof tw.likes === 'number') stats.push(`❤️ ${tw.likes.toLocaleString('id-ID')}`)
    if (typeof tw.retweets === 'number') stats.push(`🔁 ${tw.retweets.toLocaleString('id-ID')}`)
    if (typeof tw.replies === 'number') stats.push(`💬 ${tw.replies.toLocaleString('id-ID')}`)
    if (typeof tw.views === 'number') stats.push(`👁️ ${tw.views.toLocaleString('id-ID')}`)
    const author = tw.author?.screen_name || mm[1]
    const name = tw.author?.name || author
    const caption = `🐦 ${name} (@${author})\n\n${tw.text || '(tanpa teks)'}\n${stats.length ? '\n' + stats.join('  ') : ''}`
    const media = []
    if (tw.media?.photos) for (const p of tw.media.photos) if (p?.url) media.push({ url: p.url, video: false })
    if (tw.media?.videos) for (const v of tw.media.videos) if (v?.url) media.push({ url: v.url, video: true })
    if (tw.media?.mosaic) for (const p of tw.media.mosaic) if (p?.url) media.push({ url: p.url, video: false })
    if (tw.media?.external) for (const p of tw.media.external) if (p?.url) media.push({ url: p.url, video: false })
    if (media.length) {
      const first = media[0]
      await sock.sendMessage(m.chat, first.video ? { video: { url: first.url }, caption } : { image: { url: first.url }, caption }, { quoted: m })
      for (const extra of media.slice(1, 4)) {
        await sock.sendMessage(m.chat, extra.video ? { video: { url: extra.url } } : { image: { url: extra.url } })
      }
      return
    }
    await m.reply(caption)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['fixupx <link tweet>']
handler.tags = ['tools']

module.exports = handler