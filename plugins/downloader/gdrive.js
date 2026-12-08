// MERGE 2026-11-30 (aturan gabung-duplikat): downloader Google Drive yang sama dari
//   plugins/downloader/gdrive.js (lokal, basis: UX react + caption nama/ukuran/mime)
//   + plugins-foreign/rara-rewrite/rara-dl-gdrive.js (.gddl; fallback unduhan langsung).
//   Perintah: gdrive, gdrivedl, gddl, googledrive, gd, go. Backup lokal asli:
//   plugins/downloader/gdrive.js.bak.20261130-rara-merge
// Sumber: xorizn-bot (ISC) — src/plugins/downloader/gdrive.js
//   (port dari 'plugin baru', dijalankan lewat runtime classic sumber)
// Lisensi: ISC — lihat LICENSE di repo sumber.
// Diadaptasi ke wabot-aq (CommonJS, kontrak handler target) pada 2026-11-28.
// Perubahan dari sumber:
//   - S.wrap dari lib/engine/core sumber DIBUANG (wrapper runtime xorizn,
//     tidak portable); handler diekspor langsung dengan kontrak target.
//   - Konteks { sock, text, prefix, command, reply } dipetakan ke konteks
//     target { conn, text, usedPrefix, command } + m.reply; react memakai
//     raw socket (conn.sock) seperti plugins/downloader/tiktok.js.
//   - global.namaBot tidak ada di target → fallback 'wabot-aq'.
//   - fetch global Node 22 dipakai apa adanya (tanpa node-fetch).
// Perilaku: unduh file publik Google Drive dan kirim sebagai dokumen.
const formatBytes = (bytes, decimals = 2) => {
  if (!bytes || bytes === 0) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

async function GDriveDl(url) {
  if (!url || !/drive\.google\.com/i.test(url)) throw new Error('URL Google Drive tidak valid.')

  const id = (url.match(/\/?id=([^&]+)/i) || url.match(/\/d\/([^/]+)/i) || [])[1]
  if (!id) throw new Error('ID file Google Drive tidak ditemukan.')

  const res = await fetch(`https://drive.google.com/uc?id=${id}&authuser=0&export=download`, {
    method: 'POST',
    headers: {
      'accept-encoding': 'gzip, deflate, br',
      'content-length': '0',
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      'origin': 'https://drive.google.com',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'x-drive-first-party': 'DriveWebUi',
      'x-json-requested': 'true'
    },
    signal: AbortSignal.timeout(30000)
  })

  const rawText = await res.text()
  const cleanJson = rawText.startsWith(")]}'") ? rawText.slice(4) : rawText
  const parsed = JSON.parse(cleanJson)

  const { fileName, sizeBytes, downloadUrl } = parsed
  if (!downloadUrl) throw new Error('Akses unduhan limit atau membutuhkan izin akses.')

  const headRes = await fetch(downloadUrl, { method: 'HEAD' })
  const mimetype = headRes.headers.get('content-type') || 'application/octet-stream'

  return {
    downloadUrl,
    fileName: fileName || `gdrive_file_${id}`,
    fileSize: formatBytes(sizeBytes || 0),
    mimetype
  }
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock?.sendMessage) {
        await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
      }
    } catch {}
  }
  const pfx = usedPrefix || '.'
  const input = text || (m.quoted && (m.quoted.text || m.quoted.caption))

  if (!input) {
    return m.reply(
      `📥 *GOOGLE DRIVE DOWNLOADER*\n\n` +
      `Unduh file publik langsung dari Google Drive.\n\n` +
      `*Contoh Penggunaan:*\n` +
      `• \`${pfx + command} https://drive.google.com/file/d/xxxxxx/view\`\n` +
      `• Balas link Google Drive dengan \`${pfx + command}\``
    )
  }

  const urlMatch = input.trim().match(/https?:\/\/drive\.google\.com\/\S+/i)
  if (!urlMatch) {
    return m.reply('❌ URL tidak valid. Pastikan tautan berasal dari drive.google.com')
  }

  await react('⏳')

  try {
    const res = await GDriveDl(urlMatch[0])

    const caption = [
      '📥 *GOOGLE DRIVE DOWNLOADED*',
      '',
      `• 📝 *Nama File:* ${res.fileName}`,
      `• 💾 *Ukuran:* ${res.fileSize}`,
      `• 📦 *Mime:* ${res.mimetype}`,
      '',
      `© ${global.namaBot || 'wabot-aq'}`
    ].join('\n')

    await sock.sendMessage(
      m.chat,
      {
        document: { url: res.downloadUrl },
        fileName: res.fileName,
        mimetype: res.mimetype,
        caption
      },
      { quoted: m }
    )

    await react('✨')
  } catch (e) {
    // Fallback (merge rara-dl-gdrive.js 2026-11-30): unduhan langsung uc?export=download
    try {
      const _id = (urlMatch[0].match(/\/?id=([^&]+)/i) || urlMatch[0].match(/\/d\/([^/]+)/i) || [])[1]
      if (_id) {
        const _direct = await fetch(`https://drive.google.com/uc?export=download&id=${_id}`, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36' }, signal: AbortSignal.timeout(120000) })
        const _buf = Buffer.from(await _direct.arrayBuffer())
        const _type = (_direct.headers.get('content-type') || '').toLowerCase()
        if (_direct.ok && _buf.length > 500 && !/text\/html/.test(_type)) {
          const _disp = _direct.headers.get('content-disposition') || ''
          const _name = decodeURIComponent((_disp.match(/filename="?([^";]+)/) || [])[1] || `gdrive-${_id}`).slice(0, 80)
          await sock.sendMessage(m.chat, { document: _buf, fileName: _name, mimetype: _type.split(';')[0] || 'application/octet-stream', caption: '📥 *GOOGLE DRIVE DOWNLOADED (fallback)*' }, { quoted: m })
          await react('✨')
          return
        }
      }
    } catch {}
    console.error('[GDRIVE ERROR]:', e)
    await react('❌')
    return m.reply(`❌ Gagal mengunduh file Google Drive: ${e.message || e}`)
  }
}

handler.help = ['gdrive <link>', 'gddl <link Google Drive>']
handler.tags = ['downloader']
handler.command = /^(gdrive|gdrivedl|gddl|googledrive|gd|go)$/i
handler.limit = true

module.exports = handler
