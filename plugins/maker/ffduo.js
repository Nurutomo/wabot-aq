// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - global.APIs.xrina (tak ada di target) -> XRINA_BASE hardcode (URL publik, tanpa key).
// - m.react -> m.react?.().
const XRINA_BASE = 'https://apiii-xrina.my.id'

let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) throw `Contoh: ${usedPrefix + command} renz|mark`

  let [name1, name2] = text.split('|').map(v => v.trim())

  if (!name1 || !name2) throw `Contoh: ${usedPrefix + command} renzytta|mark`

  await m.react?.('🕒')

  let url = `${XRINA_BASE}/canvas/fakeffduo?name1=${encodeURIComponent(name1)}&name2=${encodeURIComponent(name2)}`

  let res = await fetch(url)
  if (!res.ok) throw `API Error: ${res.status}`

  let buffer = Buffer.from(await res.arrayBuffer())

  await conn.sendMessage(m.chat, {
    image: buffer
  }, { quoted: m })
}

handler.help = ['fakeffduo']
handler.tags = ['maker']
handler.command = /^fakeffduo$|^fkf$/i
handler.limit = false

module.exports = handler