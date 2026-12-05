// Probe durasi + dimensi video dari buffer via ffprobe.
// DIPAKAI status grup video: Baileys TIDAK mengisi field `seconds` pada
// videoMessage (hanya audio yang dihitung durasinya — lihat
// prepareWAMessageMedia di node_modules/baileys/lib/Utils/messages.js),
// dan untuk video generateThumbnail juga tidak mengisi width/height.
// Penampil status WA butuh durasi untuk progress bar; tanpa `seconds`,
// klien bisa menolak me-render status video walau relay sukses.
// Gagal probe = kembalikan {} (plugin tetap jalan seperti sebelumnya).
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFile } = require('child_process')

function probeVideo(buffer) {
  return new Promise((resolve) => {
    if (!Buffer.isBuffer(buffer) || !buffer.length) return resolve({})
    const tmp = path.join(os.tmpdir(), `probe-${Date.now()}-${Math.floor(Math.random() * 1e6)}.mp4`)
    fs.writeFile(tmp, buffer, (err) => {
      if (err) return resolve({})
      execFile('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-show_entries', 'format=duration', '-of', 'json', tmp], { timeout: 15000 }, (e, stdout) => {
        fs.unlink(tmp, () => {})
        if (e) return resolve({})
        try {
          const j = JSON.parse(stdout)
          const st = (j.streams && j.streams[0]) || {}
          const out = {}
          if (j.format && j.format.duration) out.seconds = Math.max(1, Math.round(parseFloat(j.format.duration)))
          if (st.width) out.width = st.width
          if (st.height) out.height = st.height
          resolve(out)
        } catch { resolve({}) }
      })
    })
  })
}

module.exports = { probeVideo }
