// Migrated from plugins-foreign/rara-rewrite/rara-aiA2-image.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiA2-image.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiA2-image.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/zelimg.js, plugins/ai-image/ai-image.js,
// plugins/ai/ai-avatar.js, plugins/ai-image/anime2real.js): generate gambar dari
// teks (zelimg: banyak gaya generator + edit foto; ai-image: text2img; ai-avatar:
// avatar dari deskripsi; anime2real: ubah foto anime jadi fotorealistik).
// Referensi memakai zelapi (butuh key) dan API txt2img pihak ketiga; rewrite ini
// memakai backend keyless terverifikasi.
// Backend: gambar via image.pollinations.ai (model flux/turbo); foto balasan
// diunggah dulu ke uguu.se lalu dipakai sebagai referensi img2img Pollinations.
// State: tidak ada (stateless).
const axios = require('axios')

const POLL_IMG = 'https://image.pollinations.ai/prompt/'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchImage(url, timeoutMs = 90000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout: timeoutMs, headers: { 'User-Agent': UA }, validateStatus: () => true })
  const ct = String(r.headers?.['content-type'] || '')
  if (r.status !== 200 || !ct.startsWith('image/')) throw new Error('server balas bukan gambar (HTTP ' + r.status + ', ' + ct + ')')
  const buf = Buffer.from(r.data)
  if (buf.length < 2048) throw new Error('gambar terlalu kecil, kemungkinan gagal')
  return buf
}

async function genImage(prompt, { image = '', width = 1024, height = 1024 } = {}) {
  let lastErr = null
  for (const model of ['flux', 'turbo']) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const q = new URLSearchParams({ model, width: String(width), height: String(height), nologo: 'true', seed: String(Math.floor(Math.random() * 100000)) })
        if (image) q.set('image', image)
        return await fetchImage(POLL_IMG + encodeURIComponent(prompt) + '?' + q.toString())
      } catch (e) { lastErr = e; await sleep(8000) }
    }
  }
  throw lastErr || new Error('gagal generate gambar')
}

async function uploadUguu(buffer, filename = 'image.jpg') {
  const fd = new FormData()
  fd.append('files[]', new Blob([buffer]), filename)
  const r = await axios.post('https://uguu.se/upload.php', fd, { timeout: 60000, validateStatus: () => true })
  const url = r.data?.files?.[0]?.url
  if (r.status !== 200 || !url) throw new Error('upload gambar gagal (HTTP ' + r.status + ')')
  return url
}

async function quotedImageUrl(m, text) {
  const urlMatch = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/i)
  if (urlMatch) return urlMatch[0]
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const buf = await q.download()
    if (buf && buf.length > 1000) return uploadUguu(buf, 'foto.jpg')
  }
  return null
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))

const STYLES = {
  flux: { label: 'Flux (detail)', suffix: '' },
  turbo: { label: 'Turbo (cepat)', suffix: '' },
  anime: { label: 'Anime', suffix: ', anime style, vibrant, detailed anime illustration' },
  realistik: { label: 'Realistik', suffix: ', photorealistic, detailed photography, natural lighting' },
  '3d': { label: '3D', suffix: ', 3d render, pixar style, soft lighting' },
  kartun: { label: 'Kartun', suffix: ', cartoon style, bold colors, fun illustration' },
  cyberpunk: { label: 'Cyberpunk', suffix: ', cyberpunk style, neon lights, futuristic city' },
  'cat-air': { label: 'Cat Air', suffix: ', watercolor painting style, soft brush strokes' },
  pixel: { label: 'Pixel Art', suffix: ', pixel art style, retro game art' },
  sketsa: { label: 'Sketsa', suffix: ', pencil sketch style, black and white drawing' }
}

function sizeFrom(text) {
  const t = String(text || '').toLowerCase()
  if (/(16:9|lebar|landscape|wide)/.test(t)) return { width: 1280, height: 720 }
  if (/(9:16|potret|portrait|vertikal)/.test(t)) return { width: 720, height: 1280 }
  return { width: 1024, height: 1024 }
}

async function sendImageOrNote(m, sock, buf, caption) {
  if (sock && typeof sock.sendMessage === 'function') {
    await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m })
    return true
  }
  await m.reply(caption + '\n\n_(Gambar berhasil dibuat, ' + buf.length + ' byte, tapi tidak bisa dikirim dari sini.)_')
  return true
}

const config = {
  name: 'ai-image',
  alias: ['zelimg', 'zimg', 'ai-image', 'aiavatar', 'anime2real', 'aii', 'aiav', 'nm2'],
  category: 'ai',
  description: 'Generator gambar AI: banyak gaya (zelimg), text2img (ai-image), avatar (aiavatar), anime jadi realistik (anime2real)',
  usage: '.zelimg [gaya] <deskripsi> | .zelimg list | .ai-image <deskripsi> | .aiavatar <deskripsi> | .anime2real (balas foto)'
}

async function handler(m, { text, command, usedPrefix, sock: _sock, conn }) {
  const sock = _sock || conn
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aiav': 'aiavatar', 'aii': 'ai-image', 'nm2': 'anime2real' };
  command = _ALIASMAP[command] || command;
  let cmd = String(m.command || command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)

  if (cmd === 'zelimg' || cmd === 'zimg') {
    if (!q || q === 'list' || q === 'help') {
      const list = Object.entries(STYLES).map(([k, v]) => '• `' + k + '` — ' + v.label).join('\n')
      return m.reply('🎨 *Zel Image — Generator Gambar AI*\n\n*Gaya:*\n' + list + '\n\n*Cara pakai:*\n`' + prefix + 'zelimg <deskripsi>`\n`' + prefix + 'zelimg anime <deskripsi>`\n`' + prefix + 'zelimg realistik <deskripsi>`\n\n*Edit foto:* balas sebuah foto dengan\n`' + prefix + 'zelimg <deskripsi perubahan>`')
    }
    const first = q.split(/\s+/)[0].toLowerCase()
    const style = STYLES[first] || STYLES.flux
    const prompt = STYLES[first] ? q.split(/\s+/).slice(1).join(' ') : q
    if (!prompt) return m.reply('🎨 *Zel Image*\n\nKirim deskripsi gambarnya:\n`' + prefix + 'zelimg kucing oranye memakai topi`')
    try {
      const refUrl = await quotedImageUrl(m, q)
      const buf = await genImage(prompt + style.suffix, { image: refUrl || '', ...sizeFrom(q) })
      return sendImageOrNote(m, sock, buf, '🎨 *Zel Image (' + (STYLES[first] ? first : 'flux') + ')*\n' + prompt.slice(0, 120))
    } catch (e) { return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200)) }
  }

  if (cmd === 'ai-image') {
    if (!q) return m.reply('🖼️ *AI Image*\n\nGenerate gambar dari teks:\n`' + prefix + 'ai-image kucing oranye memakai topi`\n\nUkuran: tambah kata `lebar` (16:9) atau `potret` (9:16).')
    try {
      const buf = await genImage(q, sizeFrom(q))
      return sendImageOrNote(m, sock, buf, '🖼️ *AI Image*\n' + q.slice(0, 120))
    } catch (e) { return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200)) }
  }

  if (cmd === 'aiavatar') {
    if (!q) return m.reply('🧑‍🎨 *AI Avatar*\n\nBuat avatar / foto profil AI:\n`' + prefix + 'aiavatar pria muda berkacamata, gaya kartun`\n`' + prefix + 'aiavatar wanita berhijab, potret profesional`')
    try {
      const buf = await genImage('avatar portrait, profile picture, centered face, clean background, ' + q, { width: 1024, height: 1024 })
      return sendImageOrNote(m, sock, buf, '🧑‍🎨 *AI Avatar*\n' + q.slice(0, 120))
    } catch (e) { return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200)) }
  }

  if (cmd === 'anime2real') {
    const prompt = q || 'photorealistic version of this image, real person photography, natural skin texture, realistic lighting'
    try {
      const refUrl = await quotedImageUrl(m, q)
      if (!refUrl) return m.reply('🎭 *Anime2Real*\n\nBalas sebuah foto anime dengan perintah ini, atau sertakan link gambar:\n`' + prefix + 'anime2real` (balas foto anime)')
      const buf = await genImage('photorealistic version of this image, real photography, natural skin texture, realistic lighting, detailed', { image: refUrl, width: 1024, height: 1024 })
      return sendImageOrNote(m, sock, buf, '🎭 *Anime2Real*\n' + (q ? prompt.slice(0, 120) : 'Versi fotorealistik dari fotomu.'))
    } catch (e) { return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200)) }
  }
}

handler.command = ['zelimg', 'zimg', 'ai-image', 'aiavatar', 'anime2real', 'aiav', 'aii', 'nm2']
handler.help = ['zelimg [gaya] <deskripsi>', 'zelimg list', 'ai-image <deskripsi>', 'aiavatar <deskripsi>', 'anime2real (balas foto)']
handler.tags = ['ai']

module.exports = handler