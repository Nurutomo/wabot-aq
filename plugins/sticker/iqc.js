// Adaptasi dari ShiraoriBOT-V3 plugins/iqc.js untuk wabot-aq v2.7.0
// (Baileys 7) — Stage 8 Batch C (2026-11-29).
// Buat gambar fake quoted WhatsApp message (iPhone style).
// Perubahan:
// - `global.namabot` / `global.wm` tidak ada di target → caption memakai
//   nama bot target ('wabot-aq').
// - Tarian loading-message sumber (kirim loading, lalu hapus via
//   `{ delete: sent.key }` + edit saat error) disederhanakan: reaksi ⏳/✅/❌
//   lewat raw socket (pola plugins/group/upswgc.js), karena wrapper
//   LegacyClient target tidak mengekspos edit/delete message. Gambar tetap
//   dikirim lewat raw socket.
// - `res.arrayBuffer()` (node-fetch v3) diganti `res.buffer()` (target
//   memakai node-fetch v2.6.1); timeout 15 detik dipertahankan.
// - Validasi content-type dipertahankan: bila API mengembalikan JSON error,
//   pesannya diteruskan ke user.
// Tanpa API key. Endpoint: https://api.azbry.com/api/maker/iqc?text=...
// (liveness 2026-11-29: HTTP 200, image/png 45 KB untuk ?text=tes).
// Cek konflik 2026-11-29: `iqc` BEBAS di plugins/ + plugins-foreign/.
'use strict'

const fetch = require('node-fetch')

const API_BASE = 'https://api.azbry.com/api/maker/iqc'

let handler = async (m, { conn, text }) => {
  if (!text) return m.reply(
    `📌 *Cara Pakai:*\n.iqc <teks pesan>\n\n` +
    `*Contoh:*\n.iqc Halo, ini pesan penting`
  )

  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }

  await react('⏳')

  // Build URL — encode teks agar aman
  const url = `${API_BASE}?text=${encodeURIComponent(text.trim())}`

  let res
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      timeout: 15000
    })
  } catch (e) {
    await react('❌')
    return m.reply(`❌ Gagal generate IQC. API tidak merespons: ${e.message}`)
  }

  if (!res.ok) {
    await react('❌')
    return m.reply(`❌ Gagal generate IQC. API error: ${res.status} ${res.statusText}`)
  }

  const contentType = res.headers.get('content-type') || ''

  // Pastikan response adalah gambar
  if (!contentType.startsWith('image/')) {
    // Mungkin API return JSON error
    const body = await res.text()
    let msg = 'Gagal generate IQC.'
    try {
      const json = JSON.parse(body)
      msg = json.message || json.error || msg
    } catch (_) {}
    await react('❌')
    return m.reply(`❌ ${msg}`)
  }

  const imgBuf = await res.buffer()
  const mime = contentType.split(';')[0].trim() // 'image/png' atau 'image/jpeg'

  await sock.sendMessage(m.chat, {
    image: imgBuf,
    caption: `💬 *IQC Generator*\n📝 _${text.trim()}_\n\n_wabot-aq_`,
    mimetype: mime,
  }, { quoted: m })
  await react('✅')
}

handler.help = ['iqc <teks>']
handler.tags = ['sticker']
handler.command = /^iqc$/i
handler.owner = false
handler.limit = 2
handler.register = false

module.exports = handler
