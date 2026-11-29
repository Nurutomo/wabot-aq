// Diadaptasi dari games-wabot (GPL-3.0-or-later) — plugins/random_cat.js
// Host cataas.com diverifikasi hidup 2026-11-29 (GET /cat → 200 image/png).
// Perbedaan dari sumber: cek res.ok + timeout 15 detik, pesan error jelas.
let fetch = require('node-fetch')

let handler = async (m, { conn }) => {
  let res = await fetch('https://cataas.com/cat', { timeout: 15000 })
  if (!res.ok) throw `cataas.com error ${res.status}`
  let img = await res.buffer()
  await conn.sendFile(m.chat, img, 'cat.jpg', '©Chatbot', m)
}
handler.help = ['cat']
handler.tags = ['random']
handler.command = /^cat$/i

module.exports = handler
