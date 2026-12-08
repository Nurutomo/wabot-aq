// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-imgmotion.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-imgmotion.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-imgmotion.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/imgmotion.js): gabung foto + video jadi
// motion image (foto bergerak) native WhatsApp. Implementasi ini ditulis dari
// nol: membangun file Motion Photo standar (JPEG + segmen XMP GCamera MicroVideo
// + MP4 ditempel di akhir) secara lokal dari dua URL (atau reply foto + URL video).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const config = {
  name: 'imgmotion',
  alias: ['motionimage', 'photomotion', 'imgm', 'moti', 'phn'],
  category: 'tools',
  description: 'Gabung foto + video jadi motion image (foto bergerak) WhatsApp',
  usage: '.imgmotion <url foto> <url video>  atau  .imgmotion <url video> (reply foto)'
}

function buildMotionPhoto(jpeg, mp4) {
  if (jpeg[0] !== 0xFF || jpeg[1] !== 0xD8) throw new Error('file foto bukan JPEG')
  if (!mp4.subarray(0, 256).includes(Buffer.from('ftyp'))) throw new Error('file video bukan MP4')
  const xmp = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:GCamera="http://ns.google.com/photos/1.0/camera/"><GCamera:MicroVideoVersion>1</GCamera:MicroVideoVersion><GCamera:MicroVideo>1</GCamera:MicroVideo><GCamera:MicroVideoOffset>${jpeg.length}</GCamera:MicroVideoOffset></rdf:Description></rdf:RDF></x:xmpmeta>`
  const xmpBuf = Buffer.from(xmp, 'utf8')
  const app1 = Buffer.alloc(4 + 29 + xmpBuf.length)
  app1[0] = 0xFF; app1[1] = 0xE1
  app1.writeUInt16BE(2 + 29 + xmpBuf.length, 2)
  app1.write('http://ns.adobe.com/xap/1.0/\0', 4, 'ascii')
  xmpBuf.copy(app1, 4 + 29)
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2), mp4])
}
async function fetchBuf(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) })
  if (!res.ok) throw new Error(`unduh HTTP ${res.status}: ${url.slice(0, 80)}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length < 500) throw new Error('file terlalu kecil: ' + url.slice(0, 80))
  return buf
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const urls = arg.split(/\s+/).filter((s) => /^https?:\/\//i.test(s))
  try {
    let jpegBuf = null; let mp4Url = null
    if (m.quoted?.buffer && Buffer.isBuffer(m.quoted.buffer)) jpegBuf = m.quoted.buffer
    else if (m.quoted?.url) jpegBuf = await fetchBuf(m.quoted.url)
    if (urls.length >= 2) { jpegBuf = jpegBuf || await fetchBuf(urls[0]); mp4Url = urls[1] }
    else if (urls.length === 1 && jpegBuf) mp4Url = urls[0]
    else if (urls.length === 1 && !jpegBuf) {
      await m.reply('Butuh foto DAN video.\nContoh: .imgmotion <url foto> <url video>\nAtau: reply foto lalu ketik .imgmotion <url video>')
      return
    } else {
      await m.reply('Contoh: .imgmotion <url foto> <url video>\nAtau: reply foto lalu ketik .imgmotion <url video>')
      return
    }
    const mp4Buf = await fetchBuf(mp4Url)
    const out = buildMotionPhoto(jpegBuf, mp4Buf)
    await sock.sendMessage(m.chat, { image: out, caption: 'Motion photo — buka foto ini, video pendek akan ikut bergerak.', mimetype: 'image/jpeg' }, { quoted: m })
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['imgmotion <url foto> <url video>', 'imgmotion <url video> (reply foto)']
handler.tags = ['tools']

module.exports = handler