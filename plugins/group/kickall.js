// Diadaptasi untuk wabot-aq dari xorizn-bot (src/plugins/group/kickall.js +
// src/engine/aurora/plugins/group/kickall.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: alur konfirmasi tombol sumber diganti konfirmasi teks dua langkah
// (.removeall lalu .removeall yakin, sesi 60 detik, hanya pemrakarsa yang bisa
// mengeksekusi; .removeall batal untuk membatalkan). Kick massal lewat
// sock.groupParticipantsUpdate. Hanya owner, di grup, bot harus admin.
// Admin grup tidak ikut dikeluarkan. PERINGATAN: perintah ini destruktif.
let sessions = {}

let handler = async (m, { conn, args, usedPrefix }) => {
  let sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.groupParticipantsUpdate !== 'function') throw 'Socket WhatsApp belum siap.'
  let arg = (args[0] || '').toLowerCase()
  let id = m.chat

  if (arg === 'yakin') {
    let s = sessions[id]
    if (!s) throw 'Tidak ada sesi removeall yang aktif. Ketik *' + usedPrefix + 'removeall* dulu.'
    if (s.user !== m.sender) throw 'Bukan kamu yang memulai removeall ini.'
    delete sessions[id]
    let meta = await conn.groupMetadata(id)
    let botNum = String((conn.user && conn.user.jid) || '').split('@')[0].split(':')[0]
    let targets = (meta.participants || [])
      .filter(p => {
        let jid = p.jid || p.id || ''
        let num = String(jid).split('@')[0].split(':')[0]
        return !(p.isAdmin || p.admin) && num !== botNum && jid
      })
      .map(p => p.jid || p.id)
      .filter(Boolean)
    if (!targets.length) return m.reply('Tidak ada member non-admin untuk dikeluarkan.')
    await m.reply(`🚀 Mengeluarkan ${targets.length} member...`)
    try {
      await sock.groupParticipantsUpdate(id, targets, 'remove')
      return m.reply(`✅ *REMOVE ALL BERHASIL*\nTotal: ${targets.length} member telah dikeluarkan.`)
    } catch (e) {
      throw 'Gagal mengeluarkan member: ' + ((e && e.message) || e)
    }
  }

  if (arg === 'batal') {
    if (!sessions[id]) throw 'Tidak ada sesi removeall yang aktif.'
    delete sessions[id]
    return m.reply('✅ Removeall dibatalkan.')
  }

  sessions[id] = { user: m.sender, at: Date.now() }
  let timer = setTimeout(() => { if (sessions[id] && sessions[id].user === m.sender) delete sessions[id] }, 60 * 1000)
  if (timer.unref) timer.unref()
  return m.reply(`⚠️ *REMOVE ALL*\n\nBot akan mengeluarkan SEMUA member non-admin grup ini sekaligus.\n\nKetik *${usedPrefix}removeall yakin* untuk mengeksekusi (berlaku 60 detik, hanya kamu).\nKetik *${usedPrefix}removeall batal* untuk membatalkan.`)
}
handler.help = ['removeall']
handler.tags = ['group']
handler.command = /^(removeall|remo)$/i
handler.group = true
handler.owner = true
handler.botAdmin = true

module.exports = handler
