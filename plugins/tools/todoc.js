// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/todoc.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. Media diambil via m.quoted.download() / m.download()
// (pola tomp3.js target); deteksi ekstensi dari mimetype + magic bytes dipertahankan.
// Nama file custom dari argumen (disanitasi); fallback nama asli / AuroraAi_<timestamp>.
// Command dipertahankan: todoc, doc.
let handler = async (m, { conn, args, text, usedPrefix }) => {
  const isQuoted = !!(m.quoted && (typeof m.quoted.download === 'function'))
  const selfMime = (m.msg && m.msg.mimetype) || ''
  const isSelfMedia = /image|video|audio|document|sticker/.test(selfMime)
  if (!isQuoted && !isSelfMedia) {
    return m.reply(`📌 Reply media ya\nContoh: *${usedPrefix}todoc soundSEA*`)
  }
  try {
    let buffer, mime, type, originalName
    if (isQuoted) {
      buffer = await m.quoted.download()
      mime = (m.quoted.msg && m.quoted.msg.mimetype) || m.quoted.mimetype || ''
      type = m.quoted.mtype || m.quoted.type || ''
      originalName = (m.quoted.msg && m.quoted.msg.fileName) || m.quoted.fileName || ''
    } else {
      buffer = await m.download()
      mime = selfMime
      type = m.mtype || m.type || ''
      originalName = (m.msg && m.msg.fileName) || ''
    }
    if (!buffer) throw new Error('Gagal download')
    let ext = 'bin'
    if (/image/.test(mime) || /image/i.test(type)) ext = 'jpg'
    else if (/video/.test(mime) || /video/i.test(type)) ext = 'mp4'
    else if (/audio/.test(mime) || /audio/i.test(type)) ext = 'mp3'
    else if (/sticker/.test(type) || /webp/.test(mime)) ext = 'webp'
    else if (/pdf/.test(mime)) ext = 'pdf'
    const head = buffer.toString('hex', 0, 4)
    if (head.startsWith('ffd8')) ext = 'jpg'
    else if (head.startsWith('89504e47')) ext = 'png'
    else if (head.startsWith('47494638')) ext = 'gif'
    else if (head.startsWith('52494646')) ext = 'webp'
    else if (head.includes('66747970')) ext = 'mp4'
    else if (head.startsWith('494433')) ext = 'mp3'
    let fileName
    if (args.length > 0) {
      const custom = args.join(' ').replace(/[^\w\s.-]/g, '').trim()
      fileName = custom.includes('.') ? custom : `${custom}.${ext}`
    } else if (originalName) {
      fileName = originalName
    } else {
      fileName = `AuroraAi_${Date.now()}.${ext}`
    }
    await conn.sendMessage(m.chat, { document: buffer, mimetype: mime || `application/${ext}`, fileName }, { quoted: m })
  } catch (e) {
    console.error('[todoc]', e)
    m.reply(`❌ Gagal convert\n> ${e.message}`)
  }
}
handler.help = ['todoc [nama file] (reply media)']
handler.tags = ['tools']
handler.command = /^(todoc|doc)$/i

module.exports = handler
