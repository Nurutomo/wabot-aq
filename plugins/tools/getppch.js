// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/getppch.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. sock diambil seperti plugins/owner/updatechannel.js target
// ((conn.sock || conn)); newsletterMetadata/newsletterFollow/newsletterUnfollow dipakai apa adanya.
// Perilaku dipertahankan: follow sementara bila belum follow, lalu unfollow lagi setelah ambil metadata.
// Command dipertahankan: getppch, getppchannel, ppch, ppchannel.
let handler = async (m, { conn, text, usedPrefix }) => {
  const input = (text || '').trim()
  if (!input) {
    return m.reply(
      `🌸 *ɢᴇᴛ ᴘᴘ ᴄʜᴀɴɴᴇʟ* 🌸\n\n` +
      `✨ *Cara pakai:*\n\`${usedPrefix}getppch <link/jid>\`\n\n` +
      `💫 *Contoh:*\n\`${usedPrefix}getppch https://whatsapp.com/channel/xxx\`\n\`${usedPrefix}getppch 120363xxx@newsletter\``
    )
  }
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.newsletterMetadata !== 'function') return m.reply('Socket bot tidak mendukung saluran (newsletter).')
  let jid = null
  const linkMatch = input.match(/whatsapp\.com\/channel\/([a-zA-Z0-9_-]+)/)
  if (linkMatch) {
    try {
      const info = await sock.newsletterMetadata('invite', linkMatch[1])
      jid = info && info.id ? info.id : null
    } catch (_) {}
  }
  if (!jid) {
    const jidMatch = input.match(/(\d+@newsletter)/)
    if (jidMatch) jid = jidMatch[1]
  }
  if (!jid) {
    return m.reply(
      `💔 *Input Tidak Valid~*\n\n` +
      `> Gunakan link channel atau JID yang valid ya~ ✨\n` +
      `> Contoh link: \`https://whatsapp.com/channel/xxx\`\n` +
      `> Contoh JID: \`120363xxx@newsletter\``
    )
  }
  try {
    let wasFollowing = false
    try {
      const followedList = await sock.newsletterFetchAllSubscribe()
      wasFollowing = !!(followedList && followedList.some((c) => c.id === jid))
    } catch (_) {}
    if (!wasFollowing && typeof sock.newsletterFollow === 'function') await sock.newsletterFollow(jid)
    let meta
    try {
      meta = await sock.newsletterMetadata('jid', jid)
    } finally {
      if (!wasFollowing && typeof sock.newsletterUnfollow === 'function') await sock.newsletterUnfollow(jid).catch(() => {})
    }
    if (!meta || !meta.picture) throw new Error('PP channel tidak ditemukan~')
    const caption =
      `🌟 *ɢᴇᴛ ᴘᴘ ᴄʜᴀɴɴᴇʟ* 🌟\n\n` +
      `📋 *ɪɴꜰᴏ ᴄʜᴀɴɴᴇʟ*\n` +
      `📛 *Nama:* ${meta.name || '-'}\n` +
      `🆔 *JID:* ${meta.id || jid}\n` +
      `👥 *Subscriber:* ${meta.subscribers ? meta.subscribers.toLocaleString('id-ID') : '-'}\n` +
      `✅ *Verifikasi:* ${meta.verification === 'VERIFIED' ? '✅ Terverifikasi' : '❌ Belum'}\n` +
      `📊 *Status:* ${meta.state || '-'}`
    await conn.sendMessage(m.chat, { image: { url: meta.picture }, caption }, { quoted: m })
  } catch (err) {
    console.error('[GetPPCH] Error:', err)
    m.reply(`💥 *E R R O R*\n\n> ${err && err.message ? err.message : err}\n\n> Maaf ya~ gagal kali ini, coba lagi nanti~ 🌸`)
  }
}
handler.help = ['getppch <link/jid channel>']
handler.tags = ['tools']
handler.command = /^(getppch|getppchannel|ppch|ppchannel|gtpp|gel|ppc)$/i

module.exports = handler
