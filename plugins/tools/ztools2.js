// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ztools2.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ztools2.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ztools2.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/ztools2.js): varian-z dari tools ZelAPI
// (QR, morse, kurs, shortlink, ephoto, whatanime, gist/pastebin, img2prompt).
// Referensi butuh key zelapi (zelapi.eu.cc) yang tidak dimiliki bot — implementasi
// ini ditulis dari nol memakai endpoint publik/lokal sebagai gantinya:
// QR lokal (qrcode), decode QR via api.qrserver.com, morse lokal, kurs via
// Frankfurter (ECB), shortlink via is.gd + TinyURL, gist/pastebin via fetch
// publik, whatanime via trace.moe. DIKELUARKAN: zepho (efek ephoto360 butuh
// key/scrape berbayar) dan zimg2prompt (butuh vision AI key).
const QRCode = require('qrcode')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const TIMEOUT = 30000

const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.', ' ': '/' }

const config = {
  name: 'ztools2',
  alias: ['zqr', 'zqr2text', 'zreadqr', 'ztext2qr', 'zmorse', 'zkurs', 'zshortlink', 'ztinyurl', 'zpastebin', 'zgist', 'zwhatanime', 'zto', 'zqr2', 'zre', 'zte', 'zsh', 'zti', 'zpa', 'zwh'],
  category: 'tools',
  description: 'Z-Tools 2 — QR, morse, kurs, shortlink, gist/pastebin, whatanime (endpoint publik)',
  usage: '.ztools2 | .zqr <teks> | .zmorse <teks> | .zkurs <jumlah USD> | .zshortlink <url>'
}

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || TIMEOUT) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}
async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(TIMEOUT) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}
function quotedImage(m) {
  const q = m.quoted
  if (!q) return null
  if (q.buffer) return q.buffer
  if (q.url) return q.url
  return null
}

async function qrGen(text, m, sock) {
  if (!text) { await m.reply('Contoh: .zqr <teks/url>'); return }
  const png = await QRCode.toBuffer(text, { width: 512, margin: 2 })
  await sock.sendMessage(m.chat, { image: png, caption: 'QR: ' + text.slice(0, 200) }, { quoted: m })
}
async function qrRead(arg, m) {
  const img = quotedImage(m)
  const urlArg = (arg || '').trim()
  try {
    let data
    if (img && Buffer.isBuffer(img)) {
      const fd = new FormData()
      fd.append('file', new Blob([img], { type: 'image/png' }), 'qr.png')
      const res = await fetch('https://api.qrserver.com/v1/read-qr-code/', { method: 'POST', body: fd, signal: AbortSignal.timeout(TIMEOUT) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      data = await res.json()
    } else if (urlArg && /^https?:\/\//i.test(urlArg)) {
      data = await fetchJson('https://api.qrserver.com/v1/read-qr-code/?fileurl=' + encodeURIComponent(urlArg))
    } else if (typeof img === 'string') {
      data = await fetchJson('https://api.qrserver.com/v1/read-qr-code/?fileurl=' + encodeURIComponent(img))
    } else {
      await m.reply('Contoh: .zreadqr <url gambar QR> atau reply gambar QR lalu ketik .zreadqr')
      return
    }
    const found = (Array.isArray(data) ? data : []).map((d) => d?.symbol?.[0]?.data).filter(Boolean)
    await m.reply(found.length ? 'Isi QR:\n' + found.join('\n') : 'Tidak ada QR code yang terbaca di gambar itu.')
  } catch (e) { await m.reply('❌ Gagal baca QR: ' + String(e?.message || e).slice(0, 150)) }
}
function morse(text) {
  if (!text) return 'Contoh: .zmorse <teks> (huruf A-Z, angka, spasi)'
  return text.toUpperCase().split('').map((c) => MORSE[c] || '').filter(Boolean).join(' ')
}
async function kurs(arg) {
  const n = parseFloat(String(arg || '').replace(',', '.'))
  if (!n || n <= 0) { return 'Contoh: .zkurs <jumlah USD>\nContoh: .zkurs 10 → nilai dalam Rupiah.' }
  const data = await fetchJson('https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR')
  const rate = data?.rates?.IDR
  if (!rate) throw new Error('kurs tidak tersedia')
  return `${n} USD = Rp${Math.round(n * rate).toLocaleString('id-ID')} (kurs USD/IDR ${Number(rate).toLocaleString('id-ID')}, sumber ECB via Frankfurter)`
}
async function shortlink(arg, tiny = false) {
  if (!arg || !/^https?:\/\//i.test(arg)) return 'Contoh: .' + (tiny ? 'ztinyurl' : 'zshortlink') + ' <url lengkap>'
  if (tiny) {
    const out = await fetchText('https://tinyurl.com/api-create.php?url=' + encodeURIComponent(arg))
    if (!/^https?:\/\//i.test(out.trim())) throw new Error('TinyURL tidak mengembalikan link')
    return out.trim()
  }
  const out = await fetchText('https://is.gd/create.php?format=simple&url=' + encodeURIComponent(arg))
  if (!/^https?:\/\//i.test(out.trim())) throw new Error('is.gd tidak mengembalikan link: ' + out.slice(0, 100))
  return out.trim()
}
async function pastebin(arg) {
  const m = String(arg || '').trim().match(/(?:pastebin\.com\/)?([A-Za-z0-9]{8})$/)
  if (!m) return 'Contoh: .zpastebin <id atau link pastebin.com>'
  const raw = await fetchText('https://pastebin.com/raw/' + m[1])
  if (!raw.trim()) return 'Paste kosong / tidak ditemukan.'
  return raw.slice(0, 3500) + (raw.length > 3500 ? '\n…(dipotong)' : '')
}
async function gist(arg) {
  const m = String(arg || '').trim().match(/gist\.github\.com\/[^/]+\/([a-f0-9]+)/i) || String(arg || '').trim().match(/^([a-f0-9]{20,})$/)
  if (!m) return 'Contoh: .zgist <link gist.github.com>'
  const data = await fetchJson('https://api.github.com/gists/' + m[1])
  const files = Object.values(data.files || {})
  if (!files.length) return 'Gist tidak punya file.'
  const first = files[0]
  const content = first.content || ''
  return `Gist: ${data.description || '(tanpa deskripsi)'}\nFile: ${first.filename}\n\n${content.slice(0, 3000)}${content.length > 3000 ? '\n…(dipotong)' : ''}`
}
async function whatanime(arg, m) {
  const img = quotedImage(m)
  const urlArg = (arg || '').trim()
  if (!img && !/^https?:\/\//i.test(urlArg)) {
    await m.reply('Contoh: .zwhatanime <url gambar anime> atau reply gambar lalu ketik .zwhatanime')
    return
  }
  try {
    let data
    if (urlArg && /^https?:\/\//i.test(urlArg)) {
      data = await fetchJson('https://api.trace.moe/search?url=' + encodeURIComponent(urlArg) + '&cutBorders=1')
    } else {
      const buf = Buffer.isBuffer(img) ? img : Buffer.from(await (await fetch(img, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(TIMEOUT) })).arrayBuffer())
      const fd = new FormData()
      fd.append('image', new Blob([buf], { type: 'image/jpeg' }), 'shot.jpg')
      const res = await fetch('https://api.trace.moe/search?cutBorders=1', { method: 'POST', body: fd, signal: AbortSignal.timeout(60000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      data = await res.json()
    }
    const best = (data?.result || [])[0]
    if (!best) { await m.reply('Tidak ada kecocokan anime yang ditemukan.'); return }
    await m.reply(`Anime: ${best.filename || '?'}\nEpisode: ${best.episode ?? '-'}\nKemiripan: ${(best.similarity * 100).toFixed(1)}%\nWaktu: ${Math.floor(best.from / 60)}:${String(Math.floor(best.from % 60)).padStart(2, '0')}${best.video ? '\nCuplikan: ' + best.video : ''}${best.image ? '\nGambar: ' + best.image : ''}`)
  } catch (e) { await m.reply('❌ Gagal whatanime: ' + String(e?.message || e).slice(0, 150)) }
}

const MENU = 'Z-TOOLS 2\n\n'
  + '.zqr/.ztext2qr <teks> — buat QR code\n'
  + '.zreadqr/.zqr2text <url gambar>|reply gambar — baca QR\n'
  + '.zmorse <teks> — teks ke kode Morse\n'
  + '.zkurs <jumlah USD> — konversi USD ke IDR\n'
  + '.zshortlink <url> — pendekkan link (is.gd)\n'
  + '.ztinyurl <url> — pendekkan link (TinyURL)\n'
  + '.zpastebin <id/link> — ambil isi Pastebin\n'
  + '.zgist <link gist> — ambil isi Gist GitHub\n'
  + '.zwhatanime <url gambar>|reply gambar — cari judul anime dari screenshot'

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'zpa': 'zpastebin', 'zqr2': 'zqr2text', 'zre': 'zreadqr', 'zsh': 'zshortlink', 'zte': 'ztext2qr', 'zti': 'ztinyurl', 'zto': 'ztools2', 'zwh': 'zwhatanime' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    switch (command) {
      case 'ztools2': await m.reply(MENU); return
      case 'zqr': case 'ztext2qr': await qrGen(arg, m, sock); return
      case 'zqr2text': case 'zreadqr': await qrRead(arg, m); return
      case 'zmorse': await m.reply(morse(arg)); return
      case 'zkurs': await m.reply(await kurs(arg)); return
      case 'zshortlink': await m.reply(await shortlink(arg, false)); return
      case 'ztinyurl': await m.reply(await shortlink(arg, true)); return
      case 'zpastebin': await m.reply(await pastebin(arg)); return
      case 'zgist': await m.reply(await gist(arg)); return
      case 'zwhatanime': await whatanime(arg, m); return
      default: await m.reply(MENU)
    }
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['ztools2', 'zqr <teks>', 'zmorse <teks>', 'zkurs <jumlah USD>', 'zshortlink <url>']
handler.tags = ['tools']

module.exports = handler