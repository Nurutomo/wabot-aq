// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-imgedit.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-imgedit.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-imgedit.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: 10 edit-gambar AI Rara (flux2pro, fluxkontext, gemini-flash,
// jadianime, jadigta, jadihijab, jadihitam, mewarnai, nanobanana, nanobananav2):
// reply foto + prompt/teks -> foto hasil edit.
// Backend asli (api.ikyyxd.my.id) mati dari VPS (diprobe 2026-11-29: edit
// gemini-flash/flux2pro/mewarnai 500/403 upstream, gptimage "limit/error").
// Di sini: Pollinations image img2img (?image=), terverifikasi live dari VPS
// (HTTP 200 image/jpeg). Foto reply di-upload dulu ke catbox.moe (keyless).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))
const getSock = (ctx) => ctx?.sock || ctx?.conn?.sock || ctx?.conn || null
const chatOf = (m) => m.chat || m.key?.remoteJid

async function fetchBuf (url, timeout = 60000) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status >= 400) throw new Error('HTTP ' + r.status)
  return Buffer.from(r.data)
}

async function uploadCatbox (buf, filename = 'foto.jpg') {
  const fd = new FormData()
  fd.append('reqtype', 'fileupload')
  fd.append('fileToUpload', new Blob([buf], { type: 'image/jpeg' }), filename)
  const r = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: fd, signal: AbortSignal.timeout(60000) })
  const u = String(await r.text()).trim()
  if (!r.ok || !/^https?:\/\//.test(u)) throw new Error('upload gambar gagal')
  return u
}

async function quotedImageUrl (m, text) {
  const um = String(text || '').match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp)/i)
  if (um) return um[0]
  const q = m.quoted
  if (q && typeof q.download === 'function') {
    const b = await q.download()
    if (b && b.length > 1000) return uploadCatbox(Buffer.from(b))
  }
  if (typeof m.download === 'function') {
    const b = await m.download()
    if (b && b.length > 1000) return uploadCatbox(Buffer.from(b))
  }
  return null
}

async function pollImage (prompt, imageUrl) {
  const u = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(String(prompt).slice(0, 800))
  const p = new URLSearchParams({ model: 'flux', width: '1024', height: '1024', nologo: 'true', seed: String(Math.floor(Math.random() * 1000000)) })
  if (imageUrl) p.set('image', imageUrl)
  // Free tier Pollinations: 1 gambar / 45 detik per IP server (dipakai semua
  // worker) — 402/429 di-retry dengan backoff 10/20/45 detik.
  const delays = [10000, 20000, 45000]
  let last = null
  for (let i = 0; i < 4; i++) {
    try {
      const r = await axios.get(u + '?' + p.toString(), { responseType: 'arraybuffer', timeout: 120000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200 && r.data && r.data.length > 5000) return Buffer.from(r.data)
      last = new Error('gambar gagal (HTTP ' + r.status + ')')
      if (r.status !== 402 && r.status !== 429) break
    } catch (e) { last = e }
    if (i < 3) await new Promise((r) => setTimeout(r, delays[i]))
  }
  throw last || new Error('gambar gagal')
}

// prompt edit per command; {q} = prompt user, {img} tidak dipakai di string.
const EDITS = {
  flux2pro: { label: 'Flux 2 Pro', needPrompt: true, build: (q) => q + ' — ultra detailed, professional photography, sharp, high quality', example: '.flux2pro (reply foto) kucing di luar angkasa' },
  fluxkontext: { label: 'Flux Kontext', needPrompt: true, build: (q) => q, example: '.fluxkontext (reply foto) ganti latar jadi pantai senja' },
  'gemini-flash': { label: 'Gemini Flash', needPrompt: true, build: (q) => q, example: '.gemini-flash (reply foto) buat versi kartun' },
  jadianime: { label: 'Jadi Anime', needPrompt: false, build: () => 'Turn this photo into anime style, vibrant colors, clean line art, keep the same person, pose and composition', example: '.jadianime (reply foto)' },
  jadigta: { label: 'Jadi GTA', needPrompt: false, build: () => 'Turn this photo into GTA game loading-screen art style, bold outlines, cel shading, dramatic lighting, keep the same person and pose', example: '.jadigta (reply foto)' },
  jadihijab: { label: 'Jadi Hijab', needPrompt: false, build: () => 'Add an elegant hijab to the person in this photo, natural fabric and color matching the outfit, keep the face, pose and background unchanged', example: '.jadihijab (reply foto)' },
  jadihitam: { label: 'Jadi Hitam', needPrompt: false, build: () => 'Change the skin tone of the person in this photo to a darker natural brown tone, keep facial features, pose and background unchanged', example: '.jadihitam (reply foto)' },
  mewarnai: { label: 'Mewarnai', needPrompt: false, build: () => 'Colorize this sketch or line drawing with natural, vivid colors, clean coloring inside the lines', example: '.mewarnai (reply foto sketsa)' },
  nanobanana: { label: 'Nano Banana', needPrompt: true, build: (q) => q, example: '.nanobanana (reply foto) ubah jadi lukisan cat air' },
  nanobananav2: { label: 'Nano Banana v2', needPrompt: true, build: (q) => q + ' — high detail, natural lighting', example: '.nanobananav2 (reply foto) ganti baju jadi jas formal' }
}

const config = {
  name: 'flux2pro',
  alias: ['fluxkontext', 'gemini-flash', 'jadianime', 'jadigta', 'jadihijab', 'jadihitam', 'mewarnai', 'nanobanana', 'nanobananav2', 'flu', 'flux', 'gf', 'jdn', 'jdgt', 'jdh', 'jdht', 'mew', 'nan', 'nano'],
  category: 'ai',
  description: 'Edit foto dengan AI (Flux, Gemini, anime, GTA, hijab, warnai, Nano Banana)',
  usage: '.jadianime (reply foto)'
}

async function handler (m, ctx) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'flu': 'flux2pro', 'flux': 'fluxkontext', 'gf': 'gemini-flash', 'jdgt': 'jadigta', 'jdh': 'jadihijab', 'jdht': 'jadihitam', 'jdn': 'jadianime', 'mew': 'mewarnai', 'nan': 'nanobanana', 'nano': 'nanobananav2' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { text, command, usedPrefix } = ctx
  const cmd = String(command || '').toLowerCase()
  const ed = EDITS[cmd] || EDITS.jadianime
  const prefix = usedPrefix || '.'
  const sock = getSock(ctx)
  const q = queryOf(m, text)
  if (ed.needPrompt && !q) {
    return m.reply(`🎨 *${ed.label}*\n\nReply foto + tulis perintah editnya.\nContoh: ${ed.example.replace(/^\./, prefix)}`)
  }
  if (!q && !m.quoted) {
    return m.reply(`🎨 *${ed.label}*\n\nReply foto yang mau diedit.\nContoh: ${ed.example.replace(/^\./, prefix)}`)
  }
  try {
    const imgUrl = await quotedImageUrl(m, text)
    if (!imgUrl) return m.reply('❌ Foto tidak ditemukan. Reply foto dulu, atau kirim link gambar (jpg/png).')
    const buf = await pollImage(ed.build(q), imgUrl)
    if (!sock) return m.reply('❌ Tidak bisa kirim gambar (sock tidak tersedia).')
    await sock.sendMessage(chatOf(m), { image: buf, caption: `🎨 *${ed.label}* — selesai` }, { quoted: m })
  } catch (e) {
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['flux2pro', 'fluxkontext', 'gemini-flash', 'jadianime', 'jadigta', 'jadihijab', 'jadihitam', 'mewarnai', 'nanobanana', 'nanobananav2', 'flu', 'flux', 'gf', 'jdgt', 'jdh', 'jdht', 'jdn', 'mew', 'nan', 'nano']
handler.help = ['flux2pro <prompt> (reply foto)', 'fluxkontext <prompt> (reply foto)', 'gemini-flash <prompt> (reply foto)', 'jadianime (reply foto)', 'jadigta (reply foto)', 'jadihijab (reply foto)', 'jadihitam (reply foto)', 'mewarnai (reply foto)', 'nanobanana <prompt> (reply foto)', 'nanobananav2 <prompt> (reply foto)']
handler.tags = ['ai']

module.exports = handler