// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch C 2026-11-29] m.react -> m.react?.(); file temp pindah ke os.tmpdir() (bukan cwd repo); unlink di finally.
const { uploadVidey } = require('../../lib/api/scrapers/videy')
const fs = require('fs')
const os = require('os')
const path = require('path')

let handler = async (m, { conn }) => {
  if (!m.quoted) throw 'Reply video atau audio'

  const mime = m.quoted.mimetype || ''
  if (!/video|audio/.test(mime)) throw 'Reply file video/audio'

  await m.react?.('✨')

  const buffer = await m.quoted.download()
  const filePath = path.join(os.tmpdir(), `upvidey_${Date.now()}.mp4`)

  fs.writeFileSync(filePath, buffer)

  await m.react?.('🎸')

  let res
  try {
    res = await uploadVidey(filePath)
  } finally {
    try { fs.unlinkSync(filePath) } catch {}
  }

  if (!res?.link) throw 'Upload gagal'

  await m.react?.('🌿')

  m.reply(`🎸 Upload Complete

🔗 ${res.link}`)
}

handler.help = ['upvidey']
handler.tags = ['tools']
handler.command = /^upvidey$|^upv$/i
handler.limit = true

module.exports = handler