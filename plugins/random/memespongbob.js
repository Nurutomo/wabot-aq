// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
/* Diadaptasi untuk wabot-aq (Stage 10 Batch B): lihat implementation-stage10-batchB.md. */
// Alias spongebob dihapus: sudah dipakai plugins/tools/mock.js.
const anu = 'https://raw.githubusercontent.com/zxrow/Asupan/refs/heads/main/gabut/memespongbob.json'

let cache = []
let lastFetch = 0
const TTL = 5 * 60 * 1000

async function getMemes() {
  const now = Date.now()
  if (cache.length && now - lastFetch < TTL) return cache

  const res = await fetch(anu)
  const json = await res.json()
  if (!Array.isArray(json)) return []

  cache = json
  lastFetch = now
  return cache
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}

let handler = async (m, { conn }) => {
  const data = await getMemes()
  if (!data.length) return

  const item = pickRandom(data)
  const url = typeof item === 'string' ? item : item.url
  if (!url) return

  await conn.sendFile(m.chat, url, 'meme.jpg', '✨ nih kak', m)
}

handler.help = ['memespongbob']
handler.tags = ['random']
handler.command = /^(memespongbob|mms)$/i

module.exports = handler