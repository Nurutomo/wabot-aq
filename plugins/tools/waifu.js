let fetch = require('node-fetch')
let { execFile } = require('child_process')
let fs = require('fs')
let os = require('os')
let path = require('path')
let handler = async(m, { conn }) => {
  // React via socket Baileys mentah (pola downloader 2026-11-27)
  const react = async (emoji) => {
    try {
      const sock = (conn && conn.sock) || conn
      if (sock?.sendMessage) {
        await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
      }
    } catch {}
  }
  await react('⏳')
  try {
    let img = null
    // Sumber utama dulu, fallback ke nekos.life kalau gagal / tidak ada gambar
    for (let url of [await waifuApiUrl(), await nekosLifeUrl()]) {
      if (!url) continue
      try { img = await fetchImageAsJpeg(url); if (img) break } catch {}
    }
    if (!img) throw 'Error!'
    await conn.sendFile(m.chat, img.buffer, img.filename, 'Istri kartun', m)
    await react('✅')
  } catch (e) {
    await react('❌')
    throw e
  }
}

// Sumber tambahan 2026-11-27: waifu-api fork KorryKatti (pengganti waifu.im yang tutup 24 Okt 2026).
// API: https://waifu-api-031n.onrender.com — GET /images?IncludedTags=waifu&Page=<acak>&PageSize=1
// mengembalikan {items:[{url, tags, isNsfw}]} (SFW default). 1271 gambar waifu (dicek 2026-11-27).
// Catatan: arsip ini TIDAK punya tag megumin maupun neko (hanya 25 tag) — jadi .megumin/.neko tetap nekos.life.
// Render free tier kadang cold start lambat -> timeout 15 dtk, lalu fallback ke nekos.life.
async function waifuApiUrl() {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
    try {
      const page = 1 + Math.floor(Math.random() * 1271)
      const res = await fetch(`https://waifu-api-031n.onrender.com/images?IncludedTags=waifu&Page=${page}&PageSize=1`, { signal: controller.signal })
      if (!res.ok) return null
      const json = await res.json()
      const item = json.items && json.items[0]
      return item && item.url ? item.url : null
    } finally {
      clearTimeout(timer)
    }
  } catch { return null }
}

async function nekosLifeUrl() {
  try {
    let res = await fetch('https://nekos.life/api/v2/img/waifu')
    if (!res.ok) return null
    let json = await res.json()
    return json.url || null
  } catch { return null }
}

// Perbaikan 2026-11-28: waifu-api CDN menyajikan sebagian gambar sebagai .webp
// (mis. .../7632.webp), dan sendFile bot (lib/wa/legacy.js detectType) mengirim
// webp sebagai STIKER. Jadi: unduh gambar, kalau webp ubah ke JPEG dulu dengan
// ffmpeg, baru kirim sebagai gambar. Mengembalikan {buffer, filename} atau null.
function isWebpBuffer(buf) {
  return buf && buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP'
}

function webpToJpeg(buf) {
  return new Promise((resolve, reject) => {
    const base = path.join(os.tmpdir(), 'waifu-' + Date.now() + '-' + Math.floor(Math.random() * 1e6))
    const inp = base + '.webp'
    const out = base + '.jpg'
    fs.writeFileSync(inp, buf)
    execFile('ffmpeg', ['-y', '-i', inp, out], (err) => {
      try { fs.unlinkSync(inp) } catch {}
      if (err) { try { fs.unlinkSync(out) } catch {}; return reject(err) }
      try {
        const jpg = fs.readFileSync(out)
        fs.unlinkSync(out)
        resolve(jpg)
      } catch (e) { reject(e) }
    })
  })
}

async function fetchImageAsJpeg(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) return null
    const buf = await res.buffer()
    if (!buf || !buf.length) return null
    if (isWebpBuffer(buf)) {
      const jpg = await webpToJpeg(buf)
      return { buffer: jpg, filename: 'waifu.jpg' }
    }
    let filename = 'waifu.jpg'
    try {
      const base = decodeURIComponent(new URL(url).pathname.split('/').pop() || '')
      if (/^[\w\-.]+$/.test(base) && /\.(jpe?g|png|gif)$/i.test(base)) filename = base
    } catch {}
    return { buffer: buf, filename }
  } finally {
    clearTimeout(timer)
  }
}

handler.help = ['waifu']
handler.tags = ['internet']
handler.command = /^(waifu)$/i
//MADE IN ERPAN 1140 BERKOLABORASI DENGAN BTS
//Endpoint diganti 2026-11-27: api.waifu.pics mati (DNS ENOTFOUND) -> nekos.life (bentuk respons sama: {url})
//2026-11-27: tambah waifu-api KorryKatti sebagai sumber utama, nekos.life jadi fallback
//2026-11-28: gambar .webp dari waifu-api diubah ke JPEG dulu — kalau tidak, sendFile mengirimnya sebagai stiker
handler._fetchImageAsJpeg = fetchImageAsJpeg // hook tes saja
module.exports = handler
