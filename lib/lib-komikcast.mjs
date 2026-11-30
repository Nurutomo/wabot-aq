#!/usr/bin/env node
/**
 * Scraper Manga, Mahwa Anime Search And Download
 * Creator : WILLzzz Termux
 * Sumber : https://whatsapp.com/channel/0029VbDyRog9WtBzxSrGmF1H
 * Base : komikcast.info
 *
 * CATATAN ADAPTASI (2026-11-29, worker komikcast):
 * File ini adalah SALINAN VERBATIM scraper asli /root/wabot/tmp/komik-test/komikcast.js
 * (ESM, native fetch, tanpa dep eksternal), hanya ditambah blok komentar ini.
 * Dipakai sebagai lib ESM oleh plugin bot WhatsApp wabot-aq
 * ~/workspace/komik-adapt/komikcast.js (CommonJS, via dynamic import()).
 * Blok CLI di bawah dijaga isMain(), jadi saat di-import TIDAK menjalankan CLI.
 *
 * CLI:
 *  # CARI
 * node komikcast.js search "Hunter X"
 * node komikcast.js search "Hunter X" --category all --limit 5

# DETAIL (info, genre, daftar chapter, rekomendasi)
 * node komikcast.js manga hunter-x-hunterhunter-x-hunter
 * node komikcast.js mahwa sss-class-suicide-hunter
 * node komikcast.js mahwa sss-class-suicide-hunter --limit 20    # hanya 20 chapter terbaru
 * node komikcast.js manga https://komikcast.info/manga/hunter-x-hunterhunter-x-hunter   # URL juga boleh

# DAFTAR URL GAMBAR SATU CHAPTER (tanpa mengunduh)
 * node komikcast.js chapter hunter-x-hunterhunter-x-hunter 117
 * node komikcast.js chapter sss-class-suicide-hunter 1

# DOWNLOAD FOTO PER CHAPTER
 * node komikcast.js download manga hunter-x-hunterhunter-x-hunter --chapter 117
 * node komikcast.js download mahwa sss-class-suicide-hunter --chapter 1-20
 * node komikcast.js download mahwa sss-class-suicide-hunter --chapter 1,3,5-7
 * node komikcast.js download mahwa sss-class-suicide-hunter --chapter all --dir downloads

# DOWNLOAD COVER + detail.json SATU KOMIK
 * node komikcast.js download sss-class-suicide-hunter --dir downloads

# DOWNLOAD URL GAMBAR LANGSUNG
 * node komikcast.js download <url1> <url2> --dir downloads/tes
 * node komikcast.js download --file urls.txt --dir downloads/chapter-1
 *
**/
import { realpathSync } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/* =============================== konstanta =============================== */
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const NET_CODES = new Set(['ECONNRESET', 'ETIMEDOUT', 'ECONNREFUSED', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET', 'UND_ERR_HEADERS_TIMEOUT']);
const RETRY_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const BLOCK_RE = /(captcha|cf-chl|just a moment|attention required|access denied|unusual traffic|verify you are human|enable javascript and cookies)/i;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const jitter = (ms) => ms + Math.random() * ms * 0.3;
const log = (...a) => console.error('[scraper]', ...a);

export class ScrapeError extends Error {
  constructor(message, { code = 'SCRAPE_ERROR', status, url, cause } = {}) {
    super(message, { cause });
    this.name = 'ScrapeError';
    this.code = code;
    this.status = status;
    this.url = url;
  }
}

/* ============================ helper pembersih ============================ */
/** Rapikan teks: nbsp → spasi, spasi berlebih → satu, trim. Kosong → null. */
export const cleanText = (s) => {
  const t = String(s ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
  return t || null;
};

/** URL absolut dari href relatif / protocol-relative. Kosong, #, javascript: → null. */
export function absUrl(href, base) {
  if (!href || /^\s*(#|javascript:|mailto:|tel:|data:)/i.test(href)) return null;
  try { return new URL(href.trim(), base).href; } catch { return null; }
}

/** "Rp 15.000" → 15000, "$1,299.99" → 1299.99, "4,5" → 4.5, "1.234.567" → 1234567. Gagal → null. */
export function toNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return null;
  const dots = (s.match(/\./g) || []).length;
  const commas = (s.match(/,/g) || []).length;
  if (dots && commas) {
    const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    s = s.split(dec === '.' ? ',' : '.').join('').replace(dec, '.');
  } else if (dots > 1 || commas > 1) s = s.replace(/[.,]/g, '');
  else if (dots === 1 || commas === 1) {
    const sep = dots ? '.' : ',';
    const [a, b] = s.split(sep);
    s = b.length === 3 && a.length >= 1 && a.length <= 3 && !a.startsWith('0') ? a + b : `${a}.${b}`;
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** "1.2K" → 1200, "3,4jt" → 3400000, "15.000" → 15000, "12 rb" → 12000. Gagal → null. */
export function parseCount(v) {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').trim().toLowerCase().replace(/\s+/g, '');
  const m = /^([\d.,]+)(k|rb|ribu|m|jt|juta|b|miliar)?$/.exec(s);
  if (!m) return null;
  const mult = { k: 1e3, rb: 1e3, ribu: 1e3, m: 1e6, jt: 1e6, juta: 1e6, b: 1e9, miliar: 1e9 }[m[2]];
  const n = m[2] ? Number(m[1].replace(',', '.')) : toNumber(m[1]);
  if (n === null || !Number.isFinite(n)) return null;
  return mult ? Math.round(n * mult) : n;
}

/** Buang item duplikat (kunci default: JSON item; lebih baik beri key unik mis. (x) => x.url). */
export function dedupe(items, key = (x) => JSON.stringify(x)) {
  const seen = new Set();
  return items.filter((it) => { const k = key(it); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Jalankan fn untuk tiap item dengan batas konkurensi (tanpa dependency). */
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx], idx); }
  }));
  return out;
}

/* ================================== HTTP ================================== */
const jars = new Map(); // host → Map(nama → nilai): cookie sesi sederhana

function jarHeader(url, explicit) {
  const jar = jars.get(new URL(url).host);
  if (!jar?.size) return explicit;
  const have = new Set((explicit ?? '').split(';').map((c) => c.split('=')[0].trim()).filter(Boolean));
  const extra = [...jar].filter(([k]) => !have.has(k)).map(([k, v]) => `${k}=${v}`);
  return [explicit, ...extra].filter(Boolean).join('; ');
}
function storeCookies(url, res) {
  const list = res.headers.getSetCookie?.() ?? [];
  if (!list.length) return;
  const host = new URL(url).host;
  const jar = jars.get(host) ?? new Map();
  for (const c of list) {
    const [pair] = c.split(';');
    const i = pair.indexOf('=');
    if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
  jars.set(host, jar);
}

/**
 * SATU-SATUNYA tempat yang memanggil jaringan. Ganti isi fungsi ini untuk memakai axios / got / undici (proxy)
 * tanpa mengubah requestFull() — contoh siap pakai di references/modules.md.
 * Kontrak: kembalikan { status, url, headers: objek Headers (get, getSetCookie), buf: Uint8Array }.
 */
async function send(target, { method, headers, body, signal }) {
  const res = await fetch(target, { method, headers, body, redirect: 'follow', signal });
  return { status: res.status, url: res.url || target.href, headers: res.headers, buf: new Uint8Array(await res.arrayBuffer()) };
}

function decodeBody(buf, contentType) {
  let cs = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  if (!cs) cs = /<meta[^>]+charset=["']?([\w-]+)/i.exec(Buffer.from(buf.subarray(0, 2048)).toString('latin1'))?.[1];
  try { return new TextDecoder(cs || 'utf-8').decode(buf); } catch { return new TextDecoder('utf-8').decode(buf); }
}

function retryDelay(res, attempt) {
  const ra = res?.headers.get('retry-after');
  if (ra) {
    const secs = Number(ra);
    if (secs >= 0) return Math.min(secs * 1000, 30000);
    const at = Date.parse(ra);
    if (!Number.isNaN(at)) return Math.min(Math.max(at - Date.now(), 0), 30000);
  }
  return Math.min(jitter(1000 * 2 ** attempt), 12000);
}

/**
 * HTTP client lengkap: timeout, retry eksponensial + Retry-After, cookie sesi, charset, deteksi blocked.
 * opts: { method, headers, body, query, json, retries=3, timeout=15000, session=true }
 * Mengembalikan { status, headers, url, text, data } — data = JSON terparse bila json:true.
 */
export async function requestFull(url, opts = {}) {
  const { method = 'GET', headers = {}, query, json = false, retries = 3, timeout = 15000, session = true } = opts;
  let { body } = opts;
  const target = new URL(url);
  for (const [k, v] of Object.entries(query ?? {})) if (v != null) target.searchParams.set(k, String(v));
  const hdr = {
    'user-agent': UA,
    accept: json ? 'application/json, text/plain, */*' : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'accept-language': 'en-US,en;q=0.9',
    ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
  };
  if (body && typeof body === 'object' && !(body instanceof URLSearchParams) && !(body instanceof FormData) && !ArrayBuffer.isView(body)) {
    body = JSON.stringify(body);
    hdr['content-type'] ??= 'application/json';
  }
  const noBody = ['GET', 'HEAD'].includes(method.toUpperCase());

  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    let res;
    try {
      if (session) { const c = jarHeader(target.href, hdr.cookie); if (c) hdr.cookie = c; }
      res = await send(target, { method, headers: hdr, body: noBody ? undefined : body, signal: ctrl.signal, timeout });
      if (session) storeCookies(target.href, res);
      const text = decodeBody(res.buf, res.headers.get('content-type') || '');

      if (RETRY_STATUS.has(res.status)) throw new ScrapeError(`HTTP ${res.status}`, { code: 'RETRYABLE', status: res.status, url: target.href });
      const blocked = res.headers.get('cf-mitigated') === 'challenge' || (BLOCK_RE.test(text.slice(0, 5000)) && text.length < 30000);
      if (blocked) throw new ScrapeError(`Kemungkinan diblokir anti-bot (HTTP ${res.status})`, { code: 'BLOCKED', status: res.status, url: target.href });
      if (res.status < 200 || res.status >= 300) throw new ScrapeError(`HTTP ${res.status}`, { code: res.status === 403 ? 'BLOCKED' : 'HTTP_ERROR', status: res.status, url: target.href });

      let data = null;
      if (json) {
        try { data = JSON.parse(text); } catch (e) {
          throw new ScrapeError(`Response bukan JSON valid (kemungkinan HTML/blocked): ${text.slice(0, 120).replace(/\s+/g, ' ')}`, { code: 'BAD_JSON', status: res.status, url: target.href, cause: e });
        }
      }
      return { status: res.status, headers: res.headers, url: res.url, text, data };
    } catch (e) {
      lastErr = e;
      const retryable = e.code === 'RETRYABLE' || e.name === 'AbortError' || NET_CODES.has(e.cause?.code) || NET_CODES.has(e.code);
      if (!retryable || attempt === retries) break;
      const wait = retryDelay(e.code === 'RETRYABLE' ? res : null, attempt);
      log(`retry ${attempt + 1}/${retries} dalam ${Math.round(wait)}ms — ${e.message}`);
      await sleep(wait);
    } finally {
      clearTimeout(timer);
    }
  }
  if (lastErr instanceof ScrapeError) throw lastErr;
  const aborted = lastErr?.name === 'AbortError';
  throw new ScrapeError(aborted ? `Timeout ${timeout}ms` : (lastErr?.cause?.code ?? lastErr?.message ?? 'Network error'), {
    code: aborted ? 'TIMEOUT' : 'NETWORK', url: target.href, cause: lastErr,
  });
}

/** Versi ringkas: kembalikan body (teks) atau JSON terparse bila json:true. */
export async function request(url, opts = {}) {
  const r = await requestFull(url, opts);
  return opts.json ? r.data : r.text;
}

/** Lempar error jika hasil kosong / field wajib kosong → mencegah gagal diam-diam. */
export function validate(data, required = [], { min = 1 } = {}) {
  const items = Array.isArray(data) ? data : [data];
  if (items.length < min || items.every((it) => it == null)) throw new ScrapeError('Hasil kosong — selector/endpoint kemungkinan berubah', { code: 'EMPTY_RESULT' });
  const missing = required.filter((k) => items.every((it) => it?.[k] == null || it?.[k] === ''));
  if (missing.length) throw new ScrapeError(`Field wajib kosong: ${missing.join(', ')}`, { code: 'EMPTY_RESULT' });
  return data;
}

/**
 * Telusuri halaman berurutan. parsePage(url, i) → { items, next }.
 * Berhenti bila: tak ada next, batas maxPages, URL berulang, atau halaman tanpa item baru.
 */

/* ======================= FORMAT HASIL (envelope) ======================= */
// style 'wrapped' → { status, source, fetchedAt, count, result }.  'raw' → hanya hasilnya (flag --raw).
// Bila user memberi file contoh dengan bentuk hasil lain (mis. ada "creator"), tiru persis di sini (references/output-style.md).
export const OUTPUT = { style: 'wrapped', creator: undefined };
export function toOutput(result, source) {
  if (OUTPUT.style === 'raw') return result;
  return {
    status: true,
    ...(OUTPUT.creator ? { creator: OUTPUT.creator } : {}),
    source,
    fetchedAt: new Date().toISOString(),
    count: Array.isArray(result) ? result.length : 1,
    result,
  };
}


/* ====================== BAGIAN KOMIKCAST ====================== */
// Sumber: sampel respons asli (search.txt, mahwa.txt, manga.txt). Tidak ada selector HTML: semuanya JSON.
//  - Search : GET /api/search?q=<kata>&category=all  → array hasil
//  - Detail : GET /manga/<slug> dengan header Inertia (X-Inertia: true) → JSON { component: "Manga/Show", props: { manga, ... } }
//    "mahwa" (manhwa) dan "manga" memakai endpoint & bentuk data yang sama; bedanya hanya field `type`.
export const BASE = process.env.KOMIKCAST_BASE || 'https://komikcast.info';
// Versi aset Inertia dari sampel. Bila situs deploy ulang, server membalas 409; kode otomatis mengambil versi baru dari HTML.
const INERTIA_VERSION = process.env.KOMIKCAST_INERTIA_VERSION || '0eb416e6e6e91943992bd292d00103dd';
const versions = new Map(); // origin → versi terakhir yang berhasil

const orNull = (v) => (v == null || v === '' || v === '-' ? null : v);
const num = (v) => (v == null || v === '' ? null : toNumber(v));
const iso = (v) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null; };
const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
// Buang field kosong (null / array kosong) — dipakai di detail agar tiap komik hanya memuat field yang benar-benar ada.
const prune = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && !(Array.isArray(v) && v.length === 0)));

/* ------------------------------ SEARCH ------------------------------ */
function mapSearchItem(it, origin) {
  // Field rating/bookmark hanya muncul untuk item anime di sampel (komik tidak punya) → sengaja tidak dimasukkan,
  // supaya bentuk hasil konsisten antar item.
  return compact({
    id: it.id ?? null,
    title: cleanText(it.title),
    slug: it.slug ?? null,
    url: absUrl(it.url, origin),
    poster: absUrl(it.poster, origin),
    type: orNull(it.type),
    status: orNull(it.status),
    category: orNull(it.category),
    genres: Array.isArray(it.genres) ? it.genres : [],
    views: num(it.views_count),
  });
}

/** Cari komik/anime. category: 'all' (terverifikasi di sampel); nilai lain diteruskan apa adanya. */
export async function search(query, { category = 'all', limit, base = BASE } = {}) {
  const q = cleanText(query);
  if (!q) throw new ScrapeError('Kata kunci pencarian kosong', { code: 'BAD_INPUT' });
  const origin = new URL(base).origin;
  const r = await requestFull(`${origin}/api/search`, {
    json: true,
    query: { q, category },
    headers: { accept: '*/*', referer: `${origin}/`, 'x-requested-with': 'XMLHttpRequest' },
  });
  if (!Array.isArray(r.data)) throw new ScrapeError('Bentuk respons search berubah (bukan array)', { code: 'EMPTY_RESULT', url: r.url });
  const items = dedupe(r.data.map((it) => mapSearchItem(it, origin)).filter((x) => x.title), (x) => `${x.category}:${x.id}`);
  return limit ? items.slice(0, limit) : items;
}

/* ------------------------------ DETAIL ------------------------------ */
export function slugFrom(input) {
  const s = String(input ?? '').trim();
  const m = /\/manga\/([^/?#]+)/i.exec(s) ?? (/^[\w.-]+$/.test(s) ? [null, s] : null);
  if (!m) throw new ScrapeError(`Slug/URL komik tidak valid: "${s}"`, { code: 'BAD_INPUT' });
  return decodeURIComponent(m[1]);
}

async function readVersionFromHtml(url) {
  // Cadangan bila server menolak versi lama (409). Pola `version` adalah bagian baku protokol Inertia (data-page).
  const r = await requestFull(url, { headers: { accept: 'text/html,application/xhtml+xml' } });
  const m = /(?:"|&quot;)version(?:"|&quot;)\s*:\s*(?:"|&quot;)([A-Za-z0-9._-]+)/.exec(r.text);
  return m?.[1] ?? null;
}

async function fetchInertia(url, origin, extraHeaders = {}) {
  let version = versions.get(origin) ?? INERTIA_VERSION;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await requestFull(url, {
        json: true,
        headers: {
          accept: 'text/html, application/xhtml+xml',
          'x-inertia': 'true',
          'x-inertia-version': version,
          'x-requested-with': 'XMLHttpRequest',
          referer: `${origin}/`,
          ...extraHeaders,
        },
      });
      versions.set(origin, version);
      return r.data;
    } catch (e) {
      if (e.status === 409 && attempt === 0) {
        const fresh = await readVersionFromHtml(url);
        if (fresh && fresh !== version) { log(`versi Inertia berubah → ${fresh}`); version = fresh; continue; }
      }
      throw e;
    }
  }
  throw new ScrapeError('Gagal sinkron versi Inertia', { code: 'BLOCKED', url });
}

function mapChapter(c) {
  return compact({
    id: c.id ?? null,
    title: cleanText(c.title),
    number: num(c.chapter_number),
    slug: c.slug ?? null,
    views: num(c.views_count),
    publishedAt: iso(c.created_at),
  });
}

function mapRelated(m, origin) {
  const last = m.last_chapter;
  return compact({
    id: m.id ?? null,
    title: cleanText(m.title),
    slug: m.slug ?? null,
    url: m.slug ? `${origin}/manga/${m.slug}` : null,
    poster: absUrl(m.poster, origin),
    type: orNull(m.type),
    status: orNull(m.status),
    rating: num(m.rating),
    views: num(m.views_count),
    genres: (m.genres ?? []).map((g) => g.name).filter(Boolean),
    lastChapter: last ? { title: cleanText(last.title), number: num(last.chapter_number), updatedAt: iso(last.updated_at) } : null,
  });
}

/** Ambil detail satu komik (manga / manhwa / manhua) dari slug atau URL. */
export async function getDetail(input, { limit, base } = {}) {
  const raw = String(input ?? '').trim();
  const origin = new URL(/^https?:\/\//i.test(raw) ? raw : (base || BASE)).origin;
  const slug = slugFrom(raw);
  const url = `${origin}/manga/${encodeURIComponent(slug)}`;
  const page = await fetchInertia(url, origin);
  if (page?.component !== 'Manga/Show' || !page?.props?.manga) {
    throw new ScrapeError(`Halaman bukan detail komik (component: ${page?.component ?? 'tidak ada'})`, { code: 'EMPTY_RESULT', url });
  }
  const p = page.props;
  const m = p.manga;

  // urut dari chapter terbaru; chapter desimal (mis. 151.5) dipertahankan sebagai number
  const chapters = dedupe((m.chapters ?? []).map(mapChapter), (c) => c.id ?? c.slug).sort((a, b) => (b.number ?? 0) - (a.number ?? 0));
  const first = p.firstChapter ? mapChapter(p.firstChapter) : chapters.at(-1) ?? null;

  const detail = prune({
    id: m.id ?? null,
    title: cleanText(m.title),
    alternativeTitles: String(m.alternative_titles ?? '').split(/\r?\n/).map(cleanText).filter(Boolean),
    slug: m.slug ?? slug,
    url,
    type: orNull(m.type),
    status: orNull(m.status),
    author: orNull(cleanText(m.author)),
    artist: orNull(cleanText(m.artist)),
    studio: orNull(cleanText(m.studio)),
    releaseYear: num(m.release_year),
    synopsis: cleanText(m.synopsis),
    poster: absUrl(m.poster, origin),
    genres: (m.genres ?? []).map((g) => g.name).filter(Boolean),
    rating: num(m.rating),
    ratingCount: num(m.ratings_count ?? p.totalRaters),
    views: num(m.views_count),
    bookmarkCount: num(p.bookmarkCount),
    rank: num(p.mangaRank),
    createdAt: iso(m.created_at),
    updatedAt: iso(m.updated_at),
    chapterCount: chapters.length,
    firstChapter: first,
    latestChapter: chapters[0] ?? null,
    chapters: limit ? chapters.slice(0, limit) : chapters,
    related: (p.relatedMangas ?? []).map((x) => mapRelated(x, origin)),
  });
  return validate(detail, ['title', 'slug']);
}

/** Detail untuk manga (Jepang). Peringatan ke stderr bila tipenya ternyata lain; data tetap dikembalikan. */
export async function manga(input, opts) {
  const d = await getDetail(input, opts);
  if (d.type && d.type !== 'Manga') log(`catatan: tipe komik ini "${d.type}", bukan Manga`);
  return d;
}

/** Detail untuk mahwa/manhwa (Korea). Peringatan ke stderr bila tipenya ternyata lain; data tetap dikembalikan. */
export async function mahwa(input, opts) {
  const d = await getDetail(input, opts);
  if (d.type && d.type !== 'Manhwa') log(`catatan: tipe komik ini "${d.type}", bukan Manhwa`);
  return d;
}

/* ------------------------------ DOWNLOAD ------------------------------ */
const EXT_BY_TYPE = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' };
const safeName = (n) => n.replace(/[^\w.-]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'file';

/** Unduh satu berkas biner (gambar/cover) ke `dir`. Retry + timeout; menolak balasan HTML (indikasi blokir). */
export async function downloadFile(url, dir, { name, referer = `${BASE}/`, retries = 3, timeout = 30000 } = {}) {
  const target = new URL(url);
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    let res;
    try {
      res = await send(target, { method: 'GET', headers: { 'user-agent': UA, accept: 'image/avif,image/webp,image/*,*/*;q=0.8', referer }, signal: ctrl.signal });
      const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (RETRY_STATUS.has(res.status)) throw new ScrapeError(`HTTP ${res.status}`, { code: 'RETRYABLE', status: res.status, url });
      if (res.status < 200 || res.status >= 300) throw new ScrapeError(`HTTP ${res.status}`, { code: res.status === 403 ? 'BLOCKED' : 'HTTP_ERROR', status: res.status, url });
      if (type.includes('text/html') || !res.buf.length) throw new ScrapeError(`Balasan bukan berkas (content-type: ${type || 'kosong'}, ${res.buf.length} byte)`, { code: 'BAD_FILE', status: res.status, url });
      let file = safeName(name ?? decodeURIComponent(basename(target.pathname)));
      if (!extname(file)) file += EXT_BY_TYPE[type] ?? extname(target.pathname);
      await mkdir(dir, { recursive: true });
      const path = join(dir, file);
      await writeFile(path, res.buf);
      return { url, path, bytes: res.buf.length, contentType: type || null };
    } catch (e) {
      lastErr = e;
      const retryable = e.code === 'RETRYABLE' || e.name === 'AbortError' || NET_CODES.has(e.cause?.code) || NET_CODES.has(e.code);
      if (!retryable || attempt === retries) break;
      const wait = retryDelay(null, attempt);
      log(`retry unduh ${attempt + 1}/${retries} dalam ${Math.round(wait)}ms — ${e.message}`);
      await sleep(wait);
    } finally { clearTimeout(timer); }
  }
  if (lastErr instanceof ScrapeError) throw lastErr;
  throw new ScrapeError(lastErr?.name === 'AbortError' ? `Timeout ${timeout}ms` : (lastErr?.cause?.code ?? lastErr?.message ?? 'Network error'), { code: lastErr?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK', url, cause: lastErr });
}

/** Unduh banyak URL (mis. halaman chapter) ke `dir`, bernomor sesuai urutan: 001-<nama>.jpg. Gagal satu tidak menghentikan yang lain. */
export async function downloadAll(urls, dir, { concurrency = 3, referer } = {}) {
  const list = dedupe(urls.map((u) => String(u).trim()).filter(Boolean));
  const pad = String(list.length).length < 3 ? 3 : String(list.length).length;
  const out = await mapLimit(list, concurrency, async (url, i) => {
    try {
      await sleep(jitter(150));
      return await downloadFile(url, dir, { referer, name: `${String(i + 1).padStart(pad, '0')}-${safeName(decodeURIComponent(basename(new URL(url).pathname)))}` });
    } catch (e) {
      log(`gagal ${url} — ${e.message}`);
      return { url, path: null, bytes: 0, error: `${e.code ?? 'ERR'}: ${e.message}` };
    }
  });
  if (out.length && out.every((x) => x.error)) throw new ScrapeError('Semua unduhan gagal', { code: 'DOWNLOAD_FAILED' });
  return out;
}

/** Unduh cover + detail.json satu komik ke <dir>/<slug>/. */
export async function downloadComic(input, dir = './downloads', { base } = {}) {
  const d = await getDetail(input, { base });
  const folder = join(dir, safeName(d.slug));
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, 'detail.json'), JSON.stringify(d, null, 2));
  const files = [{ url: null, path: join(folder, 'detail.json'), bytes: Buffer.byteLength(JSON.stringify(d, null, 2)), contentType: 'application/json' }];
  if (d.poster) files.push(await downloadFile(d.poster, folder, { name: 'cover', referer: `${new URL(d.url).origin}/` }));
  return { title: d.title, slug: d.slug, folder, files };
}

/* ------------------------------ CHAPTER ------------------------------ */
// Sumber: GET /manga/<slug>/chapter/<nomor> dengan header Inertia. Header partial-reload (Manga/Read + chapter) meniru
// request asli di sampel dan membuat respons hanya memuat data chapter (jauh lebih kecil).
const pageNo = (order, i) => (Number.isFinite(order) ? order : i) + 1;

/** Daftar gambar satu chapter, urut halaman. `chapter` = nomor chapter (mis. 1, 117). */
export async function getChapter(input, chapter, { base } = {}) {
  const raw = String(input ?? '').trim();
  const origin = new URL(/^https?:\/\//i.test(raw) ? raw : (base || BASE)).origin;
  const slug = slugFrom(raw);
  const n = chapter ?? /\/chapter\/([^/?#]+)/i.exec(raw)?.[1];
  if (n == null || !/^\d+(\.\d+)?$/.test(String(n))) throw new ScrapeError(`Nomor chapter tidak valid: "${n}"`, { code: 'BAD_INPUT' });
  const url = `${origin}/manga/${encodeURIComponent(slug)}/chapter/${n}`;
  const page = await fetchInertia(url, origin, { 'x-inertia-partial-component': 'Manga/Read', 'x-inertia-partial-data': 'chapter' });
  const c = page?.props?.chapter;
  if (page?.component !== 'Manga/Read' || !c || !Array.isArray(c.images)) {
    throw new ScrapeError(`Halaman bukan chapter (component: ${page?.component ?? 'tidak ada'})`, { code: 'EMPTY_RESULT', url });
  }
  const images = dedupe(
    c.images.map((im, i) => compact({
      page: pageNo(im.order, i),
      id: im.id ?? null,
      url: absUrl(im.r2_url, origin) ?? (im.r2_key ? `https://direct-stor.berkasdrive.com/${String(im.r2_key).replace(/^\/+/, '')}` : null),
      width: num(im.width),
      height: num(im.height),
      bytes: num(im.r2_bytes),
    })).filter((x) => x.url),
    (x) => x.url,
  ).sort((a, b) => a.page - b.page);
  return validate(prune({
    mangaSlug: slug,
    id: c.id ?? null,
    title: cleanText(c.title),
    number: num(c.chapter_number),
    slug: c.slug ?? `chapter-${n}`,
    url,
    views: num(c.views_count),
    publishedAt: iso(c.created_at),
    updatedAt: iso(c.updated_at),
    pageCount: images.length,
    images,
  }), ['title', 'images']);
}

/** "117" | "1-20" | "1,3,5-7" | "all" → daftar nomor chapter. Rentang/all memakai daftar chapter dari halaman detail (termasuk desimal). */
export async function resolveChapters(input, spec, { base } = {}) {
  const s = String(spec ?? '').trim().toLowerCase();
  if (!s) throw new ScrapeError('Isi --chapter, contoh: --chapter 117 | 1-20 | 1,3,5-7 | all', { code: 'BAD_INPUT' });
  const parts = s === 'all' ? ['all'] : s.split(',').map((x) => x.trim()).filter(Boolean);
  let available = null;
  const known = async () => (available ??= (await getDetail(input, { base })).chapters.map((c) => c.number).filter((n) => n != null).sort((a, b) => a - b));
  const out = [];
  for (const part of parts) {
    let m;
    if (part === 'all') out.push(...await known());
    else if ((m = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(part))) {
      const [lo, hi] = [Number(m[1]), Number(m[2])].sort((a, b) => a - b);
      const hit = (await known()).filter((n) => n >= lo && n <= hi);
      if (!hit.length) log(`tidak ada chapter di rentang ${part}`);
      out.push(...hit);
    } else if (/^\d+(\.\d+)?$/.test(part)) out.push(Number(part));
    else throw new ScrapeError(`Format chapter tidak dikenal: "${part}"`, { code: 'BAD_INPUT' });
  }
  const list = [...new Set(out)].sort((a, b) => a - b);
  if (!list.length) throw new ScrapeError('Tidak ada chapter yang cocok', { code: 'EMPTY_RESULT' });
  return list;
}

/** Unduh semua gambar chapter ke <dir>/<slug>/<chapter-slug>/. Berkas yang sudah ada dengan ukuran sama dilewati (bisa dilanjutkan). */
export async function downloadChapters(input, spec, dir = './downloads', { base, concurrency = 3 } = {}) {
  const numbers = await resolveChapters(input, spec, { base });
  const results = [];
  for (const [idx, n] of numbers.entries()) {
    let ch;
    try { ch = await getChapter(input, n, { base }); } catch (e) {
      log(`chapter ${n} gagal diambil — ${e.message}`);
      results.push({ number: n, folder: null, pages: 0, downloaded: 0, skipped: 0, failed: [{ page: null, error: `${e.code ?? 'ERR'}: ${e.message}` }] });
      continue;
    }
    const folder = join(dir, safeName(ch.mangaSlug), safeName(ch.slug));
    const tally = { number: ch.number ?? n, title: ch.title, folder, pages: ch.pageCount, downloaded: 0, skipped: 0, failed: [] };
    const referer = `${new URL(ch.url).origin}/`;
    await mapLimit(ch.images, concurrency, async (im) => {
      const name = safeName(decodeURIComponent(basename(new URL(im.url).pathname)));
      try {
        if (im.bytes) {
          const have = await stat(join(folder, name)).catch(() => null);
          if (have?.size === im.bytes) { tally.skipped++; return; }
        }
        await sleep(jitter(120));
        await downloadFile(im.url, folder, { name, referer });
        tally.downloaded++;
      } catch (e) {
        log(`chapter ${tally.number} hal ${im.page} gagal — ${e.message}`);
        tally.failed.push({ page: im.page, url: im.url, error: `${e.code ?? 'ERR'}: ${e.message}` });
      }
    });
    log(`chapter ${tally.number}: ${tally.downloaded} diunduh, ${tally.skipped} dilewati, ${tally.failed.length} gagal (dari ${tally.pages})`);
    results.push(tally);
    if (idx < numbers.length - 1) await sleep(jitter(600));
  }
  return results;
}

/**
 * Titik masuk tunggal. `input` bisa:
 *   - URL penuh   : .../api/search?q=Hunter   atau   .../manga/<slug>
 *   - perintah    : 'search:Hunter X'  | 'manga:<slug>' | 'mahwa:<slug>'
 */
export async function scrape(input, { limit, category = 'all' } = {}) {
  const s = String(input ?? '').trim();
  const cmd = /^(search|manga|mahwa):(.+)$/is.exec(s);
  if (cmd) {
    const [, name, arg] = cmd;
    if (name.toLowerCase() === 'search') return search(arg, { category, limit });
    return (name.toLowerCase() === 'manga' ? manga : mahwa)(arg.trim(), { limit });
  }
  if (/^https?:\/\//i.test(s)) {
    const u = new URL(s);
    if (u.pathname.startsWith('/api/search')) return search(u.searchParams.get('q'), { category: u.searchParams.get('category') || category, limit, base: u.origin });
    if (/^\/manga\/[^/]+\/chapter\/[^/]+/.test(u.pathname)) return getChapter(s, null);
    if (u.pathname.startsWith('/manga/')) return getDetail(s, { limit });
  }
  throw new ScrapeError('Input tidak dikenali. Pakai: search "<kata>" | manga <slug|url> | mahwa <slug|url> | chapter <slug> <nomor> | URL komikcast', { code: 'BAD_INPUT' });
}

export default scrape;

/* ================================== CLI ================================== */
// node komikcast.js search "Hunter X" [--category all] [--limit N]
// node komikcast.js manga hunter-x-hunterhunter-x-hunter [--limit N]      (--limit pada detail = jumlah chapter terbaru)
// node komikcast.js mahwa sss-class-suicide-hunter
// node komikcast.js https://komikcast.info/manga/<slug>                    (URL langsung juga boleh)
// node komikcast.js chapter <slug> <nomor>                                 (daftar URL gambar satu chapter)
// node komikcast.js download manga|mahwa <slug> --chapter 117|1-20|1,3,5-7|all [--dir downloads]   (foto per chapter)
// node komikcast.js download <slug|url-komik> [--dir downloads]            (cover + detail.json)
// node komikcast.js download <url-gambar>... [--file urls.txt] [--dir downloads]   (unduh berkas/gambar langsung)
// Opsi umum: --out hasil.json  --raw  --compact
function isMain() {
  try { return process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
}

if (isMain()) {
  const argv = process.argv.slice(2);
  const valueFlags = new Set(['--out', '--limit', '--category', '--dir', '--file', '--chapter']);
  const val = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  const flags = new Set(argv.filter((a) => a.startsWith('--')));
  const rest = argv.filter((a, i) => !a.startsWith('--') && !valueFlags.has(argv[i - 1]));
  if (flags.has('--raw')) OUTPUT.style = 'raw';
  try {
    const [first, ...others] = rest;
    if (first?.toLowerCase() === 'download' && ['manga', 'mahwa'].includes(others[0]?.toLowerCase())) {
      if (!others[1]) throw new ScrapeError('Contoh: node komikcast.js download manga <slug> --chapter 117', { code: 'BAD_INPUT' });
      const result = await downloadChapters(others[1], val('--chapter'), val('--dir') || './downloads');
      console.log(JSON.stringify(toOutput(result, `${BASE}/manga/${slugFrom(others[1])}`), null, flags.has('--compact') ? 0 : 2));
      if (result.some((r) => r.failed.length)) process.exitCode = 2;
      process.exit(process.exitCode ?? 0);
    }
    if (first?.toLowerCase() === 'chapter') {
      if (!others[0] || !others[1]) throw new ScrapeError('Contoh: node komikcast.js chapter <slug> <nomor>', { code: 'BAD_INPUT' });
      const result = await getChapter(others[0], others[1]);
      console.log(JSON.stringify(toOutput(result, result.url), null, flags.has('--compact') ? 0 : 2));
      process.exit(0);
    }
    if (first?.toLowerCase() === 'download') {
      const dir = val('--dir') || './downloads';
      const fromFile = val('--file') ? (await readFile(val('--file'), 'utf8')).split(/\r?\n/).map((l) => l.trim()).filter((l) => /^https?:\/\//i.test(l)) : [];
      const args = [...others, ...fromFile];
      if (!args.length) throw new ScrapeError('Contoh: node komikcast.js download <slug|url-komik>  |  download <url-gambar>... [--file urls.txt]', { code: 'BAD_INPUT' });
      const direct = args.filter((a) => /^https?:\/\//i.test(a) && !/\/manga\/[^/?#]+\/?$/i.test(new URL(a).pathname));
      const result = direct.length ? await downloadAll(direct, dir) : await downloadComic(args[0], dir);
      const json = JSON.stringify(toOutput(result, direct.length ? `${direct.length} URL` : args[0]), null, flags.has('--compact') ? 0 : 2);
      console.log(json);
      process.exit(0);
    }
    const isCmd = ['search', 'manga', 'mahwa'].includes(first?.toLowerCase());
    const input = isCmd ? `${first.toLowerCase()}:${others.join(' ')}` : first;
    if (!input) throw new ScrapeError('Contoh: node komikcast.js search "Hunter X"  |  node komikcast.js manga <slug>  |  node komikcast.js mahwa <slug>', { code: 'BAD_INPUT' });
    const result = await scrape(input, { limit: Number(val('--limit')) || undefined, category: val('--category') || 'all' });
    const source = isCmd && first.toLowerCase() === 'search' ? `${BASE}/api/search?q=${encodeURIComponent(others.join(' '))}&category=${val('--category') || 'all'}` : (isCmd ? `${BASE}/manga/${slugFrom(others.join(' '))}` : first);
    const json = JSON.stringify(toOutput(result, source), null, flags.has('--compact') ? 0 : 2);
    if (val('--out')) {
      await writeFile(val('--out'), json);
      console.log(JSON.stringify({ saved: val('--out'), count: Array.isArray(result) ? result.length : 1 }));
    } else console.log(json);
  } catch (e) {
    console.error(`${e.name} [${e.code ?? 'ERR'}]${e.status ? ` HTTP ${e.status}` : ''}: ${e.message}`);
    if (!(e instanceof ScrapeError)) console.error(String(e.stack).split('\n').slice(1, 5).join('\n'));
    process.exit(1);
  }
}
