// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/tools/cekvideo.js -> plugins/tools/cekvideo.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch C 2026-11-29] Top-level await import -> import statis (merusak require() loader, pelajaran Stage 12); reply tidak ada di ctx -> m.reply; alias video dipangkas (bentrok command video target); ffprobe via exec, path temp aman (os.tmpdir + random).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { exec } = require('node:child_process')
const { promisify } = require('node:util')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const crypto = require('node:crypto')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "cekvideo",
    alias: ["ckvd"],
    category: "tools",
    description: "cekvideo",
    usage: ".cekvideo",
    example: ".cekvideo",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 1,
    isEnabled: true
}

  const execPromise = promisify(exec);

  const formatBytes = (bytes, decimals = 2) => {
      if (!bytes || bytes === 0) return '0 Bytes';
      const k = 1024;
      const dm = decimals < 0 ? 0 : decimals;
      const sizes = ['Bytes', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const formatDuration = (seconds) => {
      const sec = Math.floor(seconds || 0);
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      if (h > 0) return `${h} jam ${m} mnt ${s} dtk`;
      if (m > 0) return `${m} mnt ${s} dtk`;
      return `${s} detik`;
  };

  async function handler(m, { usedPrefix, command }) {
      const reply = (...a) => m.reply(...a)
      const q = m.quoted ? m.quoted : m;
      const mime = (q.msg || q).mimetype || q.mtype || '';

      if (!/video|gif/.test(mime)) {
          return reply(`Kirim atau reply video/GIF dengan caption *${usedPrefix + command}*`);
      }

      reply(global.mess?.loading || '⏳ _Menganalisis metadata video..._');

      let tmpFile = null;
      try {
          const media = await q.download();
          if (!media || !Buffer.isBuffer(media)) {
              return reply('❌ ɢᴀɢᴀʟ mendownload media video.');
          }

          const tmpName = `vid_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
          tmpFile = path.join(os.tmpdir(), tmpName);
          await fs.promises.writeFile(tmpFile, media);

          const cmd = `ffprobe -v quiet -print_format json -show_format -show_streams "${tmpFile}"`;
          const { stdout } = await execPromise(cmd);
          const data = JSON.parse(stdout || '{}');

          const vStream = (data.streams || []).find(s => s.codec_type === 'video') || {};
          const aStream = (data.streams || []).find(s => s.codec_type === 'audio') || {};
          const fmt = data.format || {};

          const width = vStream.width || 0;
          const height = vStream.height || 0;
          const duration = parseFloat(fmt.duration || vStream.duration || 0);
          const fpsRaw = vStream.r_frame_rate || vStream.avg_frame_rate || '0/1';
          const [fNom, fDenom] = fpsRaw.split('/').map(Number);
          const fps = fDenom && fNom ? Math.round(fNom / fDenom) : '-';
          const vCodec = (vStream.codec_name || '-').toUpperCase();
          const aCodec = (aStream.codec_name || 'Tidak ada audio').toUpperCase();
          const bitRate = fmt.bit_rate ? `${Math.round(fmt.bit_rate / 1000)} kbps` : '-';
          const size = media.length ? formatBytes(media.length) : formatBytes(fmt.size || 0);
          const formatName = (fmt.format_long_name || fmt.format_name || 'MP4').split(',')[0];

          const totalPixels = width && height ? (width * height).toLocaleString('id-ID') : '-';
          const aspect = width && height ? `${(width / height).toFixed(2)} (${width}:${height})` : '-';

          const teks = `🎬 *VIDEO SPEC & METADATA IDENTIFIER*\n\n` +
              `• 📐 *Resolusi (Px):* ${width} x ${height} px\n` +
              `• 🔍 *Total Pixel:* ${totalPixels} Pixels\n` +
              `• 🖼️ *Aspect Ratio:* ${aspect}\n` +
              `• ⏱️ *⏱️ *ᴅᴜʀᴀsɪ:** ${formatDuration(duration)} (${duration.toFixed(1)}s)\n` +
              `• 🎞️ *Frame Rate (FPS):* ${fps} FPS\n` +
              `• 📦 *Format Container:* ${formatName}\n` +
              `• 🎥 *Video Codec:* ${vCodec}\n` +
              `• 🔊 *Audio Codec:* ${aCodec}\n` +
              `• ⚡ *Bitrate:* ${bitRate}\n` +
              `• 💾 *Ukuran File:* ${size}\n\n` +
              `_Identifikasi video berhasil!_`;

          reply(teks);
      } catch (err) {
          console.error('[cekvideo error]:', err);
          reply(`❌ ɢᴀɢᴀʟ membaca metadata video: ${err.message || err}`);
      } finally {
          if (tmpFile && fs.existsSync(tmpFile)) {
              await fs.promises.unlink(tmpFile).catch(() => null);
          }
      }
  };

  handler.category = 'tools';
module.exports = wrapRichbot(pluginConfig, handler)