// [Stage 12 Batch D 2026-11-29] githubstalk — tulis ulang CJS ke plugins/search/ (pola Stage 7).
// Sumber xorizn src/plugins/tools/githubstalk.js memakai kontrak {name, command, run}
// + lib/engine/pulse-zt (profileCard) yang tidak ada di target; ditulis ulang
// ke axios api.github.com langsung.
const axios = require('axios')

const wib = (iso) => (iso ? new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '-')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const user = (text || '').trim().replace(/^@/, '').split(/\s+/)[0]
  if (!/^[A-Za-z0-9-]{1,39}$/.test(user || '')) return m.reply(`Masukkan username GitHub.\nContoh: ${usedPrefix + command} torvalds`)
  await m.reply('⏳ Mencari akun GitHub...')
  try {
    const { data: d } = await axios.get(`https://api.github.com/users/${encodeURIComponent(user)}`, {
      headers: { 'User-Agent': 'wabot-aq', Accept: 'application/vnd.github.v3+json' },
      timeout: 20000,
      validateStatus: (s) => s < 500,
    })
    if (d.message === 'Not Found') return m.reply(`❌ Akun GitHub *${user}* tidak ditemukan.`)
    if (!d.login) throw new Error(d.message || 'respons GitHub tidak valid')
    const caption =
      `🐙 *Profil GitHub*\n\n` +
      `👤 Nama : ${d.name || d.login}\n` +
      `🔖 Username : @${d.login}\n` +
      (d.bio ? `📝 Bio : ${d.bio}\n` : '') +
      `🏢 Perusahaan : ${d.company || '-'}\n` +
      `📍 Lokasi : ${d.location || '-'}\n` +
      `🔗 Website : ${d.blog || '-'}\n` +
      `📦 Repo publik : ${d.public_repos}\n` +
      `📄 Gist : ${d.public_gists}\n` +
      `👥 Pengikut : ${d.followers}\n` +
      `➡️ Mengikuti : ${d.following}\n` +
      `📅 Dibuat : ${wib(d.created_at)}\n` +
      `🔄 Update : ${wib(d.updated_at)}\n` +
      `🔗 ${d.html_url}`
    await conn.sendFile(m.chat, d.avatar_url, 'github.jpg', caption, m)
  } catch (err) {
    await m.reply(`❌ Gagal mengambil data GitHub: ${err.message}`)
  }
}

handler.help = ['githubstalk <username>']
handler.tags = ['tools']
handler.command = /^(githubstalk|stalkgithub|gth|stal)$/i

module.exports = handler
