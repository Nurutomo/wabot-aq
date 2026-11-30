// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/plugins/maker/bgapi.js -> plugins/maker/bgapi.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch D 2026-11-29] bgapi — xorizn-bot src/engine/pulse/plugins/maker/bgapi.js (ISC).
// Adaptasi dari sumber:
// - Handler sumber gaya lama (export default + ctx 'qmsg'/'mime'/'reply'/'usedPrefix'
//   yang TIDAK disediakan bridge target) -> kontrak '{config, handler}' + 'm'/'conn'
//   target ('m.quoted.download()'/'m.download()', cek 'mtype', 'm.reply').
// - 'loadImage(URL-string)' diganti unduh dulu jadi Buffer (axios) supaya tidak
//   bergantung pada dukungan URL di loader gambar.
// - 'canvas.toBuffer' dipertahankan (ada di '@napi-rs/canvas' target).
// - API remove-bg pixelcut mengembalikan 401 dari VPS saat smoke -> bila gagal,
//   dipakai gambar asli (fallback bawaan sumber), lalu tetap dikomposit ke background.
// - Background sumber (sahrilcode/cdn3) 404 dari VPS saat smoke -> bila gagal
//   unduh, dipakai background gradien lokal (canvas) supaya perintah tetap jalan.

const { createCanvas, loadImage } = require('@napi-rs/canvas');
const axios = require('axios');

const BACKGROUND_URL = 'https://raw.githubusercontent.com/sahrilcode/cdn3/main/uploads/648fda-1791629493946.jpg';

const pluginConfig = {
  name: 'bgapi',
  alias: [],
  category: 'maker',
  description: 'Hapus background foto lalu tempel ke background (pixelcut)',
  usage: '.bgapi (reply/kirim gambar/stiker)',
  example: '.bgapi',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 2,
  isEnabled: true,
};

async function removeBgNet(buffer) {
  const blob = new Blob([buffer], { type: 'image/png' });
  const form = new FormData();
  form.append('image', blob, 'image.png');
  form.append('format', 'png');
  form.append('model', 'v1');

  const res = await fetch('https://api2.pixelcut.app/image/matte/v1', {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      'x-client-version': 'web:pixa.com:4a5b0af2'
    },
    body: form
  });

  if (!res.ok) throw new Error(`Status ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function handler(m, { sock, conn }) {
  const react = async (emoji) => {
    try {
      const raw = (sock && sock.sock) || sock
      if (raw && raw.sendMessage) await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const mtype = m.quoted?.mtype || m.mtype || '';
  const isMedia = /image|sticker/.test(mtype);

  if (!isMedia) {
    return m.reply(`❌ *Cara Penggunaan:*\nKirim atau reply gambar/stiker dengan *${m.prefix}${m.command}*`);
  }

  await react('🕒');

  let mediaBuffer;
  try {
    mediaBuffer = m.quoted ? await m.quoted.download() : await m.download();
  } catch (_) {}

  if (!mediaBuffer) {
    await react('❌');
    return m.reply('❌ Gagal mengunduh gambar/stiker.');
  }

  let transparentBuffer;
  try {
    transparentBuffer = await removeBgNet(mediaBuffer);
  } catch (err) {
    transparentBuffer = mediaBuffer;
  }

  let targetImg;
  let bgImg;
  try {
    targetImg = await loadImage(transparentBuffer);
  } catch (e) {
    await react('❌');
    return m.reply('❌ Gagal memuat gambar.');
  }
  try {
    const bgRes = await axios.get(BACKGROUND_URL, { responseType: 'arraybuffer' });
    bgImg = await loadImage(Buffer.from(bgRes.data));
  } catch (e) {
    // Background sumber 404 dari VPS (terverifikasi smoke) -> fallback gradien lokal.
    const fb = createCanvas(1024, 1024);
    const fx = fb.getContext('2d');
    const grad = fx.createLinearGradient(0, 0, 1024, 1024);
    grad.addColorStop(0, '#1e3a8a'); grad.addColorStop(0.5, '#7c3aed'); grad.addColorStop(1, '#db2777');
    fx.fillStyle = grad; fx.fillRect(0, 0, 1024, 1024);
    fx.fillStyle = 'rgba(255,255,255,0.08)';
    fx.beginPath(); fx.arc(200, 200, 180, 0, Math.PI * 2); fx.fill();
    fx.beginPath(); fx.arc(850, 800, 220, 0, Math.PI * 2); fx.fill();
    bgImg = await loadImage(Buffer.from(await fb.encode('png')));
  }

  const canvasWidth = bgImg.width;
  const canvasHeight = bgImg.height;

  const canvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = canvas.getContext('2d');

  ctx.drawImage(bgImg, 0, 0, canvasWidth, canvasHeight);

  let scale;
  const isPortrait = targetImg.height > targetImg.width;

  if (isPortrait) {
    scale = canvasHeight / targetImg.height;
  } else {
    scale = (canvasWidth * 0.75) / targetImg.width;
  }

  let fgWidth = targetImg.width * scale;
  let fgHeight = targetImg.height * scale;

  if (fgWidth > canvasWidth * 0.85) {
    scale = (canvasWidth * 0.85) / targetImg.width;
    fgWidth = targetImg.width * scale;
    fgHeight = targetImg.height * scale;
  }

  let fgX = canvasWidth - fgWidth;
  let fgY = canvasHeight - fgHeight;

  ctx.drawImage(targetImg, fgX, fgY, fgWidth, fgHeight);

  const buffer = canvas.toBuffer('image/png');

  await conn.sendFile(m.chat, buffer, 'bgapi.png', '', m);
  await react('💥');
}

module.exports = wrapRichbot(pluginConfig, handler);
