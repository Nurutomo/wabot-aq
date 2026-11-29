// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/owner/controlgrup.js (ISC)
// untuk wabot-aq — 2026-11-29 (Stage 5 Batch B).
// Adaptasi: kontrak xorizn ({config, handler}, m.reply/m.react, m.args, global.gcMap)
//  -> handler wabot-aq (text/args dari handler, m.reply, m.quoted.download()).
//  Perbedaan penting vs sumber:
//  - Target TIDAK punya global.gcMap/.listgc, jadi target WAJIB JID grup (@g.us);
//    lookup index nomor TIDAK dibawa. Bot harus ada di grup itu (dicek via
//    conn.chats.all(), pola leavegc.js target).
//  - #ignore dipetakan ke global.db.data.chats[].isBanned (mekanisme banchat.js target).
//  - #setdesk disebut di help sumber tapi TIDAK diimplementasi di sana -> tidak diiklankan.
//  - Aksi grup lewat socket Baileys mentah (conn.sock, pola autogc.js/gcsetting.js target)
//    karena LegacyClient target tidak punya method groupLeave/groupUpdateSubject/
//    groupSettingUpdate; #setpp pakai conn.updateProfilePicture (ada di LegacyClient).
//  - m.react TIDAK ada di target -> konfirmasi via m.reply saja.
//  - #faketag memakai pola faketag.js target (conn.sendMessage + contextInfo).
//  #leave di sini sub-aksi (bukan command leave) dan rowner-only.
//  Command dipertahankan: controlgrup, controlgc, ctrlgc. Owner-only (rowner).
'use strict'

const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, text, usedPrefix }) => {
  const full = (text || '').trim()
  if (!full) {
    return m.reply(
      `🌸 *Control Grup*\n\n` +
      `╭┈┈⬡「 📖 CARA PAKAI 」\n` +
      `┃ ${usedPrefix}ctrlgc <id-grup@g.us> <aksi>\n` +
      `╰┈┈⬡\n\n` +
      `╭┈┈⬡「 ⚙️ AKSI 」\n` +
      `┃ #open | #close | #leave\n` +
      `┃ #ignore (Mute/Unmute bot di grup itu)\n` +
      `┃ #setname (reply teks)\n` +
      `┃ #setpp (reply gambar)\n` +
      `┃ #faketag nomor|tag|pesan\n` +
      `┃ bebas teks (dikirim sebagai pesan owner)\n` +
      `╰┈┈⬡\n\n` +
      `Contoh: ${usedPrefix}ctrlgc 1203xxxxx@g.us #close`
    )
  }

  const split = full.split(/\s+/)
  if (split.length < 2) return m.reply('❌ Format salah. Contoh: ' + usedPrefix + 'ctrlgc 1203xxxxx@g.us #close')
  const input = split[0]
  const action = split.slice(1).join(' ')
  if (!input.endsWith('@g.us')) {
    return m.reply('❌ Target harus JID grup (@g.us).\n> Target tidak ditemukan di daftar grup bot — pastikan bot ada di grup itu.')
  }
  const target = input

  // Bot harus ada di grup target (pola leavegc.js target).
  let inGroup = false
  try {
    const chats = conn.chats && typeof conn.chats.all === 'function' ? conn.chats.all() : []
    inGroup = chats.some(v => v && v.jid === target)
  } catch { inGroup = false }
  if (!inGroup) return m.reply('❌ Bot tidak berada dalam group itu!')

  const sock = rawSock(conn)
  const notify = (msg) => `🌸 *Notifikasi owner*\n\n${msg}`

  try {
    // ── #ignore: toggle isBanned (mekanisme banchat.js target) ──
    if (action === '#ignore') {
      if (!global.db || !global.db.data) throw new Error('database tidak tersedia')
      if (!global.db.data.chats) global.db.data.chats = {}
      const chat = global.db.data.chats[target] || (global.db.data.chats[target] = {})
      chat.isBanned = !chat.isBanned
      return m.reply(
        `✅ *STATUS IGNORE DIUBAH*\n\n` +
        `🎯 Target: ${target}\n` +
        `📢 Status: ${chat.isBanned ? 'AKTIF (Bot diam)' : 'NON-AKTIF (Bot merespon)'}`
      )
    }

    // ── #faketag nomor|tag|pesan ──
    if (action.startsWith('#faketag')) {
      const raw = action.replace('#faketag', '').trim()
      if (!raw.includes('|')) return m.reply('❌ Format faketag salah. Contoh: #faketag 62812xxx|pesan tag|pesan')
      const parts = raw.split('|')
      const nomor = (parts[0] || '').replace(/[^0-9]/g, '')
      const pesanTag = (parts[1] || '').trim()
      const pesan = parts.slice(2).join('|').trim()
      if (!/^\d{8,15}$/.test(nomor) || !pesanTag || !pesan) return m.reply('❌ Format faketag salah. Contoh: #faketag 62812xxx|pesan tag|pesan')
      const jid = nomor + '@s.whatsapp.net'
      const fakeQuoted = {
        key: { fromMe: false, participant: jid, remoteJid: target },
        message: { conversation: pesanTag }
      }
      await conn.sendMessage(target, {
        text: pesan,
        contextInfo: { mentionedJid: [jid], quotedMessage: fakeQuoted.message, participant: jid }
      }, { quoted: fakeQuoted })
      return m.reply(`✅ FAKETAG terkirim ke ${target}`)
    }

    // ── #close / #open ──
    if (action === '#close' || action === '#open') {
      if (!sock || typeof sock.groupSettingUpdate !== 'function') throw new Error('groupSettingUpdate tidak tersedia di koneksi ini')
      await sock.groupSettingUpdate(target, action === '#close' ? 'announcement' : 'not_announcement')
      await conn.sendMessage(target, notify(action === '#close' ? 'Grup ditutup oleh owner' : 'Grup dibuka kembali oleh owner'), 'conversation')
      return m.reply(`✅ ${action === '#close' ? 'Close' : 'Open'}: ${target}`)
    }

    // ── #leave ──
    if (action === '#leave') {
      if (!sock || typeof sock.groupLeave !== 'function') throw new Error('groupLeave tidak tersedia di koneksi ini')
      await conn.sendMessage(target, notify('Bot keluar dari grup ini 👋'), 'conversation')
      await new Promise(res => setTimeout(res, 1000))
      await sock.groupLeave(target)
      return m.reply(`👋 Keluar: ${target}`)
    }

    // ── #setname (reply teks) ──
    if (action.startsWith('#setname')) {
      if (!m.quoted || !m.quoted.text) return m.reply('❌ Reply teks untuk nama grup baru')
      if (!sock || typeof sock.groupUpdateSubject !== 'function') throw new Error('groupUpdateSubject tidak tersedia di koneksi ini')
      await sock.groupUpdateSubject(target, m.quoted.text.trim())
      return m.reply('✅ Nama grup diubah')
    }

    // ── #setpp (reply gambar) ──
    if (action.startsWith('#setpp')) {
      if (!m.quoted || m.quoted.mtype !== 'imageMessage') return m.reply('❌ Reply gambar untuk PP grup baru')
      const media = await m.quoted.download()
      if (!media || !media.length) return m.reply('❌ Gagal download gambar')
      await conn.updateProfilePicture(target, media)
      return m.reply('✅ PP grup diubah')
    }

    // ── Default: kirim pesan teks sebagai notifikasi owner ──
    await conn.sendMessage(target, notify(action), 'conversation')
    return m.reply(`✅ Pesan terkirim ke ${target}`)
  } catch (err) {
    console.error('[CTRLGC ERROR]', err)
    return m.reply(`❌ Gagal: ${err.message}`)
  }
}

handler.help = ['ctrlgc <id-grup@g.us> <aksi>', 'controlgrup <id-grup@g.us> <aksi>']
handler.tags = ['owner']
handler.command = /^(controlgrup|controlgc|ctrlgc|cont|cnt)$/i
handler.rowner = true

module.exports = handler
