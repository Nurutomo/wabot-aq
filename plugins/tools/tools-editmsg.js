// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 13 Batch A 2026-11-29] REBUILD dari RTXZY-MD plugins/tools-editmsg.js
// (lihat implementation-stage13-batchA.md).
// Alasan rebuild (bukan salin verbatim):
// - Sumber memakai q.id / q.fromMe dari m.quoted — target (lib/wa/normalize.js, smsg)
//   tidak menyediakan .id/.fromMe pada quoted; kunci pesan dikutip ada di
//   m.msg.contextInfo (stanzaId + participant).
// - Sumber memakai conn.sendMessage(chat, { text, edit: q }) 2-arg — lewat LegacyClient
//   kunci edit itu hilang (buildContent mengubahnya jadi teks kosong); edit harus
//   dikirim lewat sock mentah (conn.sock).
// Perilaku dipertahankan: hanya pesan bot sendiri yang boleh diedit (participant dikutip
// harus sama dengan JID bot); kirim teks baru sebagai edit atas pesan tersebut.
let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) throw 'masukkan teks'
  const ctx = (m.msg && m.msg.contextInfo) || {}
  const stanzaId = ctx.stanzaId
  const participant = ctx.participant || ''
  if (!m.quoted || !stanzaId) throw `reply pesan bot yang ingin diedit`
  const bare = (j) => String(j || '').split(':')[0].split('@')[0]
  const botJid = (conn && conn.user && conn.user.jid) || ''
  if (participant && botJid && bare(participant) !== bare(botJid)) throw 'itu bukan pesan dari bot'
  const key = { remoteJid: m.chat, id: stanzaId, fromMe: true }
  const raw = (conn && conn.sock) || conn
  await raw.sendMessage(m.chat, { text, edit: key })
}

handler.help = ['edit']
handler.tags = ['tools']
handler.command = /^(edit)$/i

module.exports = handler
