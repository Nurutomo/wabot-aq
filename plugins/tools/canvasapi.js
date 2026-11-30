/**
 * canvasapi — adaptasi dari HITOSHIMD-V4 plugins/tools/canvasapi.js
 * (Kureza MD — Hitoshi MD V4, GPL-3.0).
 *
 * Pembuat gambar via API canvas (butuh internet di server bot):
 *   .fakecall [ios] nama | durasi   (reply/kirim gambar = avatar, default foto profil)
 *   .tiktokchat username | pesan    (wajib kirim/reply gambar avatar)
 *   .iqc2 <teks> / reply            quote gaya iPhone dengan jam & baterai acak
 *
 * API yang dipakai (terverifikasi dari VPS 2026-11-29):
 *   - https://my.izuka-api.xyz/api/canvas/fakecall-android, fakecall-ios,
 *     tiktok-chat — host hidup (root 200); endpoint-nya POST-only jadi
 *     GET mengembalikan 404, end-to-end belum terverifikasi (tanpa tes WA live).
 *   - https://api.nexray.eu.cc/maker/v1/iqc — GET 200 image/png (973 KB).
 *   - Avatar fallback https://files.catbox.moe/nwvkbt.png (host hidup).
 *
 * Adaptasi ke kontrak target (wabot-aq): `conn` = wrapper lib/wa/legacy.js
 * (react via sock mentah, kirim gambar via conn.sendFile, teks via m.reply),
 * foto profil via conn.getProfilePicture, prefix via usedPrefix,
 * limit via handler.limit (sistem limit target).
 */
'use strict'
const axios = require('axios')
const FormData = require('form-data')

const mimeOf = (x) => ((x && (x.msg || x).mimetype) || '')
async function getImage(m) {
  for (const x of [m.quoted, m]) {
    if (x && /^image\//.test(mimeOf(x)) && typeof x.download === 'function') {
      try { return await x.download() } catch {}
    }
  }
  return null
}
// React via socket Baileys mentah (pola plugins/tools/waifu.js)
const react = (conn, m, e) => {
  try {
    const sock = (conn && conn.sock) || conn
    if (sock && sock.sendMessage) return sock.sendMessage(m.chat, { react: { text: e, key: m.key } }).catch(() => {})
  } catch {}
  return Promise.resolve()
}
const post = async (url, form) => Buffer.from((await axios.post(url, form, { headers: form.getHeaders(), responseType: 'arraybuffer', timeout: 60000 })).data)

let handler = async (m, { conn, command, text, usedPrefix }) => {
  const _ALIASMAP = { 'fkc': 'fakecall' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const p = usedPrefix || '.'
  const cmd = String(command).toLowerCase()
  text = String(text || '').trim()

  try {
    if (cmd === 'fakecall') {
      const ios = /^ios\s+/i.exec(text)
      const body = ios ? text.slice(ios[0].length) : text
      if (!body.includes('|')) return m.reply(`📞 *FAKE CALL*\n\n${p}fakecall Zann | 03:33:33\n${p}fakecall ios Sayangku | 12:00:00\n\nReply/kirim gambar untuk avatar penelepon (default: foto profilmu).`)
      const [nama, durasi] = body.split('|').map((s) => s.trim())
      if (!nama || !durasi) return m.reply('Nama dan durasi tidak boleh kosong.')
      await react(conn, m, '🕕')
      let buf = await getImage(m)
      if (!buf) {
        try { buf = Buffer.from((await axios.get(await conn.getProfilePicture(m.sender), { responseType: 'arraybuffer', timeout: 20000 })).data) } catch {}
      }
      if (!buf) buf = Buffer.from((await axios.get('https://files.catbox.moe/nwvkbt.png', { responseType: 'arraybuffer', timeout: 20000 })).data)
      const form = new FormData()
      form.append('avatarUrl', buf, { filename: 'avatar.jpg', contentType: 'image/jpeg' })
      form.append('name', nama)
      form.append('duration', durasi)
      const img = await post(`https://my.izuka-api.xyz/api/canvas/${ios ? 'fakecall-ios' : 'fakecall-android'}`, form)
      await conn.sendFile(m.chat, img, 'fakecall.jpg', '© Kureza MD', m)
      return react(conn, m, '📞')
    }

    if (cmd === 'tiktokchat') {
      const buf = await getImage(m)
      if (!buf || !text.includes('|')) return m.reply(`💬 *TIKTOK CHAT*\n\nKirim/reply foto avatar dengan:\n${p}tiktokchat username | pesan kamu\n\nContoh: ${p}tiktokchat Zann | Halo, hari ini cerah ya!`)
      const [user, ...rest] = text.split('|')
      await react(conn, m, '🕕')
      const form = new FormData()
      form.append('username', user.trim())
      form.append('text', rest.join('|').trim())
      form.append('avatar', buf, { filename: 'avatar.jpg', contentType: 'image/jpeg' })
      const img = await post('https://my.izuka-api.xyz/api/canvas/tiktok-chat', form)
      await conn.sendFile(m.chat, img, 'tiktokchat.jpg', '© Kureza MD', m)
      return react(conn, m, '✅')
    }

    if (cmd === 'iqc2') {
      const t = text || (m.quoted && m.quoted.text) || ''
      if (!t) return m.reply(`💬 *IQC 2*\n\n${p}iqc2 <teks kamu>\natau reply pesan teks dengan ${p}iqc2`)
      await react(conn, m, '🕕')
      const prov = ['INDOSAT', 'TELKOMSEL', 'XL', 'TRI', 'SMARTFREN', 'WIFI'][Math.floor(Math.random() * 6)]
      const jam = new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }).replace('.', ':')
      const bat = 10 + Math.floor(Math.random() * 91)
      const url = `https://api.nexray.eu.cc/maker/v1/iqc?text=${encodeURIComponent(t)}&provider=${prov}&jam=${encodeURIComponent(jam)}&baterai=${bat}`
      await conn.sendFile(m.chat, url, 'iqc2.jpg', '© Kureza MD', m)
      return react(conn, m, '✅')
    }
  } catch (e) {
    console.error(`[CANVASAPI:${cmd}]`, e.message)
    await react(conn, m, '❌')
    return m.reply('❌ Gagal membuat gambar. Server API sedang bermasalah atau tidak terjangkau, coba lagi nanti.')
  }
}

handler.help = ['fakecall', 'tiktokchat', 'iqc2']
handler.tags = ['tools']
handler.command = ['fakecall', 'tiktokchat', 'iqc2', 'fkc']
handler.limit = true

module.exports = handler
