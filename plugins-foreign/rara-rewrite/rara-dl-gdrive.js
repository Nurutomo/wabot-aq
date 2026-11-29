// [Fase 7 Rewrite 2026-11-29] rara-dl-gdrive.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/download/gdrivedl.js): .gddl/.gdrivedl <link
// Google Drive> — unduh file dari Drive lalu kirim sebagai dokumen.
// Referensi memakai IkyyXD endpoint /download/gdrive (dicek LIVE: 500 untuk
// ID palsu — tidak bisa dipastikan untuk file nyata). Rewrite mencoba IkyyXD
// all-in-one dulu, lalu unduhan langsung Drive publik
// (drive.google.com/uc?export=download&id=) — cara standar tanpa key.
// CATATAN KONFLIK: .gdrivedl sudah dipakai plugins/downloader/gdrive.js →
// DITRIM, hanya .gddl yang dipasang di sini.
import axios from 'axios'

const IKYY_AIO = 'https://api.ikyyxd.my.id/download/all-in-one'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MAX_BYTES = 90 * 1024 * 1024

const config = {
  name: 'gdrivedl',
  alias: ['gddl'],
  category: 'download',
  description: 'Download file Google Drive (link publik)',
  usage: '.gddl <link Google Drive>'
}

function fileId(url) {
  return url.match(/\/d\/([A-Za-z0-9_-]{10,})/)?.[1]
    || url.match(/[?&]id=([A-Za-z0-9_-]{10,})/)?.[1]
    || null
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const arg = String(ctx.text ?? '').trim()
  const p = ctx.usedPrefix || '.'
  if (!arg) return m.reply(`📁 *Google Drive DL*\n\nContoh: ${p}gddl <link Google Drive>`)
  const id = /^https?:\/\/\S+$/i.test(arg) && /drive\.google\.com/i.test(arg) ? fileId(arg) : null
  if (!id) return m.reply('❌ Kirim link Google Drive yang valid (drive.google.com/file/d/...).')
  try {
    // 1) coba resolver IkyyXD all-in-one
    try {
      const r = await axios.get(IKYY_AIO, { params: { url: arg }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      const res2 = r.data?.result
      const media = res2 && !res2.error && Array.isArray(res2.medias) ? (res2.medias.find((x) => x.type !== 'video') || res2.medias[0]) : null
      if (media?.url) {
        const got = await axios.get(media.url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
        if (got.status < 400 && Buffer.from(got.data || []).length > 500) {
          const name = String(res2.title || `gdrive-${id}`).replace(/[\\/:*?"<>|]/g, '').slice(0, 80) || `gdrive-${id}`
          await sock.sendMessage(m.chat, { document: Buffer.from(got.data), fileName: name, mimetype: String(got.headers?.['content-type'] || 'application/octet-stream').split(';')[0] }, { quoted: m })
          return
        }
      }
    } catch { /* lanjut ke unduhan langsung */ }
    // 2) unduhan langsung Drive publik
    const direct = `https://drive.google.com/uc?export=download&id=${id}`
    const got = await axios.get(direct, { responseType: 'arraybuffer', timeout: 120000, maxRedirects: 5, maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const buf = Buffer.from(got.data || [])
    const type = String(got.headers?.['content-type'] || '').toLowerCase()
    if (got.status >= 400 || buf.length < 500 || /text\/html/.test(type)) {
      throw new Error('file tidak bisa diunduh langsung (mungkin privat / butuh konfirmasi ukuran besar). Coba buka link di browser.')
    }
    const disp = String(got.headers?.['content-disposition'] || '')
    const name = decodeURIComponent(disp.match(/filename="?([^";]+)/)?.[1] || `gdrive-${id}`).slice(0, 80)
    await sock.sendMessage(m.chat, { document: buf, fileName: name, mimetype: type.split(';')[0] || 'application/octet-stream' }, { quoted: m })
  } catch (e) {
    await m.reply(`❌ GDrive gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['gddl']
handler.help = ['gddl <link Google Drive>']
handler.tags = ['downloader']

export { config, handler }
export default handler
