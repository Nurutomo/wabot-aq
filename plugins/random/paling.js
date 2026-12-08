// Adaptasi dari games-wabot plugins/paling.js (2022) untuk wabot-aq v2.7.0
// (Baileys 7) — Stage 8 Batch C (2026-11-29).
// Perubahan: sumber memakai `participants` mentah dari konteks dan bisa
// memilih bot sendiri. Di target, daftar member diambil dari `groupMetadata`
// (pola plugins/random/siapa.js) dengan fallback `conn.groupMetadata` +
// `participants`; nomor bot dikeluarkan dari undian. Hanya bisa dipakai di
// grup (di DM tidak ada daftar member). Pola mention mengikuti
// plugins/group/tagall.js (m.reply + contextInfo.mentionedJid).
// Tanpa API, tanpa API key.
// Cek konflik 2026-11-29: `paling` BEBAS di plugins/ + plugins-foreign/.
let handler = async (m, { conn, text, participants, groupMetadata, usedPrefix }) => {
  if (!m.isGroup) return m.reply('Perintah ini hanya bisa dipakai di grup.')
  if (!text) throw `Contoh:\n${usedPrefix}paling cantik`
  let meta = groupMetadata
  if (!meta || !meta.participants) {
    try {
      meta = await conn.groupMetadata(m.chat)
    } catch (e) {
      meta = null
    }
  }
  let list = (meta && meta.participants) || participants || []
  let ids = list.map((u) => u.jid || u.id).filter(Boolean)
  let botNum = String((conn.user && conn.user.jid) || '').split('@')[0].split(':')[0]
  let others = ids.filter((id) => String(id).split('@')[0].split(':')[0] !== botNum)
  let pool = others.length ? others : ids
  if (!pool.length) return m.reply('Tidak ada member di grup ini.')
  let tagged = pool[Math.floor(Math.random() * pool.length)]
  let jawab = `Yang paling ${text} di sini adalah @${String(tagged).replace(/@.+/, '')}`.trim()
  m.reply(jawab, null, { contextInfo: { mentionedJid: [tagged] } })
}

handler.help = ['paling <teks>']
handler.tags = ['random']
handler.command = /^(paling)$/i
handler.limit = true

module.exports = handler
