'use strict'
/**
 * Swap admin: turunkan semua admin grup, jadikan owner bot sebagai admin.
 * Diadaptasi dari xorizn-bot (ISC)
 * src/engine/zenith/plugins/group/swapadmin.js
 * — Stage 9 Batch C (G101), 2026-11-29.
 *
 * ⚠️ PERINGATAN — perintah sangat destruktif: sekali jalan, SEMUA admin
 * grup (kecuali pembuat grup, bot, dan owner bot) diturunkan jabatannya.
 * Gate: OWNER BOT SAJA (`handler.owner = true`, dipaksakan dispatcher via
 * lib/permission.js `checkAccess`). Tidak ada konfirmasi dua langkah di
 * sumber dan tidak ditambahkan di sini — owner yang mengetik perintah ini
 * harus yakin dengan grup tujuannya.
 *
 * Perubahan dari sumber:
 * - `getParticipantJid` (zenith-lid) diganti `p.jid || p.id` (peserta sudah
 *   dinormalisasi handler.js via `legacyParticipants`); `isOwner(jid)` dari
 *   config xorizn diganti cek terhadap `global.owner` (nomor owner target).
 * - `m.react` dan `m.groupMetadata` tidak ada di `m` target: metadata
 *   diambil dari ctx `groupMetadata`, balasan mention lewat sock mentah.
 * - `sock.groupParticipantsUpdate` diganti sock mentah `(conn.sock || conn)`.
 * - `te()` (error helper xorizn) diganti pesan error biasa.
 * - Alias ganda `swapadmin` di config sumber (name + alias sama) dibersihkan.
 * Yang dilindungi (tidak diturunkan): pembuat grup (`meta.owner` /
 * `meta.subjectOwner`), peserta superadmin, bot sendiri, dan owner bot.
 */
function ownerJids() {
  const list = Array.isArray(global.owner) ? global.owner : []
  const out = []
  for (const o of list) {
    const num = String(Array.isArray(o) ? o[0] : o).replace(/[^0-9]/g, '')
    if (num) out.push(num + '@s.whatsapp.net')
  }
  return out
}

let handler = async (m, { conn, groupMetadata }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.groupParticipantsUpdate !== 'function' || typeof sock.groupMetadata !== 'function') {
    throw 'Socket WhatsApp belum siap.'
  }
  try {
    const groupMeta = groupMetadata || await sock.groupMetadata(m.chat)
    const participants = (groupMeta && groupMeta.participants) || []
    const groupCreator = (groupMeta && (groupMeta.owner || groupMeta.subjectOwner)) || null
    const botRaw = (conn.user && conn.user.jid) || (sock.user && sock.user.id) || ''
    // conn.user.jid target sudah ternormalisasi (tanpa sufiks :xx dan sudah
    // berakhiran @s.whatsapp.net); ambil nomornya dulu baru tambah sufiks,
    // kalau tidak sufiks menempel dua kali.
    const botJid = String(botRaw).split('@')[0].split(':')[0] + '@s.whatsapp.net'

    const owners = ownerJids()
    const isOwnerJid = (jid) => {
      const num = String(jid || '').split('@')[0].split(':')[0]
      return owners.some(o => o.split('@')[0] === num)
    }

    let currentAdmins = []
    let ownersInGroup = []
    for (const p of participants) {
      const jid = p.jid || p.id
      if (!jid) continue
      if (p.admin === 'admin' || p.admin === 'superadmin' || p.isAdmin) currentAdmins.push(jid)
      if (isOwnerJid(jid)) ownersInGroup.push(jid)
    }

    if (ownersInGroup.length === 0) {
      return m.reply(
        '❌ *ɢᴀɢᴀʟ ᴍᴇʟᴀᴋᴜᴋᴀɴ ꜱᴡᴀᴘ ᴀᴅᴍɪɴ*\n\n' +
        'Fitur ini tidak bisa dijalankan karena *tidak ada satupun Owner bot* ' +
        'yang terdeteksi di dalam grup ini.\n\n' +
        'Fitur ini membutuhkan minimal satu Owner bot yang berada di grup ' +
        'untuk dijadikan admin baru setelah semua admin lama diturunkan.'
      )
    }

    let toDemote = []
    for (const adminJid of currentAdmins) {
      if (adminJid === botJid) continue
      if (groupCreator && adminJid === groupCreator) continue
      const participantData = participants.find(p => (p.jid || p.id) === adminJid)
      if (participantData && (participantData.admin === 'superadmin' || participantData.isSuperAdmin)) continue
      if (ownersInGroup.includes(adminJid)) continue
      toDemote.push(adminJid)
    }

    let toPromote = []
    for (const ownerJid of ownersInGroup) {
      if (!currentAdmins.includes(ownerJid)) toPromote.push(ownerJid)
    }

    if (toDemote.length > 0) await sock.groupParticipantsUpdate(m.chat, toDemote, 'demote')
    if (toPromote.length > 0) await sock.groupParticipantsUpdate(m.chat, toPromote, 'promote')

    let replyText = '✅ *ꜱᴡᴀᴘ ᴀᴅᴍɪɴ ʙᴇʀʜᴀꜱɪʟ ᴅɪʟᴀᴋᴜᴋᴀɴ*\n\n'
    replyText += 'Sistem telah berhasil melakukan perombakan admin di grup ini. Berikut detail perubahan admin:\n\n'
    if (toDemote.length > 0) {
      replyText += '*Admin Yang Diturunkan:*\n'
      toDemote.forEach(v => { replyText += `- @${v.split('@')[0]}\n` })
      replyText += '\n'
    } else {
      replyText += '*Admin Yang Diturunkan:*\n- Tidak ada admin yang diturunkan\n\n'
    }
    replyText += '*Owner Yang Menjadi Admin:*\n'
    ownersInGroup.forEach(v => { replyText += `- @${v.split('@')[0]}\n` })
    replyText += '\nSebagai informasi: *Pembuat Grup* dan *Bot* tidak diturunkan dari jabatannya karena aturan sistem yang melindunginya.'
    return sock.sendMessage(m.chat, { text: replyText, mentions: [...toDemote, ...ownersInGroup] }, { quoted: m })
  } catch (error) {
    return m.reply('❌ Gagal melakukan swap admin: ' + ((error && error.message) || error))
  }
}
handler.help = ['swapadmin', 'tukaradmin']
handler.tags = ['group']
handler.command = /^(swapadmin|tukaradmin|sw|tuk)$/i
handler.group = true
handler.owner = true
handler.botAdmin = true
handler.cooldown = 5000

module.exports = handler
