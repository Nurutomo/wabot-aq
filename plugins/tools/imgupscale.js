// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-imgupscale.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-imgupscale.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-imgupscale.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/imgupscale.js): .imgupscale [2|4]
// (reply gambar) — upscale via API legacy imgupscaler.com (gratis, tanpa
// token): upload multipart -> poll status sampai sukses -> unduh hasil.
// PERBEDAAN SADAR: referensi mengirim header X-Forwarded-For / X-Real-IP
// acak (spoof IP) untuk melewati batas — rewrite TIDAK meniru itu; hanya
// header browser biasa + Referer. Bila API menolak tanpa spoof, plugin
// akan gagal jujur, bukan mengakali batas.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const UPLOAD = 'https://imgupscaler.com/api/legacy/upload'
const STATUS = 'https://imgupscaler.com/api/legacy/status'
const MAX_BYTES = 20 * 1024 * 1024

async function pickImage(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const mime = String(q.mimetype || q.msg?.mimetype || '')
    if (/image/i.test(mime) || /imageMessage/.test(String(q.mtype || ''))) {
      const buf = await q.download()
      if (Buffer.isBuffer(buf) && buf.length > 100) return { buf, mime: mime || 'image/jpeg' }
    }
  }
  if (m.isMedia && typeof m.download === 'function') {
    const buf = await m.download()
    if (Buffer.isBuffer(buf) && buf.length > 100) return { buf, mime: 'image/jpeg' }
  }
  return null
}

function findResultUrl(r) {
  const cands = [
    r?.downloadUrls?.[0], r?.raw?.data?.downloadUrls?.[0],
    r?.raw?.data?.result, r?.raw?.data?.output_url, r?.raw?.data?.url,
    r?.result, r?.output_url, r?.url, r?.data?.result
  ]
  for (const c of cands) {
    if (typeof c === 'string' && /^https?:\/\//.test(c)) return c
    if (c && typeof c === 'object' && typeof c.url === 'string') return c.url
    if (c && typeof c === 'object' && typeof c.output_url === 'string') return c.output_url
  }
  return null
}

const config = {
  name: 'imgupscale',
  alias: ['imgu'],
  category: 'tools',
  description: 'Upscale gambar 2x/4x via imgupscaler.com',
  usage: '.imgupscale [2|4] (reply gambar)'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const arg = String(ctx.text ?? m.text ?? '').trim().replace(/x$/i, '')
  const scale = arg === '4' ? '4' : '2'
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const picked = await pickImage(m).catch(() => null)
  if (!picked) {
    return m.reply(`🔍 *Image Upscale*\n\nReply gambar yang mau di-upscale.\n\nContoh: ${p}imgupscale (reply gambar)\nContoh: ${p}imgupscale 4 (reply gambar)`)
  }
  if (picked.buf.length > MAX_BYTES) return m.reply('❌ Gambar terlalu besar (maks 20 MB).')
  try {
    const form = new FormData()
    form.append('file', new Blob([picked.buf], { type: picked.mime || 'image/jpeg' }), 'image.jpg')
    const up = await fetch(UPLOAD, {
      method: 'POST', body: form, signal: AbortSignal.timeout(60000),
      headers: { 'User-Agent': UA, Referer: 'https://imgupscaler.com/', Accept: 'application/json, text/plain, */*' }
    })
    if (!up.ok) throw new Error(`Upload gagal: HTTP ${up.status}`)
    const upData = await up.json().catch(() => ({}))
    const taskId = upData.taskId || upData.raw?.data?.code
    if (!taskId) throw new Error('Gagal mendapat taskId: ' + JSON.stringify(upData).slice(0, 200))
    let result = null
    for (let attempt = 0; attempt < 90 && !result; attempt++) {
      await new Promise((r) => setTimeout(r, 1000))
      const st = await fetch(STATUS, {
        method: 'POST', signal: AbortSignal.timeout(20000),
        headers: { 'User-Agent': UA, Referer: 'https://imgupscaler.com/', 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*' },
        body: JSON.stringify({ tool: 'upscaler', taskId, scaleRadio: scale })
      })
      if (!st.ok) {
        if (st.status >= 500) continue
        throw new Error(`Status gagal: HTTP ${st.status}`)
      }
      const data = await st.json().catch(() => ({}))
      const ok = data.status === 'success' || data.raw?.data?.status === 'success'
      const fail = data.status === 'failed' || data.raw?.data?.status === 'failed'
      if (fail) throw new Error('Upscaling gagal: ' + JSON.stringify(data).slice(0, 200))
      if (ok) result = data
    }
    if (!result) throw new Error('Timeout menunggu hasil (90 detik). Coba lagi.')
    const imageUrl = findResultUrl(result)
    if (!imageUrl) throw new Error('URL hasil tidak ditemukan: ' + JSON.stringify(result).slice(0, 300))
    const dl = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    if (dl.status !== 200) throw new Error(`Gagal download hasil: HTTP ${dl.status}`)
    const buf = Buffer.from(dl.data || [])
    if (buf.length < 1000) throw new Error('Hasil upscale kosong')
    await sock.sendMessage(m.chat, { image: buf, caption: `🔍 *Image Upscale ${scale}x*\n\nSumber: imgupscaler.com` }, { quoted: m })
  } catch (e) {
    await m.reply(`🔍 *Image Upscale*\n\nError: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['imgupscale', 'imgu']
handler.help = ['imgupscale [2|4] (reply gambar)']
handler.tags = ['tools']

module.exports = handler