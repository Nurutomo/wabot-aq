// Diadaptasi untuk wabot-aq dari xorizn-bot (src/engine/aurora/plugins/group/spamtag.js) — lisensi ISC
// Tanggal adaptasi: 2026-11-28
// Adaptasi: ditulis ulang ke kontrak target (handler + module.exports); jumlah
// maksimal tetap 10 dengan jeda 1 detik; target dari m.mentionedJid; bot tidak
// bisa dijadikan target; mention dikirim lewat m.reply + contextInfo.mentionedJid
// (pola tagall.js). Hanya admin grup.
let handler = async (m, { conn, text, usedPrefix }) => {
  let botNum = String((conn.user && conn.user.jid) || '').split('@')[0].split(':')[0]
  if ((m.mentionedJid || []).some(jid => String(jid).split('@')[0].split(':')[0] === botNum)) {
    return m.reply('💖 Senpai...\n❌ Aku tidak bisa di-spam 😳\n⚠️ Jangan spam aku ya~')
  }
  if (!m.mentionedJid || !m.mentionedJid.length) {
    return m.reply(`❌ Target tidak ditemukan!\n📌 Wajib mention user\n✨ Contoh: ${usedPrefix}spamtag @user atau ${usedPrefix}spamtag @user | 5`)
  }
  let target = m.mentionedJid[0]
  let nomor = String(target).split('@')[0].split(':')[0]
  // Sisa teks setelah command, tanpa mention.
  let body = String(text || '').replace(/@\S+/g, '').trim()
  let jumlah = 3
  let teks = ''
  if (body.includes('|')) {
    let afterPipe = (body.split('|')[1] || '').trim()
    if (afterPipe) {
      let firstToken = afterPipe.split(' ')[0]
      if (!isNaN(firstToken) && firstToken !== '') {
        jumlah = Math.max(1, Math.min(10, parseInt(firstToken, 10)))
        teks = afterPipe.slice(firstToken.length).trim()
      } else {
        return m.reply(`❌ Jumlah tidak valid!\n📌 Masukkan angka setelah | (maksimal 10)\n✨ Contoh: ${usedPrefix}spamtag @user | 5`)
      }
    }
  } else {
    teks = body
  }
  await new Promise(r => setTimeout(r, 500))
  for (let i = 0; i < jumlah; i++) {
    let pesanText = teks ? `💌 @${nomor} 💌\n\n${teks}` : `💌 @${nomor} 💌`
    await m.reply(pesanText, m.chat, { contextInfo: { mentionedJid: [target] } })
    if (i < jumlah - 1) await new Promise(r => setTimeout(r, 1000))
  }
}
handler.help = ['spamtag @user | <jumlah> [teks]', 'spammention @user | <jumlah> [teks]']
handler.tags = ['group']
handler.command = /^(spamtag|spammention|spam|spm)$/i
handler.group = true
handler.admin = true

module.exports = handler
