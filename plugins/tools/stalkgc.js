// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/stalkgc.js
// Perubahan: lib/engine/pulse-zt sumber (profileCard rich UI + input helper) tidak ada di
// target — diganti balasan teks biasa. sock.groupGetInviteInfo terverifikasi ada di Baileys
// 7.0.0-rc14 target (node_modules/baileys, *.d.ts). Kontrak engine dipetakan ke kontrak target.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

let handler = async (m, { conn, args, usedPrefix }) => {
  const text = (args || []).join(' ')
  const code = (text.match(/chat\.whatsapp\.com\/([0-9A-Za-z]{20,24})/i) || [])[1]
  if (!code) return m.reply(`Masukkan link grup WhatsApp.\nContoh: ${usedPrefix}stalkgc https://chat.whatsapp.com/xxxx`)
  m.reply('⏳ Membaca info grup...')
  try {
    const r = await conn.groupGetInviteInfo(code)
    const owner = r.owner ? `@${r.owner.split('@')[0].split(':')[0]}` : 'Disembunyikan'
    const made = r.creation ? new Date(r.creation * 1000).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-'
    const size = (r.size || 0).toLocaleString('id-ID')
    m.reply(
      [
        '👥 *INFO GRUP*',
        '',
        `▬ *Nama:* ${r.subject || '-'}`,
        `▬ *Anggota:* ${size}`,
        `▬ *Pembuat:* ${owner}`,
        `▬ *Dibuat:* ${made}`,
        `▬ *ID:* ${r.id || '-'}`,
        `▬ *Link:* https://chat.whatsapp.com/${code}`,
        r.desc ? `\n${String(r.desc).slice(0, 500)}` : ''
      ].join('\n')
    )
  } catch (err) {
    console.log('[STALKGC]', err.message)
    m.reply('❌ Gagal membaca grup. Link mungkin sudah kedaluwarsa, di-reset, atau dibatalkan admin.')
  }
}
handler.help = ['stalkgc <link grup>', 'stalkgroup <link grup>']
handler.tags = ['tools']
handler.command = /^(stalkgc|stalkgroup|sgc|stap)$/i

module.exports = handler
