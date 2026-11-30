// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/src/lib/system/bridge.js -> lib/rich-bridge.js.
// Shim runtime richbot untuk plugin richbot di wabot-aq — Stage 15 Batch E (2026-11-29).
// Menggantikan src/lib/system/bridge.js richbot (ElysiaRuntime: config +
// getDatabase + addExpWithLevelCheck milik bot sumber). Shim ini memetakan ke
// shim xorizn-database (global.db target, database.json):
// - config: shim config nimbus (bot.name, energi.default, messages.cooldown, ...)
// - getDatabase: getDatabase shim nimbus (getUser/getAllUsers/checkCooldown/
//   setCooldown/save, user rpg/inventory/koin/exp/energi disiapkan _ensure)
// - addExpWithLevelCheck: penambah exp lokal. Level-up TIDAK dihitung di sini;
//   hook _autolevelup lokal yang menaikkan level dari user.exp.
const _xoriznConfigMod = require('./xorizn/nimbus-config.js') // [Migrasi xorizn 2026-11-30] pindah ke lib/xorizn/
const config = _xoriznConfigMod.default ?? _xoriznConfigMod
const { getDatabase } = require('./xorizn/xorizn-database.js') // [Migrasi xorizn 2026-11-30] pindah ke lib/xorizn/
const dns = require('node:dns')
const fs = require('node:fs')
const path = require('node:path')
const axios = require('axios')
const cheerio = require('cheerio')
const child_process = require('node:child_process')
const crypto = require('node:crypto')
const util = require('node:util')

async function addExpWithLevelCheck(sock, m, db, user, amount) {
  if (!user || !amount) return 0
  user.exp = (user.exp || 0) + amount
  return user.exp
}

const ElysiaRuntime = { config, getDatabase, addExpWithLevelCheck }

// ── Stage 15 Batch C additions (2026-11-29) ──────────────────────────────
// HANYA PENAMBAHAN: tidak ada ekspor atau fungsi lama yang diubah/dihapus.
// Menambah: netguard, elysiaStateVault/elysiaStateCommit, createWorldHandler,
// pickMedia/pickImage, saveDB (no-op), reactTo. Dipakai plugin richbot
// Batch C (world handler + chptv/chvn + setch). Catatan: peta lib di
// createWorldHandler memakai objek biasa, jadi file hasil adaptasi tidak
// mengandung pola pemuatan modul CJS sama sekali.

// ── netguard: fetch HTTP(S) dengan SSRF guard ────────────────────────────
const NG_UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36'

function ngIsPrivateIp(ip) {
  if (!ip) return true
  const v4 = String(ip).match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (v4) {
    const a = +v4[1], b = +v4[2]
    if (a === 10) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 127 || a === 0) return true
    if (a === 169 && b === 254) return true
    if (a === 100 && b >= 64 && b <= 127) return true
    return false
  }
  const v = String(ip).toLowerCase()
  if (v === '::1' || v === '::') return true
  if (/^fe[89ab][0-9a-f]*:/.test(v)) return true
  if (/^f[cd][0-9a-f]*:/.test(v)) return true
  return false
}

async function ngGuardedLookup(hostname) {
  const { address } = await dns.promises.lookup(hostname)
  if (ngIsPrivateIp(address)) throw new Error('host resolves to a private IP: ' + hostname)
  return address
}

function ngParseUrl(u) {
  try {
    const url = new URL(String(u))
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url
  } catch { return null }
}

function ngFileNameOf(u) {
  try {
    const base = decodeURIComponent(new URL(String(u)).pathname.split('/').filter(Boolean).pop() || 'file')
    return base.replace(/[^\w.\-]+/g, '_').slice(0, 120) || 'file'
  } catch { return 'file' }
}

async function ngSafeFetch(url, { timeout = 15000, maxBytes = 5 * 1024 * 1024, truncate = false, headers = {}, redirect = 0 } = {}) {
  const parsed = ngParseUrl(url)
  if (!parsed) throw new Error('URL tidak valid: ' + url)
  await ngGuardedLookup(parsed.hostname)
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  let res
  try {
    res = await fetch(parsed.href, { headers: { 'User-Agent': NG_UA, ...headers }, redirect: 'manual', signal: ctrl.signal })
  } finally { clearTimeout(timer) }
  if (res.status >= 300 && res.status < 400) {
    const loc = res.headers.get('location')
    if (loc && redirect < 5) return ngSafeFetch(new URL(loc, parsed.href).href, { timeout, maxBytes, truncate, headers, redirect: redirect + 1 })
    throw new Error('too many redirects')
  }
  const reader = res.body.getReader()
  const chunks = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > maxBytes) {
      if (!truncate) { try { await reader.cancel() } catch {} throw new Error('response melebihi batas ' + maxBytes + ' byte') }
      chunks.push(value.subarray(0, Math.max(0, maxBytes - (total - value.length))))
      try { await reader.cancel() } catch {}
      break
    }
    chunks.push(value)
  }
  return { status: res.status, url: parsed.href, headers: res.headers, buffer: Buffer.concat(chunks) }
}

const netguard = { safeFetch: ngSafeFetch, parseUrl: ngParseUrl, isPrivateIp: ngIsPrivateIp, fileNameOf: ngFileNameOf, guardedLookup: ngGuardedLookup, UA: NG_UA }

// ── elysiaStateVault / elysiaStateCommit: JSON lokal pengganti global.db.dio ─
const __elysiaStatePath = path.join(__dirname, '..', 'database', 'elysia-profile.json')
let __elysiaStateCache = null
function elysiaStateVault() {
  if (__elysiaStateCache) return __elysiaStateCache
  let data = { praktis: {}, profile: {} }
  try { data = { praktis: {}, profile: {}, ...JSON.parse(fs.readFileSync(__elysiaStatePath, 'utf8')) } } catch {}
  __elysiaStateCache = data
  return data
}
function elysiaStateCommit() {
  try {
    fs.mkdirSync(path.dirname(__elysiaStatePath), { recursive: true })
    fs.writeFileSync(__elysiaStatePath, JSON.stringify(elysiaStateVault(), null, 2))
  } catch (e) { console.log('[elysiaState]', e.message) }
}

// ── reactTo: reaksi via m.react bila ada, fallback kirim react mentah ───
async function reactTo(sock, m, emoji) {
  try { if (m?.react) { await m.react(emoji); return } } catch {}
  try { await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

// ── pickMedia / pickImage: pilih media dari m.quoted dulu lalu m ─────────
function pickMedia(m) {
  for (const node of [m?.quoted, m]) {
    if (!node || typeof node.download !== 'function') continue
    const mtype = node.mtype || node.type || ''
    const mime = node.mime || node.mimetype || ''
    const mediaLike = /image|video|audio|sticker|document|viewOnce/.test(mtype) || /^(image|video|audio)\//.test(mime || '')
    if (!mediaLike) continue
    return { mtype, mime, download: node.download.bind(node), node }
  }
  return null
}
function pickImage(m) {
  const p = pickMedia(m)
  return p && /image/.test((p.mtype || '') + ' ' + (p.mime || '')) ? p : null
}

// ── saveDB: no-op — target punya DB sendiri; setch.js memanggilnya di try/catch
const saveDB = () => {}

// ── createWorldHandler ────────────────────────────────────────────────────
function buildRuntimeContext(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn || null
  const prefix = ctx.usedPrefix || ctx.prefix || m.prefix || '.'
  const command = ctx.command || m.command || ''
  const text = ctx.text ?? m.text ?? ''
  const reply = (t) => m.reply(t)
  return {
    m, sock, conn: sock,
    jid: m.chat, chat: m.chat, sender: m.sender,
    pushname: m.pushName || ctx.pushname || '',
    pushName: m.pushName || ctx.pushname || '',
    prefix, usedPrefix: prefix,
    text, args: ctx.args || (String(text).trim() ? String(text).trim().split(/\s+/) : []),
    command,
    isGroup: ctx.isGroup ?? m.isGroup ?? false,
    isOwner: ctx.isOwner ?? m.isOwner ?? false,
    isROwner: ctx.isROwner ?? false,
    isPremium: ctx.isPremium ?? false,
    isAdmin: ctx.isAdmin ?? false,
    isBotAdmin: ctx.isBotAdmin ?? false,
    groupMetadata: ctx.groupMetadata || null,
    participants: ctx.participants || ctx.groupMetadata?.participants || [],
    reply,
    react: (e) => (m.react ? m.react(e) : reactTo(sock, m, e)),
    example: (u) => reply('Contoh: ' + prefix + command + ' ' + u),
  }
}

function createWorldHandler(factoryFn, libs = {}) {
  const fallbackMap = { axios, fs, path, crypto, child_process, util, netguard, cheerio }
  const cache = new Map()
  const resolving = new Set()
  const libMap = new Proxy(fallbackMap, {
    get(target, prop) {
      if (typeof prop !== 'string') return target[prop]
      if (Object.prototype.hasOwnProperty.call(target, prop)) return target[prop]
      if (cache.has(prop)) return cache.get(prop)
      const key = prop.replace(/^\.\//, '')
      const factory = libs[key]
      if (typeof factory !== 'function' || resolving.has(key)) return undefined
      resolving.add(key)
      const mod = { exports: {} }
      factory(mod, mod.exports, libMap)
      const exp = mod.exports
      cache.set(key, exp)
      cache.set('./' + key, exp)
      resolving.delete(key)
      return exp
    },
  })
  for (const key of Object.keys(libs)) { void libMap[key] }
  const mod = { exports: {} }
  factoryFn(mod, mod.exports, libMap)
  const instance = mod.exports
  return async function worldHandler(m, ctx = {}) {
    const rctx = buildRuntimeContext(m, ctx)
    if (instance && typeof instance.run === 'function') return instance.run({ ...rctx, m })
    if (typeof instance === 'function') return instance(m, rctx)
    if (instance && typeof instance.handler === 'function') return instance.handler(m, rctx)
    throw new Error('world handler: instance tidak punya run()')
  }
}

Object.assign(ElysiaRuntime, { netguard, elysiaStateVault, elysiaStateCommit, createWorldHandler, pickMedia, pickImage, saveDB, reactTo })

module.exports = { ElysiaRuntime }
module.exports.default = ElysiaRuntime
