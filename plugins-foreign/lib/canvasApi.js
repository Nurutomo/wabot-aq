/**
 * Shim `../lib/canvasApi.js` (RTXZY-MD) -> bot ini (SEBAGIAN).
 *
 * Helper murni (tidak butuh API key) diimplementasikan ulang di sini:
 * `parts`, `clock`, `imageSource`, `imageUrl`, `optionalImageUrl`,
 * `avatarUrl`, `guard`.
 *
 * `canvas()` di RTXZY memanggil `https://api.botcahx.eu.org/api/maker` dengan
 * API key BOTCAHX (`global.btc`) — key itu TIDAK ADA di bot ini, jadi
 * `canvas()` sengaja dilempar sebagai error yang jelas, bukan dibiarkan gagal
 * dengan pesan samar. Bila suatu saat Muhammad mengisi API key BOTCAHX,
 * implementasikan `canvas()` di sini (lihat struktur `request` di bawah).
 */
import uploadImage from './uploadImage.js'

export const parts = (text) =>
  String(text || '')
    .split('|')
    .map((v) => v.trim())

export const clock = (sep = ':') =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(new Date())
    .replace(':', sep)

export const imageSource = (m) => {
  const src = m.quoted && m.quoted.download ? m.quoted : m
  const mime = src.msg?.mimetype || src.mimetype || src.mtype || ''
  return /image/i.test(mime) ? src : null
}

export const imageUrl = async (m) => {
  const src = imageSource(m)
  if (!src) throw 'Kirim atau balas sebuah gambar.'
  const buffer = await src.download()
  if (!buffer || buffer.length < 1024) throw 'Gambar gagal diunduh, coba kirim ulang.'
  const url = await uploadImage(buffer)
  if (!/^https?:\/\//i.test(url || '')) throw 'Gagal mengunggah gambar, coba kirim ulang.'
  return url
}

export const optionalImageUrl = async (m) => (imageSource(m) ? imageUrl(m) : null)

export const avatarUrl = async (conn, jid, fallback) => {
  try {
    const url = await conn.profilePictureUrl(jid, 'image')
    if (/^https?:\/\//i.test(url || '')) return url
  } catch { /* jatuh ke fallback */ }
  return fallback
}

export const canvas = async () => {
  throw 'Fitur canvas ini butuh API key BOTCAHX (api.botcahx.eu.org) — belum dikonfigurasi di bot ini.'
}

export const guard = (run) => async (m, ctx) => {
  try {
    await run(m, ctx)
  } catch (e) {
    console.log(e)
    if (typeof e === 'string') return m.reply(e)
    m.reply('❌ Terjadi kesalahan saat memproses.')
  }
}
