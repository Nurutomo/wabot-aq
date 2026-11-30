// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/maker/iqc5.js -> plugins/maker/iqc5.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 16 Batch D 2026-11-29] iqc5 — richbot plugins/maker/iqc5.js (ISC).
// Adaptasi dari sumber:
// - Impor 'ElysiaRuntime' sumber tidak dipakai di badan plugin -> dibuang
//   (shim bridge richbot target juga tidak menyediakan runtime itu).
// - 'm.react' tidak ada di target -> helper reaksi via raw sock.
// - Kirim gambar via 'conn.sendFile' (quoted) ganti 'sock.sendMessage' gaya mentah.
// - Render murni lokal '@napi-rs/canvas' (toBuffer PNG), tanpa API eksternal.
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { createCanvas } = require('@napi-rs/canvas')

const { wrapRichbot } = require('../../lib/richbot-wrap')
  const FEATURE_CREDIT = "Fitur By: Elysia Assistant MD";

  const pluginConfig = {
      name: 'iqc5',
      alias: ['qc5'],
      category: "maker",
      description: 'Membuat Fake Quote iOS style tanpa API eksternal.',
      usage: '.iqc5 [text/reply]',
      isOwner: false,
      isPremium: false,
      isGroup: false,
      isPrivate: false,
      cooldown: 5,
      energi: 2,
      isEnabled: true,
  };

  const WIDTH = 1080;
  const PAD = 56;
  const BG = '#f2f2f7';
  const BUBBLE = '#ffffff';
  const TEXT = '#111111';
  const MUTED = '#777777';
  const BLUE = '#0a84ff';

  function wrapText(ctx, text, maxWidth, font) {
      ctx.font = font;
      const words = String(text).trim().split(/\s+/);
      const lines = [];
      let line = '';

      for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width <= maxWidth) {
              line = test;
              continue;
          }
          if (line) lines.push(line);
          line = word;
      }
      if (line) lines.push(line);
      return lines.length ? lines : [''];
  }

  function roundedRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
  }

  function getClock() {
      return new Intl.DateTimeFormat('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
      }).format(new Date()).replace('.', ':');
  }

  async function buildIqc(text) {
      const ctx0 = createCanvas(WIDTH, 900);
      const g = ctx0.getContext('2d');
      g.fillStyle = BG;
      g.fillRect(0, 0, WIDTH, 900);

      g.fillStyle = '#000000';
      g.font = 'bold 31px sans-serif';
      g.fillText('9:41', PAD, 54);

      g.font = 'bold 24px sans-serif';
      g.fillText('LTE', WIDTH - 150, 54);
      g.fillText('100%', WIDTH - 92, 54);

      const bubbleX = PAD;
      const bubbleY = 115;
      const bubbleW = WIDTH - PAD * 2;
      const textFont = '38px sans-serif';
      const lines = wrapText(g, text, bubbleW - 64, textFont);
      const lineHeight = 52;
      const bubbleH = Math.max(160, 86 + lines.length * lineHeight);

      g.fillStyle = BUBBLE;
      roundedRect(g, bubbleX, bubbleY, bubbleW, bubbleH, 38);
      g.fill();

      g.fillStyle = BLUE;
      g.font = 'bold 25px sans-serif';
      g.fillText('Elysia Assistant', bubbleX + 34, bubbleY + 46);

      g.fillStyle = TEXT;
      g.font = textFont;
      lines.forEach((line, i) => {
          g.fillText(line, bubbleX + 34, bubbleY + 104 + i * lineHeight);
      });

      const footerY = bubbleY + bubbleH - 26;
      g.fillStyle = MUTED;
      g.font = '23px sans-serif';
      const clock = getClock();
      g.fillText(clock, WIDTH - PAD - 105, footerY);
      g.fillText('✓✓', WIDTH - PAD - 54, footerY);

      return ctx0.toBuffer('image/png');
  }

  async function handler(m, { sock, conn, text }) {
  const react = async (emoji) => {
    try {
      const raw = (sock && sock.sock) || sock
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }

      const targetText = String(text || m.quoted?.text || '').trim();

      if (!targetText) {
          return m.reply(
              `💬 *FAKE QUOTE iOS*\n\n` +
              `Gunakan:\n` +
              `• ${m.prefix}iqc5 teks kamu\n` +
              `• Reply pesan teks lalu ${m.prefix}iqc\n\n` +
              `Fitur ini bekerja lokal tanpa API eksternal.`,
          );
      }

      try {
          await react('⏳');
          const imageBuffer = await buildIqc(targetText);
          await conn.sendFile(m.chat, imageBuffer, 'iqc5.png', '✨ IQC generated', m);
          await react('✅');
      } catch (error) {
          console.error('[IQC Plugin Error]', error);
          await react('❌');
          await m.reply('❌ Gagal membuat IQC. Silakan coba lagi.');
      }
  }
module.exports = wrapRichbot(pluginConfig, handler)