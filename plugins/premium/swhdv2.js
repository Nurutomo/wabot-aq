// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/premium/swhdv2.js -> plugins/premium/swhdv2.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 11 Batch A (2026-11-29) dari xorizn-bot
// src/engine/zenith/plugins/premium/swhdv2.js — convert document/URL ke
// image/video HD (ffmpeg faststart / re-encode fallback).
// Perubahan vs sumber (agar jalan di target wabot-aq):
// - Panggilan m.react DIBUANG (3x): target tidak punya m.react.
// - m.isQuoted diganti m.quoted (2x): target tidak punya m.isQuoted;
//   `m.quoted` sudah ada di smsg target.
// - m.hasQuotedMedia DIBUANG dari cek hasMedia: tidak ada di target;
//   cek `m.quoted.mtype === 'documentMessage'` sudah mencakupnya.
// - `exec` ffmpeg dipertahankan: argumennya path temp berbasis timestamp
//   (bukan input chat); ffmpeg sudah terpasang di VPS (dipakai .saudio).
//   File temp dibersihkan di finally (sesuai sumber).
// - `sock.sendMessage(..., {quoted: m})` dipertahankan: di LegacyClient,
//   argumen ke-3 objek jatuh ke cabang default buildContent (konten terkirim
//   apa adanya, hanya quoting yang hilang — preseden Stage 10).
// Premium-only via bridge (pluginConfig.isPremium -> wrapped.premium),
// ditegakkan handler.js lewat lib/permission.js checkAccess.
const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const execPromise = promisify(exec);

const pluginConfig = {
  name: "swhdv2",
  alias: ["swhd2"],
  category: "Premium",
  description: "Convert document/URL to image/video (HD, Anti-Buffering & Heavy File Support)",
  usage: ".swhdv2 [caption] atau .swhdv2 <link_tourl>",
  example: "reply document atau masukkan link tourl dengan .swhdv2",
  isOwner: false,
  isPremium: true,
  isGroup: false,
  isPrivate: false,
  cooldown: 10,
  energi: 10,
  isEnabled: true,
};

async function handler(m, { sock, text, command, prefix }) {
  const fullText = (text || m.text || '').trim();
  
  // Cek apakah input berupa Link/URL (Tourl dari Catbox, Qu.ax, Uguu, Pone, dll)
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const urlMatch = fullText.match(urlRegex);

  const hasMedia = m.isMedia || (m.quoted && m.quoted.mtype === 'documentMessage') || urlMatch;

  if (!hasMedia) {
    return await sock.sendMessage(
      m.chat,
      {
        text: `⚠️ *Format Salah*\n\n` +
              `Contoh 1 (Reply Document):\nReply document video/image dengan caption \`${prefix || '.'}${command} [caption]\`\n\n` +
              `Contoh 2 (Pakai Link Tourl untuk file >30MB):\n\`${prefix || '.'}${command} https://qu.ax/xxx.mp4 [caption]\``,
      },
      { quoted: m }
    );
  }

  let inputPath = null;
  let outputPath = null;

  try {
    let buffer = null;
    let mimeType = '';
    let captionText = fullText;

    // --- OPSI A: INPUT BERUPA LINK / TOURL (Cocok untuk File Besar >30MB) ---
    if (urlMatch) {
      const mediaUrl = urlMatch[0];
      captionText = fullText.replace(mediaUrl, '').trim();

      const time = Date.now();
      inputPath = path.join('.', `input_url_${time}`);

      // Download Stream langsung ke file temp untuk menghemat RAM
      const response = await axios({
        method: 'get',
        url: mediaUrl,
        responseType: 'stream',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        },
        timeout: 120000 // Timeout 2 menit
      });

      const writer = fs.createWriteStream(inputPath);
      response.data.pipe(writer);

      await new Promise((resolve, reject) => {
        writer.on('finish', resolve);
        writer.on('error', reject);
      });

      mimeType = response.headers['content-type'] || '';

      // Tentukan mimetype berdasarkan ekstensi jika dari header tidak lengkap
      if (!mimeType || mimeType.includes('octet-stream')) {
        if (mediaUrl.match(/\.(mp4|mkv|mov|avi|webm)/i)) mimeType = 'video/mp4';
        else if (mediaUrl.match(/\.(jpg|jpeg|png|webp)/i)) mimeType = 'image/jpeg';
      }
    } 
    // --- OPSI B: INPUT BERUPA REPLY / ATTACHMENT DOCUMENT (Bawaan V1) ---
    else {
      buffer = m.quoted ? await m.quoted.download() : await m.download();
      
      mimeType = m.quoted 
        ? (m.quoted.mimetype || m.quoted.message?.documentMessage?.mimetype) 
        : (m.mimetype || m.message?.documentMessage?.mimetype);

      if (!mimeType) {
        throw new Error('Mimetype tidak ditemukan dari document.');
      }
    }

    // --- PROSES VIDEO ---
    if (mimeType.startsWith('video/') || (inputPath && !mimeType.startsWith('image/'))) {
      const time = Date.now();
      if (!inputPath) {
        inputPath = path.join('.', `input_${time}.mp4`);
        fs.writeFileSync(inputPath, buffer);
      }
      
      outputPath = path.join('.', `output_${time}.mp4`);

      // Fix Moov Atom metadata dengan FFmpeg faststart (Kualitas video tetap HD 100% / `-c copy`)
      try {
        await execPromise(`ffmpeg -i "${inputPath}" -c copy -movflags +faststart "${outputPath}" -y`);
      } catch (ffmpegErr) {
        // Fallback re-encode ultrafast jika video awal memakai codec aneh (misal H.265 / HEVC)
        await execPromise(`ffmpeg -i "${inputPath}" -vcodec libx264 -pix_fmt yuv420p -acodec aac -movflags +faststart "${outputPath}" -y`);
      }

      const videoBuffer = fs.readFileSync(outputPath);

      await sock.sendMessage(
        m.chat,
        {
          video: videoBuffer,
          mimetype: 'video/mp4',
          caption: captionText,
          ptv: false
        },
        { quoted: m }
      );
    } 
    // --- PROSES GAMBAR ---
    else if (mimeType.startsWith('image/')) {
      const imgBuffer = buffer || fs.readFileSync(inputPath);
      await sock.sendMessage(
        m.chat,
        {
          image: imgBuffer,
          mimetype: mimeType,
          caption: captionText,
        },
        { quoted: m }
      );
    } else {
      throw new Error(`Tipe media tidak didukung: ${mimeType}`);
    }
  } catch (err) {
    console.error('[SWHDV2 ERROR]', err);
    await sock.sendMessage(
      m.chat,
      {
        text: `❌ *Gagal convert document (V2)*\n\n> ${err.message}`,
      },
      { quoted: m }
    );
  } finally {
    // Bersihkan file sementara
    if (inputPath && fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
    if (outputPath && fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
