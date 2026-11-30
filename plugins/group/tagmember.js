// Adaptasi dari xorizn-bot (ISC) — src/engine/aurora/plugins/group/tagmember.js — 2026-11-28.
// Perubahan: format config+handler sumber -> kontrak target; helper LID
// (getParticipantJid) diganti normalisasi JID lokal; daftar peserta diambil
// dari participants/groupMetadata yang disediakan handler.js; alias 'member'
// (tunggal) TIDAK dibawa karena sudah dipakai plugins/group/demote.js dan
// odemote.js sebagai alias demote; hanya 'tagmember' dan 'members'.
const numOf = (jid) => String(jid || '').split('@')[0].split(':')[0]
const isAdminEntry = (p) => Boolean(p.admin || p.isAdmin || p.isSuperAdmin)

let handler = async (m, { conn, args, participants, groupMetadata }) => {
  const text = (args.join(' ') || '').trim() || 'Halo para member!'
  const me = numOf(conn && conn.user && conn.user.jid)
  const sender = numOf(m.sender)

  let parts = (participants && participants.length ? participants : [])
  if (!parts.length && groupMetadata && groupMetadata.participants) parts = groupMetadata.participants
  if (!parts.length) {
    try {
      const meta = await conn.groupMetadata(m.chat)
      parts = (meta && meta.participants) || []
    } catch (e) {
      throw 'Gagal membaca daftar member grup.'
    }
  }

  const members = parts
    .filter((p) => !isAdminEntry(p))
    .map((p) => p.jid || p.id)
    .filter((jid) => jid && numOf(jid) !== me && numOf(jid) !== sender)
  if (!members.length) throw '❌ *INFO*\n\nTidak ada member biasa (non-admin) untuk di-tag.'

  const memberList = members.map((jid) => `> @${numOf(jid)}`).join('\n')
  const message =
    '╔═══════════════════╗\n' +
    '*_-- 🌟 Panggilan Member --_*\n' +
    '╠═══════════════════╣\n\n' +
    `📢 *Pesan:* ${text}\n` +
    `👤 *Oleh:* @${sender}\n\n` +
    `\`\`\`━━━ ${members.length} MEMBER ━━━\`\`\`\n` +
    `${memberList}\n\n` +
    '╚═══════════════════╝\n' +
    '> "Kalian adalah bintang di hatiku!"'
  m.reply(message, m.chat, { mentions: [...members, m.sender] })
}
handler.help = ['tagmember <pesan>', 'members <pesan>']
handler.tags = ['group']
handler.command = /^(tagmember|members|tag|memb)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true
handler.cooldown = 30000

module.exports = handler
