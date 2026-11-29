// [Stage 13 Batch D 2026-11-29] Adaptasi RYO-YAMADA-MD plugins/tools/ip.js — DITULIS ULANG: sumber memakai `conn` tanpa destructure (ReferenceError) + kirim `location` (tidak ada di kontrak target); versi ini hanya membalas JSON ipwho.is sebagai teks. ipwho.is live (probe 200).
import fetch from 'node-fetch'

const handler = async (m, { text, usedPrefix, command }) => {
  if (!text) throw `*Example:* ${usedPrefix + command} 1.1.1.1`
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(text.trim())}`).then(r => r.json())
    if (!res || res.success === false) throw new Error(res?.message || 'IP tidak ditemukan')
    return m.reply(JSON.stringify(res, null, 2))
  } catch (e) {
    throw `IP ${text} tidak ditemukan!`
  }
}

handler.command = handler.help = ['ip']
handler.tags = ['tools']
handler.limit = true
handler.register = true

export default handler
