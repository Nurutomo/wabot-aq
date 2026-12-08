/**
 * nexadev — adaptasi dari HITOSHIMD-V4 plugins/tools/nexadev.js
 * (Kureza MD — Hitoshi MD V4, GPL-3.0).
 *
 * Dipasang (Batch C, 2026-11-29): fakecall2, igstalk2 (+ alias igstalker,
 * instagramstalker). API NexaDev tanpa key:
 *   API2 https://api.nexadev.my.id — /fakecall, /api/instagramstalker
 *   (terverifikasi hidup dari VPS 2026-11-29: igstalk 200 JSON status:true,
 *   fakecall 200 image/png ~2 MB dengan ppurl valid).
 * TIDAK dipasang dari file sumber ini:
 *   - fakeff2, iqc-dark: API1 https://apii.nexadev.my.id 503 di SEMUA
 *     endpoint (fakeff, wmp1, iqc-dark) saat verifikasi 2026-11-29.
 *     Cabang kodenya dibuang; bisa diaktifkan lagi bila API1 pulih.
 *   - wmp1, ss2, sspc, ssmobile: bukan bagian daftar Batch C (cabang dibuang).
 *
 * Adaptasi ke kontrak target (wabot-aq): `conn` = wrapper lib/wa/legacy.js
 * (react via sock mentah, kirim gambar via conn.sendFile, teks via m.reply),
 * foto profil via conn.getProfilePicture, prefix via usedPrefix,
 * limit via handler.limit (sistem limit target).
 * Catatan privasi: avatar yang dikirim/di-reply diunggah dulu ke host publik
 * (catbox.moe → uguu.se → tmpfiles.org) karena API NexaDev butuh URL —
 * perilaku yang sama seperti sumber.
 */
'use strict'
const axios = require('axios')
const FormData = require('form-data')

const API2 = () => global.nexaApi2 || 'https://api.nexadev.my.id'
const UA = { 'User-Agent': 'Mozilla/5.0' }
const CAPTION = '© Kureza MD'

const mimeOf = (x) => ((x && (x.msg || x).mimetype) || '')
const nf = (n) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString('id-ID') : String(n ?? '-'))

// React via socket Baileys mentah (pola plugins/tools/waifu.js)
const react = (conn, m, e) => {
  try {
    const sock = (conn && conn.sock) || conn
    if (sock && sock.sendMessage) return sock.sendMessage(m.chat, { react: { text: e, key: m.key } }).catch(() => {})
  } catch {}
  return Promise.resolve()
}

// gambar dari pesan ini / pesan yang di-reply
async function getImage(m) {
  for (const x of [m.quoted, m]) {
    if (x && /^image\//.test(mimeOf(x)) && typeof x.download === 'function') {
      try { return await x.download() } catch {}
    }
  }
  return null
}

// upload gambar ke host publik (API NexaDev butuh URL, bukan file)
async function uploadImage(buffer) {
  const opt = (f) => ({ headers: f.getHeaders(), maxBodyLength: Infinity, maxContentLength: Infinity, timeout: 40000 })
  const meta = { filename: 'image.jpg', contentType: 'image/jpeg' }
  const hosts = [
    async () => {
      const f = new FormData(); f.append('reqtype', 'fileupload'); f.append('fileToUpload', buffer, meta)
      return String((await axios.post('https://catbox.moe/user/api.php', f, opt(f))).data || '').trim()
    },
    async () => {
      const f = new FormData(); f.append('files[]', buffer, meta)
      return (await axios.post('https://uguu.se/upload.php', f, opt(f))).data?.files?.[0]?.url
    },
    async () => {
      const f = new FormData(); f.append('file', buffer, meta)
      return (await axios.post('https://tmpfiles.org/api/v1/upload', f, opt(f))).data?.data?.url?.replace('tmpfiles.org/', 'tmpfiles.org/dl/')
    }
  ]
  for (const host of hosts) {
    try {
      const url = await host()
      if (/^https?:\/\//i.test(url || '')) return url
    } catch {}
  }
  return null
}

// URL gambar publik: gambar yang dikirim/di-reply, kalau tidak ada → foto profil (orang yang di-reply, atau pengirim)
async function publicImageUrl(conn, m, preferQuoted = false) {
  const buf = await getImage(m)
  if (buf) return uploadImage(buf)
  const target = (preferQuoted && m.quoted?.sender) || m.sender
  let pp = null
  try { pp = await conn.getProfilePicture(target) } catch {}
  if (!pp) return null
  try {
    const b = Buffer.from((await axios.get(pp, { responseType: 'arraybuffer', timeout: 20000, headers: UA })).data)
    return (await uploadImage(b)) || pp
  } catch { return pp }
}

const fetchRaw = async (url, timeout) => {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout, headers: UA, validateStatus: () => true })
  if (r.status >= 400) throw new Error(`HTTP ${r.status}`)
  return { buf: Buffer.from(r.data), ct: String(r.headers['content-type'] || '') }
}
const pickUrl = (j) => {
  for (const v of [j?.url, j?.result, j?.data, j?.data?.url, j?.result?.url, j?.image, j?.data?.image, j?.screenshot]) {
    if (typeof v === 'string' && /^https?:\/\//i.test(v)) return v
  }
  return null
}

// panggil endpoint yang membalas gambar (langsung, atau JSON berisi link gambar)
async function imageFromApi(url, timeout = 60000) {
  const { buf, ct } = await fetchRaw(url, timeout)
  if (/^image\//i.test(ct)) return buf
  let j
  try { j = JSON.parse(buf.toString('utf8')) } catch { throw new Error('respons bukan gambar') }
  const link = pickUrl(j)
  if (!link) throw new Error(String(j?.message || j?.error || 'respons tidak berisi gambar').slice(0, 120))
  const r2 = await fetchRaw(link, timeout)
  if (!/^image\//i.test(r2.ct)) throw new Error('link hasil bukan gambar')
  return r2.buf
}

let handler = async (m, { conn, command, text, usedPrefix }) => {
  const p = usedPrefix || '.'
  const cmd = String(command).toLowerCase()
  text = String(text || '').trim()
  const sendImg = (buf, filename) => conn.sendFile(m.chat, buf, filename || 'nexadev.jpg', CAPTION, m)

  // ── bantuan pemakaian ──
  const usage = {
    fakecall2: `📞 *FAKE CALL 2*\n\n${p}fakecall2 nama | durasi\n\nContoh: ${p}fakecall2 NexaDev | 19.45\nReply/kirim gambar untuk foto penelepon (default: foto profilmu).`,
    igstalk2: `🔍 *INSTAGRAM STALK*\n\n${p}igstalk2 <username>\n\nContoh: ${p}igstalk2 Kyzeee48`
  }
  const group = { instagramstalker: 'igstalk2', igstalker: 'igstalk2' }[cmd] || cmd

  if (!text) return m.reply(usage[group])
  if (group === 'fakecall2' && (!text.includes('|') || text.split('|').some((s) => !s.trim()))) return m.reply(usage.fakecall2)

  try {
    await react(conn, m, '🕕')

    if (group === 'fakecall2') {
      const [nama, durasi] = text.split('|').map((s) => s.trim())
      const avatar = await publicImageUrl(conn, m, false)
      if (!avatar) throw Object.assign(new Error('gagal mendapatkan foto profil, coba lagi sebentar lagi'), { user: true })
      const url = `${API2()}/fakecall?ppurl=${encodeURIComponent(avatar)}&name=${encodeURIComponent(nama)}&duration=${encodeURIComponent(durasi.replace(/:/g, '.'))}`
      await sendImg(await imageFromApi(url), 'fakecall2.png')
      return react(conn, m, '✅')
    }

    if (group === 'igstalk2') {
      const user = text.replace(/^@/, '').split(/\s+/)[0]
      const res = await axios.get(`${API2()}/api/instagramstalker?username=${encodeURIComponent(user)}`, { timeout: 35000, headers: UA })
      const d = res.data?.data
      if (!res.data?.status || !d || !d.username) throw Object.assign(new Error('akun tidak ditemukan'), { user: true })
      const cap = `\`⌜ Instagram Profile Info ⌟\`\n> ◦ *Username :* *${d.username}*${d.verified ? ' ✅' : ''}\n> ◦ *Nama :* ${d.name || '-'}\n> ◦ *Followers :* ${nf(d.followers)}\n> ◦ *Following :* ${nf(d.following)}\n> ◦ *Postingan :* ${nf(d.posts)}\n> ◦ *Likes :* ${nf(d.likes)}\n> ◦ *Akun :* ${d.private ? 'Private 🔒' : 'Publik'}\n> ◦ *Bio :* ${d.bio || 'Tidak ada bio'}\n\n${CAPTION}`
      let photo = null
      if (d.photo) { try { photo = (await fetchRaw(d.photo, 25000)).buf } catch {} }
      if (photo) await conn.sendFile(m.chat, photo, 'igstalk2.jpg', cap, m)
      else await m.reply(cap)
      return react(conn, m, '✅')
    }
  } catch (e) {
    console.error(`[NEXADEV:${cmd}]`, e.message)
    await react(conn, m, '❌')
    if (e.user) return m.reply(`❌ ${e.message[0].toUpperCase()}${e.message.slice(1)}.`)
    return m.reply('❌ Gagal memproses. Server API NexaDev sedang bermasalah atau tidak terjangkau, coba lagi nanti.')
  }
}

handler.help = ['fakecall2', 'igstalk2']
handler.tags = ['tools']
handler.command = ['fakecall2', 'igstalk2', 'igstalker', 'instagramstalker', 'fkcl', 'gst', 'gstl', 'nstg']
handler.limit = true

module.exports = handler
