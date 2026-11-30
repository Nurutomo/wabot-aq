// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 12 Batch D 2026-11-29] pap — RYO plugins/anime/pap.js; AIRich global (tak ada di target) -> conn.sendMessage image.
const handler = async (m, { conn }) => {
  try {
    const res = await fetch(
      'https://api.github.com/repos/himanackerman/Image/contents/Ryo%20Yamada'
    )

    if (!res.ok) throw `HTTP ${res.status}`

    const data = await res.json()

    const images = data.filter(
      file =>
        file.type === 'file' &&
        /\.(jpg|jpeg|png|webp)$/i.test(file.name) &&
        file.download_url
    )

    if (!images.length) throw 'Tidak ada gambar ditemukan'

    const result =
      images[Math.floor(Math.random() * images.length)]

    await conn.sendMessage(m.chat, { image: { url: result.download_url } }, { quoted: m })

  } catch (e) {
    console.error(e)
    throw `Error: ${e}`
  }
}

handler.help = ['pap']
handler.tags = ['anime']
handler.command = /^(pap)$/i
handler.limit = false

module.exports = handler