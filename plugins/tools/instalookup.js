// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/instalookup.js
// Perubahan: lib/richui (kartu interaktif) + lib/safeurl sumber tidak ada di target — diganti
// balasan teks biasa + kirim foto profil via conn.sendMessage; fetch memakai axios (sudah ada
// di target) + cheerio (sudah ada di target). Host https://insta-stories-viewer.com diverifikasi
// live (HTTP 200, 2026-11-29) tapi data bisa berupa cache / butuh verifikasi browser.
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const axios = require('axios')
const cheerio = require('cheerio')

const SOURCE = 'https://insta-stories-viewer.com'

async function lookup(username) {
  const src = `${SOURCE}/${encodeURIComponent(username)}/`
  const { data } = await axios.get(src, {
    maxContentLength: 2 * 1024 * 1024,
    timeout: 20000,
    headers: { Accept: 'text/html', 'Accept-Language': 'en-US,en;q=0.9', 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36' }
  })
  const $ = cheerio.load(String(data))
  const got = ($('.profile__tabs').first().attr('data-username') || '').trim().toLowerCase()
  if (got !== username) throw new Error('profil belum tersedia / butuh verifikasi browser')
  const t = (sel, n = 1500) => $(sel).first().text().replace(/\s+/g, ' ').trim().slice(0, n)
  let pic = ''
  const raw = $('.profile__avatar-pic').first().attr('src')?.trim()
  if (raw) {
    try {
      const u = new URL(raw, src)
      if (u.protocol === 'https:' && !u.username && !u.password) pic = u.href
    } catch {}
  }
  return { username: got, url: `https://www.instagram.com/${got}/`, pic, bio: t('.profile__description'), posts: t('.profile__stats-posts', 80), followers: t('.profile__stats-followers', 80), following: t('.profile__stats-follows', 80) }
}

let handler = async (m, { conn, args, usedPrefix, command }) => {
  const username = String((args || [])[0] || '').replace(/^@/, '').toLowerCase()
  if (!username) return m.reply(`Masukkan username Instagram.\nContoh: ${usedPrefix}${command} rennz_dev`)
  if (!/^[a-z0-9._]{1,30}$/.test(username) || username.startsWith('.') || username.endsWith('.') || username.includes('..')) {
    return m.reply('Username tidak valid. Kirim username saja, bukan link atau teks tambahan.')
  }
  let p
  try {
    p = await lookup(username)
  } catch (err) {
    console.log('[INSTALOOKUP]', username, err.message)
    return m.reply('❌ Gagal mengambil profil. Data mungkin belum tersedia, sumber sedang bermasalah, atau butuh verifikasi browser. Coba lagi nanti.')
  }
  const caption = [`🔎 PROFIL INSTAGRAM`, `Username: @${p.username}`, `Postingan: ${p.posts || '-'}`, `Pengikut: ${p.followers || '-'}`, `Mengikuti: ${p.following || '-'}`, `Profil: ${p.url}`, p.bio ? `\nBio: ${p.bio.slice(0, 500)}` : '', '\nData dari Insta Stories Viewer, bisa terlambat.'].join('\n')
  if (p.pic) {
    try {
      const r = await axios.get(p.pic, { responseType: 'arraybuffer', maxContentLength: 5 * 1024 * 1024, timeout: 20000 })
      if (/^image\//i.test(r.headers['content-type'] || '')) {
        return conn.sendMessage(m.chat, { image: Buffer.from(r.data), caption }, { quoted: m })
      }
    } catch {}
  }
  m.reply(caption)
}
handler.help = ['instalookup <username>', 'instalookupai <username>', 'igprofil <username>']
handler.tags = ['tools']
handler.command = /^(instalookup|instalookupai|igprofil|inst|nst|igp)$/i

module.exports = handler
