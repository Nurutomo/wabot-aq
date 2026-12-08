// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/maker/cinematic.js -> plugins/maker/cinematic.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch A 2026-11-29] Adaptasi xorizn-bot src/engine/zenith/plugins/maker/cinematic.js (ISC).
// Export default {config,handler} tidak dikenali loader (dianggap bukan fungsi) -> export named. Deteksi media repo asal (m.isQuoted/m.hasQuotedMedia) -> cek mimetype target.

const h = require('../../lib/stage16-helpers.js')
const react = (sock, m, emoji) => h.react(sock, m, emoji)
const sharp = require('sharp');

const pluginConfig = {
  name: 'cinematic',
  alias: ['moody', 'darktone', 'nighttone', 'filterdark', 'flashmood', 'cine', 'drkt', 'nigh', 'filt', 'flas'],
  category: 'maker',
  description: 'Mengubah foto biasa menjadi Cinematic Dark Retro Flash Tone presisi',
  usage: '.cinematic (Kirim/Reply Foto)',
  example: '.cinematic',
  isEnabled: true,
};

function getMediaMessageAndMime(m) {
  const target = (m.quoted && h.isImage(m.quoted)) ? m.quoted : (h.isImage(m) ? m : null)
  return { isImage: Boolean(target), targetToDownload: target }
}

async function handler(m, { sock, prefix, command }) {
  const { isImage, targetToDownload } = getMediaMessageAndMime(m);

  if (!isImage) {
    return await sock.sendMessage(
      m.chat,
      { text: `⚠️ *Format Salah!*\n\n> Balas/Kirim foto dengan ketik *${prefix || '.'}${command}*` },
      { quoted: m }
    );
  }

  try {
    await react(sock, m, '🎞️');

    const inputBuffer = await targetToDownload.download();
    if (!inputBuffer) throw new Error('Gagal mengunduh foto.');

    const metadata = await sharp(inputBuffer).metadata();
    const width = metadata.width || 800;
    const height = metadata.height || 1200;

    // 1. Film Grain Overlay (Simulasi bintik kamera analog 35mm / CCD)
    const filmGrainSvg = Buffer.from(`
      <svg width="${width}" height="${height}">
        <filter id="noise">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"/>
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.07 0"/>
        </filter>
        <rect width="${width}" height="${height}" filter="url(#noise)" />
      </svg>
    `);

    // 2. Smooth Vignette Ultra (Penyebaran bayangan sudut yang pekat namun menyatu)
    const smoothVignetteSvg = Buffer.from(`
      <svg width="${width}" height="${height}">
        <defs>
          <radialGradient id="vignette" cx="50%" cy="50%" r="65%" fx="50%" fy="50%">
            <stop offset="30%" stop-color="#000000" stop-opacity="0" />
            <stop offset="75%" stop-color="#000000" stop-opacity="0.35" />
            <stop offset="100%" stop-color="#000000" stop-opacity="0.75" />
          </radialGradient>
        </defs>
        <rect width="${width}" height="${height}" fill="url(#vignette)" />
      </svg>
    `);

    // 3. Amber/Warm Tint Overlay (Efek warna hangat lampu malam / flash retro)
    const warmAmberTintSvg = Buffer.from(`
      <svg width="${width}" height="${height}">
        <rect width="${width}" height="${height}" fill="#ffaa33" opacity="0.06" />
      </svg>
    `);

    // Proses Layering & Adjustment Warna
    const processedBuffer = await sharp(inputBuffer)
      .sharpen({ sigma: 1.2 }) // Memperjelas tekstur pakaian & wajah
      .modulate({
        brightness: 0.88, // Menggelapkan nuansa keseluruhan secara halus
        saturation: 1.20, // Menghidupkan warna kulit & objek
      })
      .linear(1.35, -25) // High Contrast + Deep Crushed Shadow (Area hitam jadi pekat banget)
      .composite([
        { input: warmAmberTintSvg, blend: 'over' },
        { input: smoothVignetteSvg, blend: 'over' },
        { input: filmGrainSvg, blend: 'over' }
      ])
      .jpeg({ quality: 95 })
      .toBuffer();

    await sock.sendMessage(
      m.chat,
      { image: processedBuffer, caption: '✨ *Retro Night Flash Tone*' },
      { quoted: m }
    );

    await react(sock, m, '✅');

  } catch (err) {
    console.error('[CINEMATIC ERROR]', err);
    await react(sock, m, '❌');
    await sock.sendMessage(
      m.chat,
      { text: `❌ *Gagal memproses gambar:* ${err.message}` },
      { quoted: m }
    );
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
