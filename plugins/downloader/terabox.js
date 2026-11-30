// Migrated from plugins-foreign/rara-rewrite/rara-dl-terabox.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-dl-terabox.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-dl-terabox.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/teraboxv2.js + src/scraper/terabox.js):
// .tb2/.tbdl2/.teraboxv2 <link TeraBox> — ambil info file (nama, ukuran,
// thumbnail, durasi) + link unduhan/stream, lalu kirim videonya.
// Mesin referensi: flowvideoplayer.com — GET halaman (ambil cookie sesi +
// csrf-token) lalu POST /telegram/bot/search/video {url} dengan header
// X-CSRF-TOKEN + cookie. Rewrite mengimplementasi alur yang sama dari nol
// dengan axios (cookie dirangkai manual dari header set-cookie).
// flowvideoplayer.com dicek LIVE 200 dari VPS; uji POST penuh dilakukan
// di smoke — bila CSRF ditolak dari VPS, klaster ini BLOCKED (lihat laporan).
const axios = require('axios')

const BASE = 'https://flowvideoplayer.com'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'teraboxv2',
  alias: ['tb2', 'tbdl2', 'tera'],
  category: 'download',
  description: 'Download file TeraBox (info + video/file)',
  usage: '.teraboxv2 <link TeraBox>'
}

async function teraboxResolve(url) {
  const home = await axios.get(BASE, { headers: { 'User-Agent': UA }, timeout: 30000, validateStatus: () => true })
  if (home.status >= 400) throw new Error(`host TeraBox resolver HTTP ${home.status}`)
  const cookies = (home.headers?.['set-cookie'] || []).map((c) => String(c).split(';')[0]).join('; ')
  const html = typeof home.data === 'string' ? home.data : ''
  const token = html.match(/name=["']csrf-token["']\s+content=["']([^"']+)["']/i)?.[1]
    || html.match(/csrf-token["']\s*content=["']([^"']+)["']/i)?.[1]
  if (!token) throw new Error('token CSRF resolver tidak ditemukan')
  const res = await axios.post(`${BASE}/telegram/bot/search/video`, { url }, {
    headers: {
      'User-Agent': UA, 'Content-Type': 'application/json',
      'X-CSRF-TOKEN': token, 'X-Requested-With': 'XMLHttpRequest',
      Cookie: cookies, Origin: BASE, Referer: `${BASE}/`
    },
    timeout: 60000, validateStatus: () => true
  })
  const body = res.data || {}
  if (body.message && /csrf/i.test(String(body.message))) throw new Error('resolver menolak token CSRF (anti-bot)')
  const items = Array.isArray(body.data) ? body.data : []
  if (body.error === false && items.length) {
    const it = items[0]
    return {
      name: it.file_name || 'terabox', thumbnail: it.thumbnail || '',
      download: it.download_url || '', stream: it.stream_final_url || it.stream_url || '',
      size: it.file_size || '', sizeBytes: Number(it.file_size_bytes) || 0,
      duration: it.duration || '', ext: it.extension || 'mp4'
    }
  }
  throw new Error(String(body.error || body.message || 'file TeraBox tidak ditemukan'))
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`📦 *TeraBox v2*\n\nContoh: ${p}teraboxv2 <link TeraBox>`)
  if (!/^https?:\/\/\S+$/i.test(arg) || !/terabox\.com|1024terabox\.com|mirrobox\.com/i.test(arg)) {
    return m.reply('❌ Kirim link TeraBox yang valid.')
  }
  try {
    const f = await teraboxResolve(arg)
    const target = f.stream || f.download
    const lines = [`📦 ${String(f.name).slice(0, 80)}`, f.size ? `📏 ${f.size}` : '', f.duration ? `⏱️ ${f.duration}` : '', '📥 via TeraBox v2'].filter(Boolean)
    if (!target) {
      await m.reply([...lines, '', `🔗 Link unduhan:\n${f.download || '-'}`].join('\n'))
      return
    }
    if (f.sizeBytes > MAX_BYTES) {
      await m.reply([...lines, '', `⚠️ File >90 MB — unduh manual:\n${target}`].join('\n'))
      return
    }
    const got = await axios.get(target, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (got.status >= 400) throw new Error(`unduh file HTTP ${got.status}`)
    const buf = Buffer.from(got.data || [])
    if (buf.length < 500) throw new Error('file kosong/tidak valid')
    const t = String(got.headers?.['content-type'] || '').toLowerCase()
    const fileName = String(f.name).replace(/[\\/:*?"<>|]/g, '').slice(0, 80) || 'terabox'
    if (/video/.test(t) || /\.(mp4|mkv|mov|webm)$/i.test(fileName)) {
      await sock.sendMessage(m.chat, { video: buf, mimetype: 'video/mp4', caption: lines.join('\n') }, { quoted: m })
    } else {
      await sock.sendMessage(m.chat, { document: buf, fileName, mimetype: t.split(';')[0] || 'application/octet-stream', caption: lines.join('\n') }, { quoted: m })
    }
  } catch (e) {
    await m.reply(`❌ TeraBox gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['tb2', 'tbdl2', 'teraboxv2', 'tera']
handler.help = ['teraboxv2 <link>']
handler.tags = ['downloader']

module.exports = handler