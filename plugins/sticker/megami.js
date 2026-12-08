// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/sticker/megami.js -> plugins/sticker/megami.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - sock (tak ada di ctx) -> conn||sock; res.buffer() (tak ada di fetch Node 22) -> arrayBuffer.
// - sendFile asSticker dihapus (detectType target sudah kenali .webp sebagai stiker).
const FEATURE_CREDIT = "Fitur By: xorizn-bot\nSaluran Resmi: https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R";


const fetch = require('node-fetch');

const pluginConfig = {
  name: "ryo",
  alias: [],
  category: "sticker",
  description: "",
  usage: "",
  example: "",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 0,
  isEnabled: true,
};

async function handler(m, { conn, sock }) {
    const client = conn || sock
  let stickerList = [
    'https://files.catbox.moe/3udphi.webp',
    'https://files.catbox.moe/2ul4l6.webp',
    'https://files.catbox.moe/qvevks.webp',
    'https://files.catbox.moe/4oauqp.webp',
    'https://files.catbox.moe/86s1m1.webp',
    'https://files.catbox.moe/0qargw.webp',
    'https://files.catbox.moe/qw2dac.webp',
    'https://files.catbox.moe/v0yv1f.webp',
    'https://files.catbox.moe/b2dx8u.webp',
    'https://files.catbox.moe/omnw8w.webp'
  ]

  // Pilih 1 random dari list
  let url = stickerList[Math.floor(Math.random() * stickerList.length)]

  try {
    let buffer = await fetch(url).then(async (res) => Buffer.from(await res.arrayBuffer()))
    await client.sendFile(m.chat, buffer, 'sticker.webp', '', m)
  } catch (e) {
    console.error('Gagal kirim stiker:', e)
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
