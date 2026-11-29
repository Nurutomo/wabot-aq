// lib/xdl.js — X/Twitter downloader via sssx.io (tanpa API key)
// Diadaptasi 2026-11-29 dari scraper WILLzzz Termux (~/workspace/wabot-pasted/x-downloader.js,
// sumber: https://whatsapp.com/channel/0029VbDzmSDGU3BEzv9qZA1U).
// Menggantikan backend xteam di plugins/downloader/twitter.js (backup twitter.js.bak.xteam).
// Alur: GET sssx.io (kumpulkan token `tt` hex-32 dari HTML + JS eksternal)
//   -> POST form (id, locale, tt, ts, source) -> parse link unduh ssscdn.io.
// Terbukti live dari VPS 2026-11-29: post SpaceX 2121715216597827756
//   -> 5 kualitas (4K 3840x2160 / 1080p / 720p / 360p / 480x270), token pertama langsung berhasil.
// PENTING: link ssscdn.io HANYA bisa diunduh dengan header Referer sssx.io
//   (tanpa Referer, stream gagal — dibuktikan ffprobe/curl) — karena itu
//   plugin mengunduh ke file lokal dulu (fetchToH264), bukan mengirim URL mentah.
// Video X aslinya H.264 (avc1); bila hasil probe bukan h264, ditranscode ke
//   H.264 (ffmpeg libx264 veryfast CRF 28, audio copy, faststart) agar bisa
//   jadi Status WhatsApp — pola yang sama dengan lib/y2mate.js.
// Hanya memakai stdlib Node (https/http/crypto/child_process/fs) — tanpa dep baru.
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { promisify } = require('util');
const { pipeline } = require('stream/promises');
const { URL } = require('url');
const execFileAsync = promisify(execFile);

const BASE = 'https://sssx.io/';
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36';

const md5 = s => crypto.createHash('md5').update(s).digest('hex');

function httpRequest(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request({
      hostname: u.hostname,
      port: u.port || (u.protocol === 'https:' ? 443 : 80),
      path: u.pathname + u.search,
      method,
      headers,
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.setTimeout(30000, () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

const getCookies = h =>
  (h['set-cookie'] || []).map(c => c.split(';')[0]).filter(Boolean).join('; ');

/* ---- Kumpulkan kandidat token `tt` dari HTML + semua JS eksternal ---- */
async function collectTokens(html, cookies) {
  const tokens = new Set();
  for (const p of [
    /name=["']tt["'][^>]*value=["']([a-f0-9]{32})["']/i,
    /value=["']([a-f0-9]{32})["'][^>]*name=["']tt["']/i,
    /["']tt["']\s*[:=]\s*["']([a-f0-9]{32})["']/i,
    /tt=([a-f0-9]{32})/i,
  ]) {
    const m = html.match(p);
    if (m) tokens.add(m[1]);
  }
  for (const m of html.matchAll(/\b[a-f0-9]{32}\b/g)) tokens.add(m[0]);
  const scripts = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)]
    .map(m => m[1]);
  for (const src of scripts) {
    try {
      const jsUrl = new URL(src, BASE).href;
      const r = await httpRequest(jsUrl, {
        headers: { 'User-Agent': UA, Referer: BASE, Cookie: cookies },
      });
      for (const m of r.body.matchAll(/\b[a-f0-9]{32}\b/g)) tokens.add(m[0]);
    } catch { /* abaikan */ }
  }
  return [...tokens];
}

/* ---- POST ke sssx.io ---- */
function attemptPost(link, tt, ts, cookies) {
  const body = new URLSearchParams({
    id: link, locale: 'en', tt, ts: String(ts), source: 'form',
  }).toString();
  return httpRequest(BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': UA,
      'Referer': BASE,
      'Hx-Request': 'true',
      'Hx-Target': 'target',
      'Hx-Current-Url': BASE,
      'Cookie': cookies,
      'Accept': 'text/html, */*; q=0.01',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    body,
  });
}

/* ---- Parse hasil HTML ---- */
function parseDownloads(html) {
  const out = [];
  const re = /<a[^>]*href=["'](https:\/\/ssscdn\.io\/[^"']+)["'][^>]*class=["'][^"']*download-btn[^"']*["'][^>]*>([\s\S]*?)<\/a>/g;
  for (const m of html.matchAll(re)) {
    const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const q = label.match(/(\d+)\s*x\s*(\d+)/);
    out.push({
      quality: label || 'Download',
      url: m[1],
      width: q ? parseInt(q[1], 10) : 0,
      height: q ? parseInt(q[2], 10) : 0,
    });
  }
  if (!out.length) {
    for (const m of html.matchAll(/href=["'](https:\/\/ssscdn\.io\/[^"']+)["']/g)) {
      out.push({ quality: 'Download', url: m[1], width: 0, height: 0 });
    }
  }
  return out;
}

/**
 * Ambil daftar link unduh sebuah post X/Twitter via sssx.io.
 * @param {String} link URL post (x.com/twitter.com/.../status/<id>)
 * @returns {Promise<{ downloads: [{ quality, url, width, height }] }>}
 */
async function xdl(link) {
  if (!/^https?:\/\/(?:www\.|mobile\.|m\.)?(?:twitter\.com|x\.com)\/[^/]+\/status\/\d+/i.test(link)) {
    throw new Error('Link X/Twitter tidak valid');
  }
  const home = await httpRequest(BASE, {
    headers: {
      'User-Agent': UA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (home.status !== 200) throw new Error('sssx.io tidak bisa dijangkau (HTTP ' + home.status + ')');
  const cookies = getCookies(home.headers);
  const tokens = await collectTokens(home.body, cookies);
  const ts = Math.floor(Date.now() / 1000);
  const candidates = [
    ...tokens,
    md5(link + ts),
    md5(ts + link),
    md5(link),
    md5('sssx' + ts),
    md5(ts + 'sssx'),
    '',
  ];
  for (const tt of candidates) {
    let res;
    try { res = await attemptPost(link, tt, ts, cookies); }
    catch { continue; }
    if (res.body && res.body.includes('ssscdn.io')) {
      const downloads = parseDownloads(res.body);
      if (downloads.length) return { downloads };
    }
  }
  throw new Error('Gagal mengambil video (sssx.io memakai token anti-bot / post tidak ada videonya)');
}

/**
 * Pilih kualitas terbaik: terbesar dengan lebar <= 1920 (1080p),
 * konsisten dengan standar .ytmp4; bila tidak ada, yang terkecil.
 */
function pickBest(downloads) {
  const sorted = [...downloads].sort((a, b) => b.width - a.width);
  return sorted.find(d => d.width > 0 && d.width <= 1920) || sorted[sorted.length - 1];
}

/**
 * Unduh URL ssscdn.io ke file lokal (wajib header Referer sssx.io),
 * lalu pastikan H.264 (transcode bila perlu) agar bisa jadi Status WA.
 * @returns {Promise<String>} path file lokal (pemanggil wajib hapus setelah terkirim)
 */
async function fetchToH264(url, tag = 'xdl') {
  const base = path.join(os.tmpdir(), `xdl-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);
  const src = base + '.src.mp4';
  const out = base + '.mp4';
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Referer: BASE },
    signal: AbortSignal.timeout(300000),
  });
  if (!res.ok || !res.body) throw new Error('Unduhan gagal: HTTP ' + res.status);
  await pipeline(res.body, fs.createWriteStream(src));
  let codec = '';
  try {
    const { stdout } = await execFileAsync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', src], { timeout: 30000 });
    codec = (stdout || '').trim().toLowerCase();
  } catch {}
  if (codec === 'h264') return src;
  try {
    await execFileAsync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-c:a', 'copy', '-movflags', '+faststart', out], { timeout: 600000 });
  } finally {
    try { fs.unlinkSync(src); } catch {}
  }
  return out;
}

module.exports = { xdl, pickBest, fetchToH264, BASE };
