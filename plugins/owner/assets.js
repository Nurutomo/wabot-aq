// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-assets.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-assets.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-assets.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Ganti aset gambar/audio/video bot (thumbnail menu, welcome, dll) (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

const path = require('path')
const ASSET_DIR = '/root/wabot/assets/rara-ownerA'
const ASSET_MAP = {
  'rara': 'rara-large.jpg',
  'rara-large': 'rara-large.jpg',
  'nova-large': 'rara-large.jpg',
  'ganti-rara.jpg': 'rara.jpg',
  'ganti-nova.jpg': 'rara.jpg',
  'ganti-rara2.jpg': 'rara2.jpg',
  'ganti-nova2.jpg': 'rara2.jpg',
  'ganti-rara3.jpg': 'rara3.jpg',
  'ganti-nova3.jpg': 'rara3.jpg',
  'ganti-rara-demote.jpg': 'rara-demote.jpg',
  'ganti-nova-demote.jpg': 'rara-demote.jpg',
  'ganti-rara-games.jpg': 'rara-games.jpg',
  'ganti-nova-games.jpg': 'rara-games.jpg',
  'ganti-rara-goodbye.jpg': 'rara-goodbye.jpg',
  'ganti-nova-goodbye.jpg': 'rara-goodbye.jpg',
  'ganti-rara-levelup.jpg': 'rara-levelup.jpg',
  'ganti-nova-levelup.jpg': 'rara-levelup.jpg',
  'ganti-rara-promote.jpg': 'rara-promote.jpg',
  'ganti-nova-promote.jpg': 'rara-promote.jpg',
  'ganti-rara-rules.jpg': 'rara-rules.jpg',
  'ganti-nova-rules.jpg': 'rara-rules.jpg',
  'ganti-rara-store.jpg': 'rara-store.jpg',
  'ganti-nova-store.jpg': 'rara-store.jpg',
  'ganti-rara-welcome.jpg': 'rara-welcome.jpg',
  'ganti-nova-welcome.jpg': 'rara-welcome.jpg',
  'ganti-rara-winner.jpg': 'rara-winner.jpg',
  'ganti-nova-winner.jpg': 'rara-winner.jpg',
  'ganti-rara.mp3': 'rara.mp3',
  'ganti-nova.mp3': 'rara.mp3',
  'ganti-rara.mp4': 'rara.mp4',
  'ganti-nova.mp4': 'rara.mp4'
}
function isImageBuf(b) {
  if (!b || b.length < 12) return false
  if (b[0] === 0xFF && b[1] === 0xD8) return 'jpg'
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return 'png'
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif'
  return null
}
function isAudioBuf(b) {
  if (!b || b.length < 12) return false
  if (b.toString('ascii', 0, 3) === 'ID3') return 'mp3'
  if (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0) return 'mp3'
  return null
}
function isVideoBuf(b) {
  if (!b || b.length < 12) return false
  if (b.toString('ascii', 4, 8) === 'ftyp') return 'mp4'
  return null
}
async function getMedia(m) {
  if (m.quoted && typeof m.quoted.download === 'function') {
    try { const b = await m.quoted.download(); if (b && b.length > 100) return Buffer.from(b) } catch {}
  }
  if (typeof m.download === 'function') {
    try { const b = await m.download(); if (b && b.length > 100) return Buffer.from(b) } catch {}
  }
  return null
}
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ga3': 'ganti-rara.mp3', 'ga4': 'ganti-rara.mp4', 'gang': 'ganti-rara3.jpg', 'gnd': 'ganti-nova-demote.jpg', 'gng': 'ganti-nova-games.jpg', 'gnl': 'ganti-nova-levelup.jpg', 'gnp': 'ganti-nova-promote.jpg', 'gnr': 'ganti-nova-rules.jpg', 'gns': 'ganti-nova-store.jpg', 'gnt': 'ganti-rara.jpg', 'gntn': 'ganti-nova.jpg', 'gntr': 'ganti-rara2.jpg', 'gnts': 'ganti-asset', 'gnw': 'ganti-nova-welcome.jpg', 'gp3': 'ganti-nova.mp3', 'gp4': 'ganti-nova.mp4', 'gpg': 'ganti-nova2.jpg', 'grg': 'ganti-rara-games.jpg', 'grl': 'ganti-rara-levelup.jpg', 'grr': 'ganti-rara-rules.jpg', 'grw': 'ganti-rara-welcome.jpg', 'nvl': 'nova-large', 'rrl': 'rara-large' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const raw = String(text || '').trim()
  try {
    fs.mkdirSync(ASSET_DIR, { recursive: true })
    if (cmd === 'ganti' || cmd === 'ganti-asset') {
      const [sub, ...rest] = raw.split(/\s+/)
      const act = (sub || '').toLowerCase()
      if (act === 'list' || !act) {
        let files = []
        try { files = fs.readdirSync(ASSET_DIR).filter((f) => !f.endsWith('.bak')) } catch {}
        if (!files.length) return m.reply('🖼️ *Aset Bot*\nBelum ada aset yang diganti.\n\nPakai: kirim/reply gambar dengan caption ' + usedPrefix + 'ganti-rara.jpg\nAtau: ' + usedPrefix + 'ganti <nama-file.jpg> (kirim/reply media)')
        return m.reply('🖼️ *Aset Bot (' + ASSET_DIR + '):*\n' + files.map((f) => {
          let sz = 0
          try { sz = fs.statSync(path.join(ASSET_DIR, f)).size } catch {}
          return `• ${f} (${(sz / 1024).toFixed(1)} KB)`
        }).join('\n'))
      }
      const name = act.replace(/[^a-z0-9_.-]/g, '')
      if (!/^[a-z0-9_-]+\.(jpg|jpeg|png|webp|gif|mp3|mp4)$/.test(name)) return m.reply('Nama file tidak valid. Pakai huruf/angka/-/_ + ekstensi jpg/png/webp/gif/mp3/mp4.\nContoh: ' + usedPrefix + 'ganti menu-baru.jpg (kirim/reply media)')
      const buf = await getMedia(m)
      if (!buf) return m.reply('❌ Kirim/reply gambar/audio/video bersama perintah ini.\nContoh: kirim gambar dengan caption ' + usedPrefix + 'ganti ' + name)
      const dest = path.join(ASSET_DIR, name)
      if (fs.existsSync(dest)) fs.copyFileSync(dest, dest + '.bak')
      fs.writeFileSync(dest, buf)
      return m.reply(`✅ *berhasil*\n\nAset ${name} telah diganti (${(buf.length / 1024).toFixed(1)} KB).\nTersimpan: ${dest}`)
    }
    const target = ASSET_MAP[cmd]
    if (!target) return m.reply('Perintah aset tidak dikenal: ' + cmd)
    const buf = await getMedia(m)
    if (!buf) {
      return m.reply(`🖼️ *${cmd}*\n\nKirim/reply media untuk mengganti aset.\nFile tujuan: ${target}\nFolder: ${ASSET_DIR}\n\nContoh: kirim gambar dengan caption ${usedPrefix}${cmd}`)
    }
    const kind = target.endsWith('.mp3') ? 'audio' : target.endsWith('.mp4') ? 'video' : 'image'
    const ok = kind === 'image' ? isImageBuf(buf) : kind === 'audio' ? isAudioBuf(buf) : isVideoBuf(buf)
    if (!ok) return m.reply(`❌ Media tidak valid untuk ${target} (butuh ${kind === 'image' ? 'gambar JPG/PNG/WEBP/GIF' : kind === 'audio' ? 'audio MP3' : 'video MP4'}).`)
    const dest = path.join(ASSET_DIR, target)
    if (fs.existsSync(dest)) fs.copyFileSync(dest, dest + '.bak')
    fs.writeFileSync(dest, buf)
    return m.reply(`✅ *berhasil*\n\nAset ${target} telah diganti (${(buf.length / 1024).toFixed(1)} KB).\nTersimpan: ${dest}`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rara',
  alias: ["rara-large", "nova-large", "ganti-rara.jpg", "ganti-nova.jpg", "ganti-rara2.jpg", "ganti-nova2.jpg", "ganti-rara3.jpg", "ganti-nova3.jpg", "ganti-rara-demote.jpg", "ganti-nova-demote.jpg", "ganti-rara-games.jpg", "ganti-nova-games.jpg", "ganti-rara-goodbye.jpg", "ganti-nova-goodbye.jpg", "ganti-rara-levelup.jpg", "ganti-nova-levelup.jpg", "ganti-rara-promote.jpg", "ganti-nova-promote.jpg", "ganti-rara-rules.jpg", "ganti-nova-rules.jpg", "ganti-rara-store.jpg", "ganti-nova-store.jpg", "ganti-rara-welcome.jpg", "ganti-nova-welcome.jpg", "ganti-rara-winner.jpg", "ganti-nova-winner.jpg", "ganti-rara.mp3", "ganti-nova.mp3", "ganti-rara.mp4", "ganti-nova.mp4", "ganti", "ganti-asset", 'rrl', 'nvl', 'gnt', 'gntn', 'gntr', 'gpg', 'gang', 'gnd', 'grg', 'gng', 'grl', 'gnl', 'gnp', 'grr', 'gnr', 'gns', 'grw', 'gnw', 'ga3', 'gp3', 'ga4', 'gp4', 'gnts'],
  category: 'owner',
  description: 'Ganti aset gambar/audio/video bot (thumbnail menu, welcome, dll) (owner only)',
  usage: '.ganti-rara.jpg (kirim/reply gambar) | .ganti list',
  isOwner: true,
}
handler.command = ["rara", "rara-large", "nova-large", "ganti-rara.jpg", "ganti-nova.jpg", "ganti-rara2.jpg", "ganti-nova2.jpg", "ganti-rara3.jpg", "ganti-nova3.jpg", "ganti-rara-demote.jpg", "ganti-nova-demote.jpg", "ganti-rara-games.jpg", "ganti-nova-games.jpg", "ganti-rara-goodbye.jpg", "ganti-nova-goodbye.jpg", "ganti-rara-levelup.jpg", "ganti-nova-levelup.jpg", "ganti-rara-promote.jpg", "ganti-nova-promote.jpg", "ganti-rara-rules.jpg", "ganti-nova-rules.jpg", "ganti-rara-store.jpg", "ganti-nova-store.jpg", "ganti-rara-welcome.jpg", "ganti-nova-welcome.jpg", "ganti-rara-winner.jpg", "ganti-nova-winner.jpg", "ganti-rara.mp3", "ganti-nova.mp3", "ganti-rara.mp4", "ganti-nova.mp4", "ganti", "ganti-asset", "ga3", "ga4", "gang", "gnd", "gng", "gnl", "gnp", "gnr", "gns", "gnt", "gntn", "gntr", "gnts", "gnw", "gp3", "gp4", "gpg", "grg", "grl", "grr", "grw", "nvl", "rrl"]
handler.help = ["ganti-rara.jpg (kirim/reply gambar)", "ganti list", "ganti <nama-file> (kirim/reply media)"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler