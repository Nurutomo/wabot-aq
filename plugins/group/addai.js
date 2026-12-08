// Adaptasi dari xorizn-bot (ISC) — src/plugins/group/addai.js — 2026-11-28.
// Perubahan: format modul sumber {name, command, run} -> kontrak target;
// penambahan peserta memakai socket Baileys mentah (conn.sock)
// .groupParticipantsUpdate karena LegacyClient target tidak menyediakannya.
// Perbaikan: sumber membalas seluruh stack trace error ke chat; di sini
// error hanya dicatat ke konsol dan dibalas pesan singkat yang aman.
// JID '867051314767696@bot' adalah Meta AI resmi WhatsApp (sesuai sumber).
const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn }) => {
  if (!m.chat.endsWith('@g.us')) throw 'Command ini hanya untuk grup.'
  const sock = rawSock(conn)
  try {
    let res
    if (sock && typeof sock.groupParticipantsUpdate === 'function') {
      res = await sock.groupParticipantsUpdate(m.chat, ['867051314767696@bot'], 'add')
    } else if (conn && typeof conn.groupParticipantsUpdate === 'function') {
      res = await conn.groupParticipantsUpdate(m.chat, ['867051314767696@bot'], 'add')
    } else {
      throw new Error('groupParticipantsUpdate tidak tersedia di koneksi ini')
    }
    const status = res && res[0] ? String(res[0].status || '') : ''
    if (status && status !== '200') throw new Error('Meta AI tidak bisa ditambahkan (status ' + status + ')')
    m.reply('Sukses add Meta AI ke grup ✅')
  } catch (e) {
    console.error('[ADDAI]', e.message)
    throw 'Gagal add Meta AI ke grup. Pastikan bot adalah admin dan Meta AI tersedia di wilayah ini.'
  }
}
handler.help = ['addai']
handler.tags = ['group']
handler.command = /^(addai)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true

module.exports = handler
