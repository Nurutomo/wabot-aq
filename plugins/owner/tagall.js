// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Adaptasi Stage 11 Batch B (2026-11-29) dari RYO-YAMADA-MD (GPL-3.0-or-later)
// untuk wabot-aq (Baileys 7 + lowdb target). Sumber: plugins/owner/tagall.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); handler.owner dibaca
// dispatcher lewat lib/permission.js (checkAccess).
// Patch lokal:
// - handler.rowner = true ditambahkan (gate owner ketat, sesuai aturan
//   batch: owner hanya 628xxxxxxxxxx);
// - m.reply(teks, null, { mentions }) SALAH: argumen ke-2 m.reply target
//   adalah chatId (lib/wa/normalize.js) -> m.reply(teks, m.chat,
//   { mentions }).
// - participants dari ctx dispatcher memakai format legacy target
//   (lib/wa/jid.js legacyParticipants: spread Baileys mentah + jid),
//   jadi u.id tetap tersedia.
let handler = async (m, { conn, text, participants, isAdmin, isOwner }) => {
    let users = participants.map(u => u.id).filter(v => v !== conn.user.jid)
    m.reply(`${text ? `${text}\n` : ''}┌─「 Tag All 」\n` + users.map(v => '│◦❒ @' + v.replace(/@.+/, '')).join`\n` + '\n└────', m.chat, {
        mentions: users
    })
}

handler.help = ['o-tagall']
handler.tags = ['owner']
handler.command = ['o-tagall', 'otag']
handler.owner = true
handler.rowner = true
handler.group = true

module.exports = handler