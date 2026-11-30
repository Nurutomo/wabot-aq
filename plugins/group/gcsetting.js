// Adaptasi dari xorizn-bot (ISC) — src/plugins/group/gcsetting.js — 2026-11-28.
// Perubahan: format modul sumber {name, command, run} -> kontrak target;
// helper panel() sumber diganti teks biasa; pemanggilan lewat socket Baileys
// mentah (conn.sock) karena LegacyClient target tidak menyediakan
// groupToggleEphemeral/groupSettingUpdate/groupMemberAddMode — ketiganya ada
// di Baileys 7 (node_modules/baileys/lib/Socket/groups.js).
// Perbaikan bug sumber: peta EPHEMERAL sumber memetakan '1h' -> 86400 (24 jam);
// di sini '1h' = 3600 detik dan alias 1d/7d/90d ditambahkan dengan nilai benar.
// Tidak bentrok dengan plugins/group/_ephemeral.js (itu hanya mengumumkan
// perubahan pesan sementara) dan Grup-seting.js (buka/tutup kirim pesan,
// bukan kunci info).
const EPHEMERAL = { off: 0, '24j': 86400, '1d': 86400, '1h': 3600, '7h': 604800, '7d': 604800, '90h': 7776000, '90d': 7776000 }
const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, command, args, usedPrefix }) => {
  const _ALIASMAP = { 'pesa': 'pesansementara', 'ku': 'kunciinfo', 'ad': 'addmode' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = rawSock(conn)
  const cmd = String(command).toLowerCase()
  const v = (args[0] || '').toLowerCase()

  if (cmd === 'pesansementara') {
    if (!(v in EPHEMERAL)) {
      throw (
        '📖 *PILIHAN*\n' +
        `${usedPrefix}pesansementara 24j  → hilang 24 jam\n` +
        `${usedPrefix}pesansementara 7h  → hilang 7 hari\n` +
        `${usedPrefix}pesansementara 90h  → hilang 90 hari\n` +
        `${usedPrefix}pesansementara off  → matikan`
      )
    }
    if (typeof sock.groupToggleEphemeral !== 'function') throw 'groupToggleEphemeral tidak tersedia di koneksi ini.'
    await sock.groupToggleEphemeral(m.chat, EPHEMERAL[v])
    return m.reply(v === 'off' ? 'Pesan sementara dimatikan.' : `Pesan sementara aktif: pesan baru hilang setelah ${v === '24j' || v === '1d' ? '24 jam' : v === '1h' ? '1 jam' : v.startsWith('7') ? '7 hari' : '90 hari'}.`)
  }

  if (cmd === 'kunciinfo') {
    if (!['on', 'off'].includes(v)) {
      throw (
        `${usedPrefix}kunciinfo on  → hanya admin yang boleh ubah nama, foto, & deskripsi grup\n` +
        `${usedPrefix}kunciinfo off → semua member boleh`
      )
    }
    if (typeof sock.groupSettingUpdate !== 'function') throw 'groupSettingUpdate tidak tersedia di koneksi ini.'
    await sock.groupSettingUpdate(m.chat, v === 'on' ? 'locked' : 'unlocked')
    return m.reply(v === 'on' ? '🔒 Info grup dikunci: hanya admin yang bisa mengubah nama, foto, dan deskripsi.' : '🔓 Info grup dibuka: semua member boleh mengubahnya.')
  }

  // addmode
  const mode = { admin: 'admin_add', semua: 'all_member_add', all: 'all_member_add', member: 'all_member_add' }[v]
  if (!mode) {
    throw (
      `${usedPrefix}addmode admin  → hanya admin yang bisa menambah member\n` +
      `${usedPrefix}addmode semua → semua member bisa menambah`
    )
  }
  if (typeof sock.groupMemberAddMode !== 'function') throw 'groupMemberAddMode tidak tersedia di koneksi ini.'
  await sock.groupMemberAddMode(m.chat, mode)
  return m.reply(mode === 'admin_add' ? 'Sekarang hanya admin yang bisa menambah member.' : 'Sekarang semua member bisa menambah member.')
}
handler.help = ['pesansementara 24j|7h|90h|off', 'kunciinfo on|off', 'addmode admin|semua']
handler.tags = ['group']
handler.command = /^(pesansementara|kunciinfo|addmode|pesa|ku|ad)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true

module.exports = handler
