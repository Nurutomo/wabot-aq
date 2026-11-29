// plugins/tools/img2pdf.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/plugins/tools/img2pdf.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: img2pdf, topdf, imagetopdf, fototopdf
// Adaptasi: runtime xorizn (S.wrap, S.sendButtons, downloadMediaMessage Baileys
// fork, albumCache/_recentMediaCache) -> handler CJS target; unduh via
// quoted.download()/m.download() (satu gambar; album multi-gambar tidak didukung
// tanpa cache album bot — dicatat sebagai keterbatasan).
// pdfkit TIDAK terinstall di VPS dan tidak di-install (tanpa izin npm install):
// PDF dibuat murni dari JPEG via buildPdfFromJpegsPure (disalin dari richbot
// pooltools.js cluster 3253 batch ini — builder PDF 1.4 DCTDecode, tanpa dep).
'use strict'

const sharp = require('sharp')

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}
async function buildPdfFromJpegsPure(jpegPages) {
  // Builds a valid multi-page PDF 1.4 with DCTDecode (JPEG) XObjects
  const objects = []
  const addObj = (body) => { objects.push(body); return objects.length }
  const pagesRootId = addObj('')
  const pageIds = []

  for (let i = 0; i < jpegPages.length; i++) {
    const { jpg, width, height } = jpegPages[i]
    const land = width > height * 1.15
    const [pw, ph] = land ? [842, 595] : [595, 842]
    const mg = 24
    const s = Math.min((pw - mg * 2) / width, (ph - mg * 2) / height)
    const dw = width * s, dh = height * s
    const dx = (pw - dw) / 2, dy = (ph - dh) / 2

    const imgHeader = Buffer.from(
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`,
      'latin1'
    )
    const imgFooter = Buffer.from('\nendstream', 'latin1')
    const imgId = addObj(Buffer.concat([imgHeader, jpg, imgFooter]))

    const contentStr = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im0 Do Q`
    const contentId = addObj(`<< /Length ${contentStr.length} >>\nstream\n${contentStr}\nendstream`)
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesRootId} 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
    )
    pageIds.push(pageId)
  }

  objects[pagesRootId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesRootId} 0 R >>`)

  const parts = [Buffer.from('%PDF-1.4\n', 'latin1')]
  const offsets = [0]
  let curLen = parts[0].length
  for (let i = 0; i < objects.length; i++) {
    offsets.push(curLen)
    const head = Buffer.from(`${i + 1} 0 obj\n`, 'latin1')
    const body = Buffer.isBuffer(objects[i]) ? objects[i] : Buffer.from(String(objects[i]), 'latin1')
    const tail = Buffer.from('\nendobj\n', 'latin1')
    parts.push(head, body, tail)
    curLen += head.length + body.length + tail.length
  }
  const xrefPos = curLen
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let i = 1; i <= objects.length; i++) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`
  parts.push(Buffer.from(xref, 'latin1'))
  return Buffer.concat(parts)
}
const handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const pfx = usedPrefix || '.'
  const cmd = command || 'img2pdf'
  const q = m.quoted ? m.quoted : m
  const mime = (q.msg || q).mimetype || q.mimetype || q.mtype || ''
  if (!/image/.test(mime)) {
    return m.reply('📄 *IMAGE TO PDF CONVERTER*\n\nKirim atau balas foto untuk digabungkan menjadi dokumen PDF.\n\nFormat: `' + pfx + cmd + ' [namafile]`\nContoh: `' + pfx + cmd + ' Dokumen_Tugas`')
  }
  await sock.sendMessage(m.chat, { react: { text: '⏳', key: m.key } }).catch(() => null)
  try {
    let buf = null
    if (typeof q.download === 'function') buf = await q.download().catch(() => null)
    if (!buf && q !== m && typeof m.download === 'function') buf = await m.download().catch(() => null)
    if (!buf) throw new Error('Gagal mengunduh gambar.')
    const convertedJpeg = await sharp(buf).jpeg({ quality: 90 }).toBuffer()
    const meta = await sharp(convertedJpeg).metadata().catch(() => null)
    const pages = [{ jpg: convertedJpeg, width: (meta && meta.width) || 595, height: (meta && meta.height) || 842 }]
    const pdfBuffer = await buildPdfFromJpegsPure(pages)
    const customFileName = (text || '').trim().replace(/[^a-zA-Z0-9_\- ]/g, '') || ('wabot_Doc_' + Date.now())
    const finalPdfName = customFileName.endsWith('.pdf') ? customFileName : customFileName + '.pdf'
    const caption = '📄 *DOKUMEN PDF BERHASIL DIBUAT*\n\n• 📝 *Nama File:* ' + finalPdfName + '\n• 🖼️ *Total Halaman:* 1 Halaman\n• 📦 *Ukuran File:* ' + (pdfBuffer.length / 1024).toFixed(2) + ' KB'
    await sock.sendMessage(m.chat, { document: pdfBuffer, mimetype: 'application/pdf', fileName: finalPdfName, caption }, { quoted: m })
    await sock.sendMessage(m.chat, { react: { text: '✨', key: m.key } }).catch(() => null)
  } catch (e) {
    console.error('[img2pdf]', e.message)
    await sock.sendMessage(m.chat, { react: { text: '❌', key: m.key } }).catch(() => null)
    return m.reply('Terjadi kesalahan saat membuat PDF: ' + (e.message || e))
  }
}
handler.help = ['img2pdf [namafile]', 'topdf [namafile]']
handler.tags = ['tools']
handler.command = ['img2pdf', 'topdf', 'imagetopdf', 'fototopdf', 'img', 'ima', 'ft']
handler.limit = true
module.exports = handler
