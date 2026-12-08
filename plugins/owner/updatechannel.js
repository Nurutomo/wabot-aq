// Plugin owner: kirim pesan update repo ke saluran WhatsApp bot.
// Perintah: .updatechannel [teks] — tanpa teks, kirim pesan update default di bawah.
// Saluran: https://whatsapp.com/channel/0029Vb80ZFEBPzjcJDKZ5n0i
// Grup: https://chat.whatsapp.com/Cr1TmNvs3CF57Mf4TSmC38?s=cl&p=a&iam=2
//
// SYARAT: nomor bot harus jadi ADMIN saluran itu, kalau tidak pengiriman gagal
// dan balasan akan memberi tahu. Tambah admin lewat pengaturan saluran di WhatsApp.
// Dibuat 2026-11-27. Baileys 7.0.0-rc14: newsletterMetadata('invite', kode)
// untuk dapat JID saluran, lalu sendMessage ke JID itu untuk posting.

const CHANNEL_INVITE = '0029Vb80ZFEBPzjcJDKZ5n0i'
const CHANNEL_URL = 'https://whatsapp.com/channel/0029Vb80ZFEBPzjcJDKZ5n0i'
const GROUP_URL = 'https://chat.whatsapp.com/Cr1TmNvs3CF57Mf4TSmC38?s=cl&p=a&iam=2'
const REPO_URL = 'https://github.com/Azaelve/wabot-aq'

const DEFAULT_UPDATE = `🚀 *UPDATE WABOT-AQ — 27 November 2026*

Halo semua, ada update baru di repo! Ini yang berubah:

🎵 *.saudio akhirnya bersuara!*
Kirim video dengan caption \`.saudio\` → stiker animasi dari video itu, lengkap dengan lagunya. Video maks 25 detik. Foto juga bisa: kirim foto dengan \`.saudio\`, lalu kirim audio dalam 60 detik.

✨ *Reaksi bot diperbaiki*
Reaksi ⏳ saat proses dan ✅ kalau berhasil sekarang menempel benar di pesanmu — sebelumnya sempat muncul sebagai pesan kosong.

⬇️ *Downloader*
- \`.tt\` sekarang bisa dipakai sebagai jalan pintas \`.tiktok\`
- Semua perintah download sekarang punya reaksi: ⏳ saat memproses, ✅ kalau berhasil, ❌ kalau gagal

🎵 *Cari sound effect*
- Perintah baru: \`.myinstants search <judul>\` lalu \`.myinstants play <nomor>\` untuk kirim sound dari MyInstants

🖼️ *Gambar anime*
\`.waifu\`, \`.neko\`, \`.megumin\` pindah ke API baru (nekos.life) karena API lama (waifu.pics) sudah mati.

🔧 *Perbaikan lain*
- \`/tools/qr\` sudah jalan lagi (sebelumnya error 502)
- Klien Jaky diperbaiki, cuaca & tools lain kembali normal
- Tes otomatis: 167/167 lolos ✅

💬 *Grup diskusi:*
${GROUP_URL}

📦 *Repo:*
${REPO_URL}

Terima kasih sudah memakai bot ini! 🙏`

let handler = async (m, { conn, text }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock?.newsletterMetadata || !sock?.sendMessage) {
    return m.reply('Socket bot tidak mendukung saluran (newsletter).')
  }
  const teks = (text || '').trim() || DEFAULT_UPDATE
  await m.reply('Mengirim update ke saluran...')
  try {
    const meta = await sock.newsletterMetadata('invite', CHANNEL_INVITE)
    if (!meta?.id) throw new Error('Saluran tidak ditemukan dari kode undangan.')
    await sock.sendMessage(meta.id, { text: teks })
    return m.reply(`Update terkirim ke saluran *${meta.name || 'wabot'}* ✅\n${CHANNEL_URL}`)
  } catch (e) {
    return m.reply(`Gagal mengirim ke saluran: ${e.message}\n\nPastikan nomor bot sudah dijadikan *admin* saluran:\n${CHANNEL_URL}`)
  }
}

handler.help = ['updatechannel [teks]']
handler.tags = ['owner']
handler.command = /^(updatechannel|kirimupdate|pdtc|kr)$/i
handler.owner = true
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false

handler.admin = false
handler.botAdmin = false

handler.fail = null

module.exports = handler
