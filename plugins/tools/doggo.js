// Migrated from plugins-foreign/rara-rewrite/rara-otherA-doggo.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-doggo.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-doggo.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/misc/doggo.js): kirim satu foto anjing acak dari
// https://dog.ceo/api/breeds/image/random (API publik tanpa key). Implementasi ini
// ditulis dari nol: ambil JSON, unduh gambar sebagai buffer, validasi content-type
// (tolak text/html), kirim sebagai image.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const COMMANDS = ['doggo', 'anjing']

const config = {
  name: 'doggo',
  alias: ['anjing'],
  category: 'misc',
  description: 'Foto anjing acak (dog.ceo)',
  usage: 'doggo'
}

const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }

async function fetchImageBuffer(url) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer', timeout: 60000, maxContentLength: 20 * 1024 * 1024,
    headers: { 'User-Agent': UA }, validateStatus: () => true
  })
  if (res.status >= 400) throw new Error(`unduh gambar HTTP ${res.status}`)
  const type = String(res.headers?.['content-type'] || '')
  if (!type.startsWith('image/')) throw new Error('server mengembalikan bukan gambar')
  const buf = Buffer.from(res.data || [])
  if (buf.length < 1000) throw new Error('gambar terlalu kecil / tidak valid')
  return buf
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  try {
    await react(m, '🕒')
    const res = await axios.get('https://dog.ceo/api/breeds/image/random', {
      timeout: 30000, headers: { 'User-Agent': UA }, validateStatus: () => true
    })
    const url = res.data?.message
    if (res.status !== 200 || res.data?.status !== 'success' || typeof url !== 'string' || !/^https?:\/\//.test(url)) {
      throw new Error('API dog.ceo tidak mengembalikan gambar')
    }
    const buf = await fetchImageBuffer(url)
    const breed = url.split('/breeds/')[1]?.split('/')[0]?.replace(/-/g, ' ') || 'anjing'
    await sock.sendMessage(m.chat, { image: buf, caption: `🐶 Woof! — ${breed}` }, { quoted: m })
    await react(m, '🐣')
  } catch (e) {
    await react(m, '❌')
    await m.reply(`❌ Gagal ambil foto anjing: ${e?.message || e}`)
  }
}

handler.command = COMMANDS
handler.help = ['doggo']
handler.tags = ['misc']

module.exports = handler