// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/colorgrade/cc3.js -> plugins/colorgrade/cc3.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch G 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage16-batchG.md).
// - export default objek -> named export (loader hanya membuka default
//   bila berupa fungsi; objek {config,handler} dibungkus via named export).
// - Deteksi media ditulis ulang untuk m target (mtype/msg, quoted.download);
//   kirim via socket mentah; m.react -> m.react?.(...).
const sharp = require('sharp');

const pluginConfig = {
  name: 'cc3',
  alias: ['cc3', 'cyberpunk', 'neoncity', 'cyb', 'neon'],
  category: 'colorgrade',
  description: 'Color Grading CC3 - Cyberpunk Neon Blue Pink',
  usage: '.cc3 (Kirim/Reply Foto)',
  example: '.cc3',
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
      .modulate({ brightness: 0.9, saturation: 1.5 })
      .linear(1.2, -10)
      .composite([{
        input: Buffer.from(`
          <svg width="${width}" height="${height}">
            <rect width="${width}" height="${height}" fill="#6600ff" opacity="0.15"/>
          </svg>
        `),
        blend: 'screen'
      }])
      .jpeg({ quality: 95 })
      .toBuffer();

    await raw.sendMessage(
      m.chat,
      { image: processedBuffer, caption: '✨ *Color Grade: CC3 (Cyberpunk Neon)*' },
      { quoted: m }
    );

    await m.react?.('✅');

  } catch (err) {
    console.error('[CC3 ERROR]', err);
    await m.react?.('❌');
    await raw.sendMessage(
      m.chat,
      { text: `❌ *Gagal memproses gambar:* ${err.message}` },
      { quoted: m }
    );
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
