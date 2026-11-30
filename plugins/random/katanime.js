// Adaptasi dari games-wabot plugins/Katanime.js (2022) untuk wabot-aq v2.7.0
// (Baileys 7) — Stage 8 Batch C (2026-11-29).
// Perubahan: pesan error dilempar mentah oleh sumber diganti balasan ramah
// (m.reply) agar tidak bocor ke chat sebagai stack; timeout 15 detik.
// Tanpa API key. Endpoint: https://katanime.vercel.app/api/getrandom
// (liveness 2026-11-29: HTTP 200, JSON { sukses, result: [{ indo,
// character, anime }] }).
let fetch = require('node-fetch')

let handler = async (m, { conn, text }) => {
  let res
  try {
    res = await fetch('https://katanime.vercel.app/api/getrandom?limit=1', { timeout: 15000 })
  } catch (e) {
    return m.reply('Gagal mengambil kata anime. API katanime tidak merespons, coba lagi nanti.')
  }
  if (!res.ok) return m.reply(`Gagal mengambil kata anime. API katanime merespons ${res.status}.`)
  let json
  try {
    json = await res.json()
  } catch (e) {
    return m.reply('Gagal mengambil kata anime. Respons API tidak valid.')
  }
  if (!json.result || !json.result[0]) return m.reply('Gagal mengambil kata anime. API tidak mengembalikan data.')
  let { indo, character, anime } = json.result[0]
  m.reply(`${indo}\n\n${character}\n${anime}`)
}

handler.help = ['katanime']
handler.tags = ['random']
handler.command = /^(katanime|kataanime|kt|ktn)$/i
handler.limit = false

module.exports = handler
