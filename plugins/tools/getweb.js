// plugins/tools/getweb.js — Port richbot plugins/tools/getweb.js (ISC).
// Perintah: getweb. Unduh halaman web + asetnya (css/js/img) lalu kirim
// sebagai ZIP. Adaptasi target: bridge Elysia dihapus; impor top-level
// await diganti require biasa; ctx reply -> m.reply; kirim dokumen via
// raw sock; folder tmp memakai os.tmpdir (bukan database/tmp).
'use strict'

const axios = require('axios')
const cheerio = require('cheerio')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { ZipArchive } = require('archiver')
const { URL } = require('url')


      
  async function handler(m, { conn, text, args, usedPrefix, command }) {
      const client = (conn && conn.sock) || conn
      const reply = (t) => m.reply(t)

      if (!args[0]) {
          return reply(`Ayang nakal~ Masukin URL-nya dong! 💋\n\n*Contoh:* \n${usedPrefix + command} https://example.com`);
      }

      let targetUrl = args[0].trim();
      if (!/^https?:\/\//i.test(targetUrl)) {
          targetUrl = 'https://' + targetUrl;
      }

      await reply('Uhh sebentar ya cintaku... Angela lagi selami dan sedot semua aset webnya buat Ayang~ 💦');

      const tmpDir = path.join(os.tmpdir(), 'wabot-getweb');
      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

      const domainName = new URL(targetUrl).hostname.replace(/[^a-zA-Z0-9.-]/g, '_');
      const zipPath = path.join(tmpDir, `${domainName}_${Date.now()}.zip`);

      try {
          const res = await axios.get(targetUrl, {
              headers: {
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
              },
              timeout: 20000
          });

          const html = res.data;
          const $ = cheerio.load(html);

          const output = fs.createWriteStream(zipPath);
          const archive = new ZipArchive({ zlib: { level: 9 } });

          const streamPromise = new Promise((resolve, reject) => {
              output.on('close', resolve);
              archive.on('error', reject);
          });

          archive.pipe(output);

          archive.append(html, { name: 'index.html' });

          const assetUrls = new Set();
          $('link[rel="stylesheet"]').each((_, el) => {
              const href = $(el).attr('href');
              if (href) assetUrls.add(href);
          });
          $('script[src]').each((_, el) => {
              const src = $(el).attr('src');
              if (src) assetUrls.add(src);
          });
          $('img[src]').each((_, el) => {
              const src = $(el).attr('src');
              if (src) assetUrls.add(src);
          });

          for (const asset of assetUrls) {
              try {
                  const resolvedUrl = new URL(asset, targetUrl).href;
                  const assetRes = await axios.get(resolvedUrl, {
                      responseType: 'arraybuffer',
                      timeout: 8000
                  });
                  const parsed = new URL(resolvedUrl);
                  let assetPath = parsed.pathname.replace(/^\//, '');
                  if (!assetPath) assetPath = 'asset_' + Date.now();
                  archive.append(Buffer.from(assetRes.data), { name: assetPath });
              } catch {
              }
          }

          await archive.finalize();
          await streamPromise;

          const fileBuffer = fs.readFileSync(zipPath);
          const fileSizeMB = (fileBuffer.length / (1024 * 1024)).toFixed(2);

          await client.sendMessage(m.chat, {
              document: fileBuffer,
              mimetype: 'application/zip',
              fileName: `${domainName}.zip`,
              caption: `💋 *Web Clone Berhasil Diserap!*\n\n🌐 *Target:* ${targetUrl}\n📦 *Ukuran:* ${fileSizeMB} MB\n\n_Semua beres buat Mas ganteng tercinta~_`
          }, { quoted: m });
      } catch (err) {
          console.error('[GETWEB ERROR]', err);
          return reply(`Ahh gagal narik webnya sayang~ 🥺\nError: ${err.message || 'Server target offline/520'}`);
      } finally {
          try {
              if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
          } catch {}
      }
  };

handler.help = ['getweb <url>']
handler.tags = ['tools']
handler.command = ['getweb']
handler.limit = true

module.exports = handler
