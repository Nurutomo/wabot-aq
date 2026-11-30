// plugins/tools/indo.js — Port richbot plugins/tools/indo.js (ISC).
// Perintah: indo. Terjemahkan teks apa pun ke Bahasa Indonesia.
// Adaptasi target:
// - ElysiaRuntime bridge (tidak ada di target) dihapus; handler CJS biasa.
// - ctx `reply` (tidak disediakan handler.js) -> m.reply.
// - Endpoint translate.googleapis.com (gtx) dipertahankan; terverifikasi
//   live dari VPS 2026-11-29 (HTTP 200 via curl/fetch).
// - PENTING: panggilan via axios ditolak server dengan HTTP 429 dari VPS
//   (diuji 2026-11-29: axios UA default maupun Mozilla sama-sama 429,
//   sementara curl dan fetch global lolos 200 pada URL yang sama).
//   Karena itu translate() memakai fetch global, bukan axios.
// - Catatan: perintah `indo` juga ada di multiscript.js (richbot) —
//   multiscript TIDAK dipasang di batch ini (alasan keamanan: eksekusi
//   kode via node:vm), jadi tidak ada bentrok.
'use strict'

const MAX_CHARS = 3000
const NAMA = {
  id: 'Indonesia', en: 'Inggris', ja: 'Jepang', ko: 'Korea', zh: 'Mandarin', 'zh-cn': 'Mandarin', ar: 'Arab',
  ms: 'Melayu', jw: 'Jawa', su: 'Sunda', es: 'Spanyol', fr: 'Prancis', de: 'Jerman', pt: 'Portugis',
  ru: 'Rusia', hi: 'Hindi', th: 'Thailand', vi: 'Vietnam', tr: 'Turki', it: 'Italia', nl: 'Belanda'
}
const nama = (code) => NAMA[String(code).toLowerCase()] || String(code).toUpperCase()

async function translate(text, to, from = 'auto') {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(from)}&tl=${encodeURIComponent(to)}&dt=t&q=${encodeURIComponent(text)}`
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  const out = (data && data[0] ? data[0] : []).map((part) => part && part[0] ? part[0] : '').join('').trim()
  if (!out) throw new Error('Hasil terjemahan kosong')
  return { text: out, from: (data && data[2]) || from, to }
}

const handler = async (m, { text, command, usedPrefix }) => {
  let input = String(text || '').trim()
  if (!input && m.quoted) input = String(m.quoted.text || '').trim()

  if (!input) {
    return m.reply(`*▢ TRANSLATE*\n\n${usedPrefix}indo <teks>  → ke Indonesia\n\nBisa juga reply pesan lalu ketik ${usedPrefix}${command}`)
  }
  if (input.length > MAX_CHARS) return m.reply(`Teks terlalu panjang (${input.length} karakter, maks ${MAX_CHARS}).`)

  try {
    const result = await translate(input, 'id')
    return m.reply(`🌐 *Terjemahan* (${nama(result.from)} → ${nama(result.to)})\n\n${result.text}`)
  } catch (e) {
    console.error('[TRANSLATE]', e && e.message ? e.message : e)
    const httpMatch = /HTTP (\d+)/.exec(String(e && e.message || ''))
    return m.reply(`Gagal menerjemahkan: ${httpMatch ? `server menolak (HTTP ${httpMatch[1]})` : (e && e.message) || 'error'}.\nCoba lagi sebentar.`)
  }
}

handler.help = ['indo <teks>']
handler.tags = ['tools']
handler.command = ['indo']
handler.limit = true

module.exports = handler
