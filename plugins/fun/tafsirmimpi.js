// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
/* Diadaptasi untuk wabot-aq (Stage 10 Batch B): lihat implementation-stage10-batchB.md. */
const fetch = require('node-fetch')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) {
    return conn.reply(
      m.chat,
      `Example : ${usedPrefix + command} Senang`,
      m
    )
  }

  try {
    let api = `https://api-faa.my.id/faa/tafsir-mimpi?mimpi=${encodeURIComponent(text)}`
    let res = await fetch(api)
    let json = await res.json()

    if (!json.status) throw 'API error'

    let hasil = `Tafsir mimpi: *${json.mimpi}*\n\n${json.result}`

    conn.reply(m.chat, hasil, m)
  } catch (e) {
    console.error(e)
    conn.reply(m.chat, '⚠️ Gagal mengambil tafsir mimpi.', m)
  }
}

handler.help = ['mimpi2 <kata>']
handler.tags = ['fun']
handler.command = /^mimpi2$/i
handler.limit = true

module.exports = handler