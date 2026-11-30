// lib/viewonce-cache.js — cache in-memory pesan view-once (media).
//
// Latar: kutipan (quotedMessage) view-once yang diterima bot TIDAK membawa
// media sama sekali — terbukti 2026-11-29 23:03 WIB: url/directPath/mediaKey/
// thumbnailDirectPath/fileSha256/fileEncSha256 semuanya kosong — jadi .rvo
// tidak bisa mengunduh dari reply. Satu-satunya salinan lengkap adalah
// pesan ASLI saat tiba di bot. Modul ini merekamnya (dipanggil handler.js
// tiap pesan masuk) agar .rvo bisa mengunduh dari salinan asli.
//
// Batasan yang disengaja:
// - Hanya di MEMORI (hilang saat bot restart) — .rvo hanya bisa membuka
//   view-once yang tiba SEJAK restart terakhir.
// - TIDAK menyimpan byte media — yang disimpan hanya objek pesan asli
//   (key + konten berisi mediaKey/url/directPath) yang diperlukan Baileys
//   untuk mengunduh saat .rvo diminta.
// - TTL 24 jam, maks 200 entri (yang paling lama dibuang lebih dulu).
// - Tidak pernah throw.
'use strict'

const TTL_MS = 24 * 3600 * 1000
const MAX_ENTRIES = 200

// `${chat}::${messageId}` -> { key, message, chat, ts }
const store = new Map()

function isViewOnceMedia(m) {
  if (!m || !m.msg || m.msg.viewOnce !== true) return false
  return !!m.isMedia
}

function prune() {
  try {
    const now = Date.now()
    for (const [k, v] of store) {
      if (now - v.ts > TTL_MS) store.delete(k)
    }
  } catch {}
}

// Rekam pesan view-once (media) yang baru tiba. Mengembalikan true bila direkam.
function record(m) {
  try {
    if (!isViewOnceMedia(m)) return false
    if (!m.key || !m.key.id || !m.chat || !m.message) return false
    prune()
    const id = `${m.chat}::${m.key.id}`
    // Salinan data saja (tanpa fungsi) supaya mutasi handler tidak merusaknya.
    const copy = JSON.parse(JSON.stringify({ key: m.key, message: m.message }))
    store.set(id, { ...copy, chat: m.chat, ts: Date.now() })
    while (store.size > MAX_ENTRIES) {
      const first = store.keys().next().value
      store.delete(first)
    }
    return true
  } catch {
    return false
  }
}

// Ambil salinan asli berdasarkan chat + id pesan yang dikutip (stanzaId).
// Mengembalikan { key, message } (bentuk yang dimakan conn.downloadMedia)
// atau null bila tidak ada / sudah kedaluwarsa.
function get(chat, stanzaId) {
  try {
    if (!chat || !stanzaId) return null
    prune()
    const rec = store.get(`${chat}::${stanzaId}`)
    if (!rec) return null
    return { key: rec.key, message: rec.message }
  } catch {
    return null
  }
}

function stats() {
  try {
    return { size: store.size }
  } catch {
    return { size: 0 }
  }
}

module.exports = { record, get, prune, stats, _store: store }
