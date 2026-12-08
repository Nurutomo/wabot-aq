// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/colorgrade/cc1.js -> plugins/colorgrade/cc1.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch G 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage16-batchG.md).
// - export default objek -> named export (loader hanya membuka default
//   bila berupa fungsi; objek {config,handler} dibungkus via named export).
// - Deteksi media ditulis ulang untuk m target (mtype/msg, quoted.download);
//   kirim via socket mentah; m.react -> m.react?.(...).
const sharp = require('sharp');

const pluginConfig = {
  name: 'cc1',
  alias: ['cc1', 'moody1', 'darkcinematic', 'drkc'],
  category: 'colorgrade',
  description: 'Color Grading CC1 - Dark Cinematic Moody',
  usage: '.cc1 (Kirim/Reply Foto)',
  example: '.cc1',
  isEnabled: true,
};

function getMediaMessageAndMime(m) {
  // m target: m.mtype + m.msg (bukan m.isQuoted/m.hasQuotedMedia); quoted
  // punya mtype/msg/mimetype + download(). Dokumen bergambar ikut dihitung.
  const q = m.quoted
  const qMime = q?.msg?.mimetype || q?.mimetype || ''
  if (q && (q.mtype === 'imageMessage' || q.mtype === 'documentMessage' || qMime.startsWith('image/'))) {
    return { isImage: qMime.startsWith('image/'), targetToDownload: q }
  }
  const ownMime = m.msg?.mimetype || m.mimetype || ''
  return {
    isImage: m.mtype === 'imageMessage' || (m.mtype === 'documentMessage' && ownMime.startsWith('image/')),
    targetToDownload: m
  }
}

async function handler(m, { sock, usedPrefix: prefix, command }) {
  const raw = sock.sock || sock
  const { isImage, targetToDownload } = getMediaMessageAndMime(m);

  if (!isImage) {
    return await raw.sendMessage(
      m.chat,
      { text: `⚠️ *Format Salah!*\n\n> Balas/Kirim foto dengan ketik *${prefix || '.'}${command}*` },
      { quoted: m }
    );
  }

  try {
    await m.react?.('🎨');

    const inputBuffer = await targetToDownload.download();
    if (!inputBuffer) throw new Error('Gagal mengunduh foto.');

    const metadata = await sharp(inputBuffer).metadata();
    const width = metadata.width || 800;
    const height = metadata.height || 1200;

    const processedBuffer = await sharp(inputBuffer)
      .modulate({ brightness: 0.85, saturation: 1.15 })
      .linear(1.25, -18)
      .composite([{
        input: Buffer.from(`
          <svg width="${width}" height="${height}">
            <rect width="${width}" height="${height}" fill="#001122" opacity="0.12"/>
            <defs>
              <radialGradient id="v" cx="50%" cy="50%" r="65%">
                <stop offset="40%" stop-color="#000000" stop-opacity="0" />
                <stop offset="100%" stop-color="#000000" stop-opacity="0.6" />
              </radialGradient>
            </defs>
            <rect width="${width}" height="${height}" fill="url(#v)" />
          </svg>
        `),
        blend: 'over'
      }])
      .jpeg({ quality: 95 })
      .toBuffer();

    await raw.sendMessage(
      m.chat,
      { image: processedBuffer, caption: '✨ *Color Grade: CC1 (Dark Cinematic)*' },
      { quoted: m }
    );

    await m.react?.('✅');

  } catch (err) {
    console.error('[CC1 ERROR]', err);
    await m.react?.('❌');
    await raw.sendMessage(
      m.chat,
      { text: `❌ *Gagal memproses gambar:* ${err.message}` },
      { quoted: m }
    );
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
