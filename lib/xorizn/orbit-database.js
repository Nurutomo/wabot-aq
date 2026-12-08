// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/orbit/src/lib/orbit-database.js -> lib/xorizn/orbit-database.js.
// Format sumber: export-other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim target-mapped untuk plugin xorizn-bot (orbit) — Stage 14 Batch E (2026-11-29).
// Salinan shim zenith-database.js (Stage 10 Batch C) + setting() Batch E; orbit dan
// zenith berbagi SATU store target (global.db.data), bukan dua database.
// Menggantikan src/engine/zenith/src/lib/zenith-database.js asli (Database +
// minilow sendiri, store terpisah). Isinya sama dengan shim xorizn-database.js:
// API yang sama dipetakan ke global.db (lowdb target) supaya clan/koin/exp
// nimbus dan zenith berbagi SATU store (global.db.data.clans, dsb.).
// Lihat header shim nimbus untuk catatan perilaku & penyimpangan.

// [Stage 14 Batch E 2026-11-29] Kunci user = JID persis seperti target
// (lihat catatan di atas). Hanya trim; JANGAN potong '@' / ':' — target
// sendiri menyimpan kunci '...:3@s.whatsapp.net' dan '...@lid' apa adanya.
function _cleanJid(jid) {
  return String(jid == null ? '' : jid).trim()
}

function _users() {
  if (typeof globalThis !== 'undefined' && globalThis.db && globalThis.db.data) {
    globalThis.db.data.users = globalThis.db.data.users || {}
    return globalThis.db.data.users
  }
  return null
}

function _chats() {
  if (typeof globalThis !== 'undefined' && globalThis.db && globalThis.db.data) {
    globalThis.db.data.chats = globalThis.db.data.chats || {}
    return globalThis.db.data.chats
  }
  return null
}

function _data() {
  if (typeof globalThis !== 'undefined' && globalThis.db && globalThis.db.data) return globalThis.db.data
  return null
}

// Lacak nilai koin/money terakhir per objek user, untuk sinkronisasi dua arah.
const _snap = new WeakMap()
function _track(user) {
  if (!user || typeof user !== 'object') return user
  _snap.set(user, { koin: user.koin, money: user.money })
  return user
}
function _syncUser(user) {
  if (!user || typeof user !== 'object') return
  const s = _snap.get(user)
  if (!s) { _track(user); return }
  if (typeof user.koin === 'number' && user.koin !== s.koin) user.money = user.koin
  else if (typeof user.money === 'number' && user.money !== s.money) user.koin = user.money
  _track(user)
}

function _ensure(user) {
  if (!user || typeof user !== 'object') return user
  if (typeof user.koin !== 'number') user.koin = typeof user.money === 'number' ? user.money : 0
  if (typeof user.money !== 'number') user.money = user.koin
  if (typeof user.exp !== 'number') user.exp = 0
  if (typeof user.energi !== 'number') user.energi = 25
  if (typeof user.saldo !== 'number') user.saldo = 0
  if (!user.rpg || typeof user.rpg !== 'object') user.rpg = {}
  if (!user.inventory || typeof user.inventory !== 'object') user.inventory = {}
  if (!('clanId' in user)) user.clanId = null
  if (!user.cooldowns || typeof user.cooldowns !== 'object') user.cooldowns = {}
  if (!user.settings || typeof user.settings !== 'object') user.settings = {}
  if (typeof user.stamina !== 'number') user.stamina = 100
  if (typeof user.lastngocok !== 'number') user.lastngocok = 0
  if (typeof user.isPremium !== 'boolean') user.isPremium = false
  if (typeof user.isBanned !== 'boolean') user.isBanned = false
  return user
}

const MAX_KOIN = 9000000000000
const MAX_EXP = 9000000000

class Database {
  get db() { return { data: _data() || {} } }
  get data() { return _data() || {} }
  markDirty() { return true }
  async save() {
    const users = _users()
    if (users) for (const u of Object.values(users)) _syncUser(u)
    try {
      if (globalThis.db && typeof globalThis.db.write === 'function') {
        await globalThis.db.write()
        return true
      }
    } catch { /* lowdb belum siap / mode uji: perubahan tetap di memori */ }
    return true
  }
  getUser(jid) {
    if (!jid) return null
    const key = _cleanJid(jid)
    if (!key) return null
    const users = _users()
    if (!users) return null
    if (!users[key] || typeof users[key] !== 'object') users[key] = {}
    return _track(_ensure(users[key]))
  }
  setUser(jid, data = {}) {
    if (!jid) return null
    const key = _cleanJid(jid)
    if (!key) return null
    const users = _users()
    if (!users) return null
    const existing = users[key] && typeof users[key] === 'object' ? users[key] : {}
    const merged = { ...existing, ...data }
    if (data.rpg || existing.rpg) merged.rpg = { ...(existing.rpg || {}), ...(data.rpg || {}) }
    if (data.inventory || existing.inventory) merged.inventory = { ...(existing.inventory || {}), ...(data.inventory || {}) }
    if (data.cooldowns || existing.cooldowns) merged.cooldowns = { ...(existing.cooldowns || {}), ...(data.cooldowns || {}) }
    merged.jid = key
    merged.number = key
    if (!merged.name) merged.name = existing.name || 'Unknown'
    users[key] = merged
    return _track(_ensure(users[key]))
  }
  deleteUser(jid) {
    if (!jid) return false
    const users = _users()
    if (!users) return false
    const key = _cleanJid(jid)
    if (users[key]) { delete users[key]; return true }
    return false
  }
  getAllUsers() { return _users() || {} }
  getUserCount() { return Object.keys(_users() || {}).length }
  // [Stage 14 Batch E 2026-11-29] setting(key[, value]) — dipakai plugin store
  // zenith/orbit (storeProducts, storeLists, storeAutoProducts,
  // transactionSessions, doneTemplate, prosesTemplate, dailyFeatureLimits,
  // storeTransactions). Dipetakan ke namespace baru global.db.data.store di
  // database.json target (bukan store JSON terpisah). Tanpa value = baca;
  // dengan value = tulis (persistensi ikut interval tulis lowdb target dan
  // db.save() eksplisit di plugin yang memanggilnya).
  setting(key, value = undefined) {
    const data = _data()
    if (!data) return undefined
    if (!data.store || typeof data.store !== 'object') data.store = {}
    if (value !== undefined) {
      data.store[key] = value
      return value
    }
    return data.store[key]
  }
  getTopUsers(field, limit = 10) {
    return Object.values(_users() || {})
      .filter((u) => (u[field] || 0) > 0)
      .sort((a, b) => (b[field] || 0) - (a[field] || 0))
      .slice(0, limit)
  }
  getGroup(jid) {
    if (!jid) return null
    const chats = _chats()
    if (!chats) return null
    return chats[String(jid)] || null
  }
  setGroup(jid, data = {}) {
    if (!jid) return null
    const chats = _chats()
    if (!chats) return null
    const key = String(jid)
    chats[key] = { ...(chats[key] || {}), ...data }
    return chats[key]
  }
  updateKoin(jid, amount) {
    const user = this.getUser(jid)
    if (!user) return 0
    if (user.koin === -1) return -1
    user.koin = Math.max(0, Math.min(MAX_KOIN, (user.koin ?? 0) + amount))
    user.money = user.koin
    _track(user)
    return user.koin
  }
  updateSaldo(jid, amount) {
    const user = this.getUser(jid)
    if (!user) return 0
    user.saldo = Math.max(0, (user.saldo ?? 0) + amount)
    return user.saldo
  }
  updateExp(jid, amount) {
    const user = this.getUser(jid)
    if (!user) return 0
    if (user.exp === -1) return -1
    user.exp = Math.max(0, Math.min(MAX_EXP, (user.exp ?? 0) + amount))
    return user.exp
  }
  updateEnergi(jid, amount) {
    const user = this.getUser(jid)
    if (!user) return 0
    if (user.energi === -1) return -1
    user.energi = Math.max(0, (user.energi ?? 0) + amount)
    return user.energi
  }
  checkCooldown(jid, command, seconds) {
    let user = this.getUser(jid)
    if (!user) return false
    if (!user.cooldowns || typeof user.cooldowns !== 'object') user.cooldowns = {}
    const now = Date.now()
    const end = user.cooldowns[command] || 0
    if (now < end) return Math.ceil((end - now) / 1000)
    return false
  }
  setCooldown(jid, command, seconds) {
    const user = this.getUser(jid)
    if (!user) return
    if (!user.cooldowns || typeof user.cooldowns !== 'object') user.cooldowns = {}
    user.cooldowns[command] = Date.now() + seconds * 1000
  }
}

const inst = new Database()
function getDatabase() { return inst }
async function initDatabase() { return inst }

module.exports = getDatabase;
module.exports.getDatabase = getDatabase;
module.exports.initDatabase = initDatabase;
module.exports.Database = Database;
