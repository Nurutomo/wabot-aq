// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-webpanel.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-webpanel.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-webpanel.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Dashboard web bot (localhost + token, owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

const http = require('http')
const crypto = require('crypto')
let server = null
let info = null
function countJs(dir) {
  let n = 0
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) n += countJs(dir + '/' + e.name)
      else if (e.name.endsWith('.js')) n++
    }
  } catch {}
  return n
}
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'on') {
      if (server) return m.reply(`ℹ️ Web Panel sudah jalan: http://127.0.0.1:${info.port}/?token=${info.token}`)
      const port = parseInt(a, 10) || 8791
      if (port < 1024 || port > 65535) return m.reply('Port 1024-65535.')
      const token = crypto.randomBytes(12).toString('hex')
      server = http.createServer((req, res) => {
        try {
          const u = new URL(req.url, 'http://127.0.0.1')
          if (u.searchParams.get('token') !== token) { res.writeHead(403, { 'Content-Type': 'text/plain' }); res.end('Forbidden'); return }
          const mem = process.memoryUsage()
          const s = loadState()
          const html = `<!doctype html><html><head><meta charset="utf-8"><title>Bot Dashboard</title></head><body style="font-family:sans-serif;max-width:640px;margin:40px auto"><h1>🤖 Bot Dashboard</h1><p>Uptime: ${Math.floor(process.uptime() / 3600)} jam ${Math.floor((process.uptime() % 3600) / 60)} menit</p><p>RAM proses: ${(mem.rss / 1048576).toFixed(1)} MB · Heap: ${(mem.heapUsed / 1048576).toFixed(1)} MB</p><p>Node: ${process.version}</p><p>Plugin lokal: ${countJs('/root/wabot/plugins')} · asing: ${countJs('/root/wabot/plugins-foreign')}</p><p>Channel default: ${s['channel:default'] || '-'}</p><p>Menu thumb: V${s.menuThumbVariant || 1}</p><p><small>Dashboard lokal (127.0.0.1) + token — jangan bagikan token.</small></p></body></html>`
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html)
        } catch { try { res.writeHead(500); res.end('error') } catch {} }
      })
      await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve) })
      info = { port, token }
      return m.reply(`✅ Web Panel AKTIF (localhost saja):\nhttp://127.0.0.1:${port}/?token=${token}\n\n⚠️ Token ini rahasia — hanya owner yang boleh tahu.\nMatikan: ${usedPrefix}webpanel off`)
    }
    if (act === 'off') {
      if (!server) return m.reply('Web Panel sudah mati.')
      await new Promise((r) => server.close(r))
      server = null; info = null
      return m.reply('✅ Web Panel dimatikan.')
    }
    if (act === 'status' || !act) {
      if (!server) return m.reply(`🌐 *Web Panel*\nStatus: ⚪ MATI\n\nNyalakan: ${usedPrefix}webpanel on [port]\nDefault port: 8791 (localhost saja + token).`)
      return m.reply(`🌐 *Web Panel*\nStatus: 🟢 AKTIF\nURL: http://127.0.0.1:${info.port}/?token=${info.token}`)
    }
    return m.reply(`Pakai: ${usedPrefix}webpanel on [port] | ${usedPrefix}webpanel off | ${usedPrefix}webpanel status`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'webpanel',
  alias: ["hiweb", "wb"],
  category: 'owner',
  description: 'Dashboard web bot (localhost + token, owner only)',
  usage: '.webpanel on [port] | .webpanel off',
  isOwner: true,
}
handler.command = ["webpanel", "hiweb", "wb"]
handler.help = ["webpanel on [port]", "webpanel off", "webpanel status"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler