// Diadaptasi dari games-wabot (GPL-3.0-or-later) — plugins/random_dog.js
// Host random.dog diverifikasi hidup 2026-11-29 (GET /woof.json → 200).
// Perbedaan dari sumber: cek res.ok + timeout 15 detik; nama file mengikuti
// ekstensi URL (random.dog juga mengembalikan .mp4/.webm, bukan hanya gambar),
// dan guard bila respons tidak berisi URL.
let fetch = require('node-fetch')

let handler = async (m, { conn }) => {
  let res = await fetch('https://random.dog/woof.json', { timeout: 15000 })
  if (!res.ok) throw `random.dog error ${res.status}`
  let json = await res.json()
  if (!json.url) throw 'random.dog tidak mengembalikan URL'
  let ext = (json.url.split('.').pop() || 'jpg').split('?')[0].toLowerCase()
  if (!/^(jpg|jpeg|png|gif|mp4|webm)$/.test(ext)) ext = 'jpg'
  await conn.sendFile(m.chat, json.url, 'dog.' + ext, '© Chatbot', m)
}
handler.help = ['dog']
handler.tags = ['random']
handler.command = /^dog$/i

module.exports = handler
