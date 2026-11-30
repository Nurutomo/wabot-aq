// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 16 Batch G 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage16-batchG.md).
// - Kelas Button TIDAK ADA di sumber (tidak pernah diimpor; ReferenceError di
//   jalur search/detail) dan bukan komponen Baileys 7 -> daftar ditulis ulang
//   sebagai teks bernomor + perintah copy-paste (pola yang dipakai plugin lain).
// - pdfkit baru diinstall di VPS (2026-11-29) untuk cabang PDF; sharp sudah ada.
// - Kirim dokumen/gambar via socket mentah (quoted terjaga).
const axios = require('axios')
const PDFDocument = require('pdfkit')
const sharp = require('sharp')

const API = 'https://api.nexray.eu.cc/anime/komiku'

async function downloadImage(url) {
  const { data } = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 30000,
    headers: { 'Referer': 'https://komiku.org/' }
  })
  return Buffer.from(data)
}

async function imagesToPDF(imageUrls) {
  return new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({ autoFirstPage: false })
      const chunks = []

      doc.on('data', chunk => chunks.push(chunk))
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)

      for (const url of imageUrls) {
        try {
          let buffer = await downloadImage(url)
          buffer = await sharp(buffer).jpeg({ quality: 85 }).toBuffer()

          const meta = await sharp(buffer).metadata()
          const { width, height } = meta

          doc.addPage({ size: [width, height] })
          doc.image(buffer, 0, 0, { width, height })
        } catch (e) {
          console.log('Gagal proses gambar:', url, e.message)
        }
      }

      doc.end()
    } catch (e) {
      reject(e)
    }
  })
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const raw = conn.sock || conn
  if (!text) throw `Contoh:\n${usedPrefix + command} solo leveling`

  if (text.includes('|')) {
    const [, chapterUrl] = text.split('|')

    await m.reply('Sedang mengambil gambar & membuat PDF, mohon tunggu...')

    const { data } = await axios.get(`${API}/chapter`, {
      params: { url: chapterUrl.trim() },
      timeout: 30000
    })

    if (!data?.status || !data?.result?.images?.length) throw 'Gagal mengambil gambar chapter'

    const images = data.result.images.map(v => v.url)
    const title = data.result.title || 'Komik'

    const pdfBuffer = await imagesToPDF(images)

    const fileName = title.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 60) + '.pdf'

    return await raw.sendMessage(m.chat, {
      document: pdfBuffer,
      mimetype: 'application/pdf',
      fileName,
      caption: `📄 ${title}\nTotal halaman: ${images.length}`
    }, { quoted: m })
  }

  if (/^https:\/\/komiku\.org\/manga\//i.test(text)) {
    const { data } = await axios.get(`${API}/detail`, {
      params: { url: text.trim() },
      timeout: 30000
    })

    if (!data?.status || !data?.result?.chapters?.length) throw 'Chapter tidak ditemukan'

    const detail = data.result

    let caption = `✿ ${detail.title}\n` +
      `Status: ${detail.info?.['status:'] || '-'}\n` +
      `Genre: ${(detail.genres || []).join(', ')}\n` +
      `Total Chapter: ${detail.chapters.length}\n\n` +
      `✿ Pilih Chapter (ketik perintahnya):\n`

    detail.chapters.slice(0, 30).forEach((c, i) => {
      caption += `${i + 1}. ${c.title}${c.date ? ` ✿ ${c.date}` : ''}\n   ${usedPrefix + command} chapter|${c.link}\n`
    })

    if (detail.thumbnail) {
      return await raw.sendMessage(m.chat, {
        image: { url: detail.thumbnail },
        caption
      }, { quoted: m })
    }
    return m.reply(caption)
  }

  const { data } = await axios.get(`${API}/search`, {
    params: { q: text },
    timeout: 30000
  })

  if (!data?.status || !data?.result?.length) throw 'Komik tidak ditemukan'

  const hasil = data.result
  let caption = `✿ Hasil pencarian: ${text}\nTotal: ${hasil.length} komik\n\n` +
    `✿ Pilih Komik (ketik perintahnya):\n`

  hasil.slice(0, 20).forEach((v, i) => {
    caption += `${i + 1}. ${v.title}\n   ${v.type || '-'} | ${(v.description || '').slice(0, 50)}\n   ${usedPrefix + command} ${v.link}\n`
  })

  if (hasil[0]?.thumbnail) {
    return await raw.sendMessage(m.chat, {
      image: { url: hasil[0].thumbnail },
      caption
    }, { quoted: m })
  }
  return m.reply(caption)
}

handler.help = ['komiku']
handler.tags = ['anime']
handler.command = /^komiku$/i
handler.limit = true
handler.register = true

module.exports = handler