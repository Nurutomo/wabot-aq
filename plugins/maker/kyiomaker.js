// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-kyiomaker.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-kyiomaker.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-kyiomaker.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: tabel KyioAPI kategori Maker (api.kyio.web.id, free tier
// tanpa key, 10 RPM). Endpoint yang MASIH JALAN dari VPS (diprobe 2026-11-29):
// iqc, qwa, avatar, quote, brat, brat2, html2image.
// Yang DIBUANG: kyiocodesnap (endpoint 500 "timeout is not defined"),
// kyiobratvid (404 endpoint not found).
// Semua pemanggilan ditulis ulang sendiri (param + parsing respons dari probe).
const axios = require('axios')
const sharp = require('sharp')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const KYIO = 'https://api.kyio.web.id'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

async function uploadCatbox (buf, filename = 'foto.jpg') {
  const fd = new FormData()
  fd.append('reqtype', 'fileupload')
  fd.append('fileToUpload', new Blob([buf], { type: 'image/jpeg' }), filename)
  const r = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: fd, signal: AbortSignal.timeout(60000) })
  const u = String(await r.text()).trim()
  if (!r.ok || !/^https?:\/\//.test(u)) throw new Error('upload gambar gagal')
  return u
}

async function kyioCall (method, path, params) {
  const qs = new URLSearchParams(params || {})
  let r
  if (method === 'POST') {
    r = await axios.post(KYIO + path, qs.toString(), { timeout: 90000, headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA }, responseType: 'arraybuffer', validateStatus: () => true })
  } else {
    r = await axios.get(KYIO + path + '?' + qs.toString(), { timeout: 90000, headers: { 'User-Agent': UA }, responseType: 'arraybuffer', validateStatus: () => true })
  }
  if (r.status === 429) throw new Error('KYIO_LIMIT')
  if (r.status === 403) throw new Error('KYIO_PREMIUM')
  if (r.status >= 400) throw new Error('Kyio HTTP ' + r.status)
  return { ct: String(r.headers?.['content-type'] || ''), buf: Buffer.from(r.data) }
}

// Ubah respons Kyio jadi buffer gambar/video: JSON berisi URL -> unduh;
// biner langsung -> pakai; SVG -> konversi PNG via sharp.
async function resolveMedia ({ ct, buf }) {
  if (/json/.test(ct)) {
    let d = {}
    try { d = JSON.parse(buf.toString('utf8')) } catch {}
    const url = d?.result?.url || d?.result?.result || (typeof d?.result === 'string' ? d.result : '') || d?.url || ''
    if (!url || !/^https?:\/\//.test(url)) throw new Error('Kyio tidak mengembalikan gambar')
    const b = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (b.status >= 400) throw new Error('unduh hasil gagal (HTTP ' + b.status + ')')
    return { buf: Buffer.from(b.data), url, ct: String(b.headers?.['content-type'] || '') }
  }
  return { buf, url: '', ct }
}

async function toPng (buf, ct, url) {
  const head = buf.slice(0, 200).toString('utf8', 0, 200)
  if (/svg/.test(ct) || /\.svg/i.test(url || '') || head.includes('<svg')) {
    const png = await sharp(buf).png().toBuffer()
    // SVG tanpa dimensi (mis. avatar dicebear) ter-raster 16x16 — besarkan.
    const meta = await sharp(png).metadata()
    if ((meta.width || 0) < 256) {
      return sharp(png).resize(512, 512, { fit: 'inside', kernel: 'nearest', background: { r: 255, g: 255, b: 255, alpha: 1 } }).png().toBuffer()
    }
    return png
  }
  return buf
}

async function toSticker (buf) {
  return sharp(buf).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90 }).toBuffer()
}

function kyioFail (e) {
  if (String(e?.message || '') === 'KYIO_LIMIT') return '❌ Limit Kyio tercapai (10/menit per server). Tunggu 1 menit lalu coba lagi.'
  if (String(e?.message || '') === 'KYIO_PREMIUM') return '❌ Endpoint ini premium di Kyio (butuh API key berbayar).'
  return '❌ Gagal: ' + String(e?.message || e).slice(0, 200)
}

const config = {
  name: 'kyiomaker',
  alias: ['kyioiqc', 'kyioqwa', 'kyioavatar', 'kyioquotemaker', 'kyiobrat', 'kyiobrat2', 'kyiohtml2img', 'kyqc', 'kwa', 'kyvt', 'kyqt', 'kyb', 'kybr', 'kyht'],
  category: 'maker',
  description: 'Kyio Maker: IQC, quote WA, avatar, quote maker, brat, brat video, HTML ke gambar',
  usage: '.kyiobrat <teks>'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'kwa': 'kyioqwa', 'kyb': 'kyiobrat', 'kybr': 'kyiobrat2', 'kyht': 'kyiohtml2img', 'kyqc': 'kyioiqc', 'kyqt': 'kyioquotemaker', 'kyvt': 'kyioavatar' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { text, command, usedPrefix } = ctx
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  const q = queryOf(m, text)
  if (!sock) return m.reply('❌ Tidak bisa kirim media (sock tidak tersedia).')

  try {
    if (cmd === 'kyiobrat' || cmd === 'kyiobrat2') {
      if (!q) return m.reply(`💡 Tulis teks brat-nya.\nContoh: ${prefix}${cmd} halo dunia`)
      const res = await kyioCall('GET', cmd === 'kyiobrat' ? '/api/v2/maker/brat' : '/api/v2/maker/brat2', { text: q })
      if (cmd === 'kyiobrat2') {
        if (!/video/.test(res.ct) && res.buf.length < 1000) throw new Error('video kosong')
        await sock.sendMessage(chatOf(m), { video: res.buf, caption: '🎬 Brat video: ' + q.slice(0, 100) }, { quoted: m })
      } else {
        const png = await toPng(res.buf, res.ct, '')
        const webp = await toSticker(png)
        await sock.sendMessage(chatOf(m), { sticker: webp }, { quoted: m })
      }
      return
    }

    if (cmd === 'kyioavatar') {
      if (!q) return m.reply(`💡 Tulis nama untuk avatarnya.\nContoh: ${prefix}kyioavatar Budi`)
      const media = await resolveMedia(await kyioCall('GET', '/api/v2/maker/avatar', { q }))
      const png = await toPng(media.buf, media.ct, media.url)
      await sock.sendMessage(chatOf(m), { image: png, caption: '🧑‍🎨 Avatar: ' + q.slice(0, 100) }, { quoted: m })
      return
    }

    if (cmd === 'kyioquotemaker') {
      if (!q) return m.reply(`💡 Format: ${prefix}kyioquotemaker <teks>|<nama>|<tipe>\nContoh: ${prefix}kyioquotemaker tetap semangat|Budi|motivasi`)
      const media = await resolveMedia(await kyioCall('GET', '/api/v2/maker/quote', { q }))
      const png = await toPng(media.buf, media.ct, media.url)
      await sock.sendMessage(chatOf(m), { image: png, caption: '💬 Quote maker' }, { quoted: m })
      return
    }

    if (cmd === 'kyiohtml2img') {
      if (!q) return m.reply(`💡 Kirim kode HTML-nya.\nContoh: ${prefix}kyiohtml2img <h1>halo</h1>`)
      const media = await resolveMedia(await kyioCall('GET', '/api/v2/maker/html2image', { html: q }))
      const png = await toPng(media.buf, media.ct, media.url)
      await sock.sendMessage(chatOf(m), { image: png, caption: '🌐 HTML → gambar' }, { quoted: m })
      return
    }

    if (cmd === 'kyioqwa') {
      if (!q) return m.reply(`💡 Tulis teks quote WA-nya.\nContoh: ${prefix}kyioqwa halo dunia`)
      const media = await resolveMedia(await kyioCall('POST', '/api/v2/maker/qwa', { message: q }))
      const png = await toPng(media.buf, media.ct, media.url)
      await sock.sendMessage(chatOf(m), { image: png, caption: '💬 Quote WA' }, { quoted: m })
      return
    }

    // kyioiqc — <url>|<teks> atau reply foto + teks
    if (!q && !m.quoted) return m.reply(`💡 Format: ${prefix}kyioiqc <teks> (reply foto) atau ${prefix}kyioiqc <link gambar>|<teks>`)
    let imgUrl = ''
    let txt = q
    const pipe = String(q || '').split('|')
    if (pipe.length >= 2 && /^https?:\/\//.test(pipe[0].trim())) { imgUrl = pipe[0].trim(); txt = pipe.slice(1).join('|').trim() }
    if (!imgUrl) {
      if (m.quoted && typeof m.quoted.download === 'function') {
        const b = await m.quoted.download()
        if (b && b.length > 1000) imgUrl = await uploadCatbox(Buffer.from(b))
      } else if (typeof m.download === 'function') {
        const b = await m.download()
        if (b && b.length > 1000) imgUrl = await uploadCatbox(Buffer.from(b))
      }
    }
    if (!imgUrl) return m.reply('❌ Foto tidak ditemukan. Reply foto dulu, atau kirim link gambar.')
    if (!txt) txt = 'halo'
    const media = await resolveMedia(await kyioCall('GET', '/api/v2/maker/iqc', { url: imgUrl, text: txt }))
    const png = await toPng(media.buf, media.ct, media.url)
    await sock.sendMessage(chatOf(m), { image: png, caption: '🖼️ IQC: ' + txt.slice(0, 100) }, { quoted: m })
  } catch (e) {
    return m.reply(kyioFail(e))
  }
}

handler.command = ['kyioiqc', 'kyioqwa', 'kyioavatar', 'kyioquotemaker', 'kyiobrat', 'kyiobrat2', 'kyiohtml2img', 'kwa', 'kyb', 'kybr', 'kyht', 'kyqc', 'kyqt', 'kyvt']
handler.help = ['kyioiqc <teks> (reply foto)', 'kyioqwa <teks>', 'kyioavatar <nama>', 'kyioquotemaker <teks>|<nama>|<tipe>', 'kyiobrat <teks>', 'kyiobrat2 <teks>', 'kyiohtml2img <kode HTML>']
handler.tags = ['maker']

module.exports = handler