// Preset Alight Motion Finder — adapter paste-an user (WILLzzz Termux,
// lihat lib/alight-preset.js). Perintah: .alightpreset <link tiktok> (alias .preset).
// Beda dari .amfinder (RYO, API xrına — masih hidup) dan .amfind (lokal,
// scrape halaman): finder ini scrape langsung (caption + komentar + BALASAN
// komentar, fallback tikwm.com), tanpa API pihak ketiga.
// BUKTI live-test VPS 2026-11-29: sample https://vt.tiktok.com/ZSsfbuyVB
// -> 1 preset dari balasan komentar (presetrizzy_), ~3,2 detik.
// CATATAN: downloadUrl video TIDAK bisa diunduh dari VPS (TikTok CDN 403),
// jadi hanya ditampilkan sebagai link teks bila tidak ada preset.
const { scrape } = require('../../lib/alight-preset')

const MAX_SHOWN = 20
const TIKTOK_RE = /^https?:\/\/(www\.|vt\.|vm\.|m\.)?tiktok\.com\//i

const labelSumber = (s) => {
  const v = String(s || '').toLowerCase()
  if (v === 'caption') return 'Caption'
  if (v === 'comment') return 'Komentar'
  if (v === 'reply') return 'Balasan komentar'
  return s || '-'
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try { if (sock?.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
  }
  const raw = ((text || '') || (Array.isArray(args) ? args.join(' ') : '')).trim()
  const input = raw.split(/\s+/)[0] || ''
  if (!input) {
    return m.reply(`Masukkan link video TikTok.\n\nContoh:\n${usedPrefix}${command} https://vt.tiktok.com/ZSsfbuyVB/`)
  }
  if (!TIKTOK_RE.test(input)) {
    return m.reply(`Link bukan TikTok.\n\nContoh:\n${usedPrefix}${command} https://vt.tiktok.com/ZSsfbuyVB/`)
  }
  await react('⏳')
  let result
  try {
    result = await scrape(input)
  } catch (e) {
    await react('❌')
    return m.reply(`❌ Gagal: ${e?.message || e}`)
  }
  if (!result || result.ok === false) {
    await react('❌')
    return m.reply(`❌ Gagal: ${result?.error || 'scraper mengembalikan hasil kosong.'}`)
  }
  await react('✅')
  const links = (result.data && result.data.links) || (result.result && result.result.links) || []
  const downloadUrl = (result.data && result.data.downloadUrl) || (result.result && result.result.downloadUrl) || null
  let output = `🔍 *Preset Alight Motion*\n\nVideo: ${input}\n`
  if (!links.length) {
    output += `\nTidak ada link preset Alight Motion di video/komentar ini.`
    if (downloadUrl) output += `\n\nVideo: ${downloadUrl}\n(Coba buka di browser bila tidak bisa diputar langsung.)`
    return m.reply(output.trim())
  }
  output += `Ditemukan: *${links.length} preset*\n\n`
  for (let i = 0; i < Math.min(links.length, MAX_SHOWN); i++) {
    const p = links[i]
    output += `${i + 1}. ${p.url}\n   • Sumber: ${labelSumber(p.sourceType)}${p.author ? ` • oleh @${p.author}` : ''}\n`
  }
  if (links.length > MAX_SHOWN) output += `\n...dan ${links.length - MAX_SHOWN} preset lainnya.\n`
  return m.reply(output.trim())
}

// [Audit bentrok 2026-12-04] 'preset' milik plugins/tools/preset.js (preset link VT).
handler.help = ['alightpreset <link tiktok>']
handler.tags = ['search']
handler.command = /^alightpreset$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botAdmin = false
handler.fail = null
handler.exp = 0
handler.limit = true

module.exports = handler
