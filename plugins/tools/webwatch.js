// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-webwatch.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-webwatch.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-webwatch.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/webwatch.js): pantau URL — bot memberi tahu
// saat isi halaman berubah. Implementasi ini ditulis dari nol: fetch berkala +
// hash SHA-256 isi, daftar pantauan in-memory, polling per watch (default 30
// menit, minimal 5). Pantauan hilang kalau bot restart (in-memory).
const crypto = require('node:crypto')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const watches = []
const config = {
  name: 'webwatch',
  alias: ['sitewatch', 'urlwatch', 'watchurl', 'webmonitor', 'webw', 'site', 'urlw', 'watc', 'webm'],
  category: 'tools',
  description: 'Pantau URL — bot memberi tahu saat isi halaman berubah',
  usage: '.webwatch <url> [interval menit] | .webwatch list | .webwatch stop <no|url> | .webwatch now'
}

async function fetchHash(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) })
  const buf = Buffer.from(await res.arrayBuffer())
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return { hash: crypto.createHash('sha256').update(buf).digest('hex'), bytes: buf.length, status: res.status }
}
function scheduleCheck(w, sock) {
  w.timer = setInterval(async () => {
    try {
      const cur = await fetchHash(w.url)
      if (cur.hash !== w.hash) {
        const old = w.hash
        w.hash = cur.hash
        w.lastChange = new Date().toISOString()
        await sock.sendMessage(w.chat, { text: `👀 WEBWATCH: isi berubah!\n${w.url}\nHash lama: ${old.slice(0, 12)}…\nHash baru: ${cur.hash.slice(0, 12)}…\nUkuran sekarang: ${(cur.bytes / 1024).toFixed(1)} KB` })
      }
    } catch {}
  }, w.intervalMs)
  w.timer.unref?.()
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const parts = arg.split(/\s+/)
  try {
    const sub = (parts[0] || '').toLowerCase()
    if (sub === 'list') {
      if (!watches.length) { await m.reply('Belum ada URL yang dipantau.'); return }
      await m.reply('URL dipantau:\n' + watches.map((w, i) => `${i + 1}. ${w.url} (tiap ${w.intervalMs / 60000} mnt, terakhir berubah: ${w.lastChange || 'belum pernah'})`).join('\n'))
      return
    }
    if (sub === 'stop') {
      const key = parts[1] || ''
      const idx = /^\d+$/.test(key) ? parseInt(key, 10) - 1 : watches.findIndex((w) => w.url === key)
      if (idx < 0 || idx >= watches.length) { await m.reply('Contoh: .webwatch stop <no|url>\nLihat nomornya di .webwatch list'); return }
      const gone = watches.splice(idx, 1)[0]
      clearInterval(gone.timer)
      await m.reply(`Pantauan dihentikan: ${gone.url}`)
      return
    }
    if (sub === 'now') {
      if (!watches.length) { await m.reply('Belum ada URL yang dipantau.'); return }
      const lines = []
      for (const w of watches) {
        try {
          const cur = await fetchHash(w.url)
          const changed = cur.hash !== w.hash
          if (changed) w.hash = cur.hash
          lines.push(`${changed ? '🔄 BERUBAH' : '✓ sama'} — ${w.url}`)
        } catch (e) { lines.push(`❌ gagal — ${w.url} (${String(e.message).slice(0, 80)})`) }
      }
      await m.reply('Cek sekarang:\n' + lines.join('\n'))
      return
    }
    const url = parts[0] || ''
    if (!url || !/^https?:\/\//i.test(url)) {
      await m.reply('Contoh: .webwatch <url> [interval menit]\nContoh: .webwatch https://example.com 30\nList: .webwatch list · Berhenti: .webwatch stop <no>')
      return
    }
    const minutes = Math.max(5, Math.min(1440, parseInt(parts[1], 10) || 30))
    if (watches.some((w) => w.url === url && w.chat === m.chat)) { await m.reply('URL itu sudah dipantau di chat ini.'); return }
    const cur = await fetchHash(url)
    const w = { url, chat: m.chat, intervalMs: minutes * 60000, hash: cur.hash, lastChange: null }
    watches.push(w)
    scheduleCheck(w, sock)
    await m.reply(`👀 Memantau: ${url}\nInterval: tiap ${minutes} menit\nUkuran awal: ${(cur.bytes / 1024).toFixed(1)} KB\nBot akan memberi tahu di chat ini saat isinya berubah. (Pantauan hilang kalau bot restart.)`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['webwatch <url> [interval menit]', 'webwatch list', 'webwatch stop <no|url>']
handler.tags = ['tools']

module.exports = handler