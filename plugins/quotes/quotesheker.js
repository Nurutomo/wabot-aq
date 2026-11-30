// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/quotes/quotesheker.js -> plugins/quotes/quotesheker.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch F 2026-11-29] adapter dari xorizn-bot 11-quotesheker.js (ISC, atribusi dipertahankan).
// Perubahan: impor fork-baileys -> paket baileys terinstall; kirim via socket
// Baileys mentah (client.sock) bila ada, fallback LegacyClient; upload HQ
// thumbnail via raw.waUploadToServer (gagal -> null, ditangkap helper).
/**
 * Ch : https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R
 * 
 * note : don't claim this code
 */

const sharp = require('sharp');
const { prepareWAMessageMedia } = require('baileys');

const URL = 'https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R'
const THUMB_URL = "https://raw.githubusercontent.com/hamm-r/uploader/main/1783126493162-298.jpg"

let handler = async (m, { conn, sock }) => {
    const list = [
    "Dear kamu yang tertulis di halaman defacementku, Kapan jadi pacarku?",
    "Aku rela ko jadi Processor yg kepanasan, asalkan kmu yg jadi heatsink'y yg setiap saat bisa mendinginkan ku.",
    "Gak usah nyari celah xss deh, karena ketika kamu ngeklik hatiku udah muncul pop up namamu.",
    "berharap setelah aku berhasil login di hati kamu ga akan ada tombol logout, dan sessionku ga bakal pernah expired.",
    "Masa aku harus pake teknik symlink bypass buat buka-buka folder hatimu yg open_basedir enabled.",
    "Diriku dan Dirimu itu ibarat PHP dan MySQL yang belum terkoneksi.",
    "Jangan cuma bisa inject hatinya, tapi harus bisa patchnya juga. Biar tidak selingkuh sama hacker lain.",
    "Aku memang programmer PHP, tapi aku nggak akan php-in kamu kok.",
    "Eneeeng. | Apache? | Km wanita yg paling Unix yg pernah aku kenal.",
    "Sayang, capslock kamu nyala ya? | ngga, kenapa emangnya? | soalnya nama kamu ketulis gede bgt di hati aku.",
    "Aku deketin kamu cuma untuk redirect ke hati temenmu.",
    "Domain aja bisa parkir, masa cintaku ga bisa parkir dihatimu?",
    "Aku boleh jadi pacarmu? | 400 (Bad Request) | Aku cium boleh? | 401 (Authorization Required).",
    "kamu tau ga bedanya kamu sama sintax PHP, kalo sintax PHP itu susah dihafalin kalo kamu itu susah dilupain.",
    "Menjaring hatimu lewat komputerku adalah keahlian utamaku.",
    "Jika cinta itu Array, maka cintaku padamu tak pernah empty jika di unset().",
    "SQLI ( Structured Query Love Injection ) sedang berjalan di hatimu.",
    "aku ingin kamu rm -rf kan semua mantan di otak mu, akulah root hati kamu.",
    "Senyumu bagaikan cooler yang menyejukan hatiku ketika sedang overclock.",
    "kamu adalah terminalku, dimana aku menghabiskan waktuku untuk mengetikan beribu baris kode cinta untukmu.",
    "hatiku ibarat vps hanya untukmu saja bukan shared hosting yg bisa tumpuk berbagai domain cinta.",
    "Jangan men-dualboot-kan hatiku kepadamu.",
    "cintaku kan ku Ctrl+A lalu kan ku Ctrl+C dan kan ku Ctrl+V tepat di folder system hatimu.",
    "Cintamu bagaikan TeamViewer yang selalu mengendalikan hatiku.",
    "cinta kita tak akan bisa dipisahkan walau setebal apapun itu firewall...!!",
    "while (alive) { love(you); } // Infinite loop cinta yang tidak akan pernah berhenti.",
    "Kamu itu bagaikan git commit -m 'final love', keputusan terbaik yang pernah kupush ke repo hidupku.",
    "Jangan pernah git reset --hard kenangan indah yang sudah pernah kita branch bersama.",
    "Cintaku padamu seperti kernel Linux, selalu open source, stabil, dan siap running 24/7.",
    "Error di kodingan bisa kudebug dengan mudah, tapi error saat melihat senyum manismu bikin otakku stuck selamanya."
]

    const quote = list[Math.floor(Math.random() * list.length)]
    const client = conn || sock
    const raw = (client && client.sock) || client
    const thumb = await getThumbUrl(THUMB_URL)
    const highQualityThumbnail = await createHighQualityThumbnail(raw, thumb)
    const invisible = '\u200B'.repeat(400)
    const caption = `乂  *Q U O T E S  H A C K E R*\n\n"${quote}"`

    await raw.sendMessage(
        m.chat,
        {
            text: `${URL}${invisible}\n\n${caption}`,
            linkPreview: {
                'matched-text': URL,
                matchedText: URL,
                canonicalUrl: URL,
                title: "「 𝐐𝐔𝐎𝐓𝐄𝐒 𝐇𝐀𝐂𝐊𝐄𝐑 」",
                description: "Cyberpunk & Hacker Thoughts",
                previewType: 0,
                jpegThumbnail: thumb,
                highQualityThumbnail,
                thumbnailUrl: THUMB_URL,
                linkPreviewMetadata: {
                    linkMediaDuration: 0,
                    socialMediaPostType: 4
                }
            },
            favicon: {
                url: THUMB_URL
            }
        },
        { quoted: global.fmeta || m }
    )
}

handler.help = ["quoteshacker"]
handler.tags = ["quotes"]
handler.command = /^(quoteshacker|heker|qtsh)$/i
handler.register = true
handler.limit = true


let cachedThumb = null
async function getThumbUrl(url) {
  if (cachedThumb) return cachedThumb
  try {
    const res = await fetch(url)
    const raw = Buffer.from(await res.arrayBuffer())

    cachedThumb = await sharp(raw)
      .resize(1280, 720, {
        fit: 'cover',
        position: 'center'
      })
      .jpeg({ quality: 90 })
      .toBuffer()
    return cachedThumb
  } catch {
    return Buffer.alloc(0)
  }
}

async function createHighQualityThumbnail(conn, thumb) {
  try {
    if (!thumb || !thumb.length) return null

    const { imageMessage } = await prepareWAMessageMedia(
      { image: thumb },
      {
        upload: (conn && (conn.waUploadToServer || (conn.sock && conn.sock.waUploadToServer))) || undefined,
        mediaTypeOverride: 'thumbnail-link'
      }
    )

    imageMessage.width = 1280
    imageMessage.height = 720

    return imageMessage
  } catch {
    return null
  }
}

module.exports = handler;
