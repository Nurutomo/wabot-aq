// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-lab.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-lab.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-lab.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Laboratorium fitur eksperimen (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function labs() { return getKey('lab:flags', {}) }
function saveLabs(l) { setKey('lab:flags', l) }
async function handler(m, { text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a, ...rest] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'tambah') {
      const name = (a || '').toLowerCase().replace(/[^a-z0-9_-]/g, '')
      if (!name) return m.reply(`Pakai: ${usedPrefix}lab tambah <nama> [deskripsi]\nContoh: ${usedPrefix}lab tambah modebaru Uji coba balasan AI pendek`)
      const l = labs()
      l[name] = { on: false, desc: rest.join(' ') || '' }
      saveLabs(l)
      return m.reply(`✅ Eksperimen "${name}" ditambahkan (OFF).\nNyalakan: ${usedPrefix}lab on ${name}`)
    }
    if (act === 'hapus' && a) {
      const l = labs(); delete l[a.toLowerCase()]; saveLabs(l)
      return m.reply(`✅ Eksperimen "${a}" dihapus.`)
    }
    if ((act === 'on' || act === 'off') && a) {
      const name = a.toLowerCase()
      const l = labs()
      if (!l[name]) return m.reply(`Eksperimen "${name}" tidak ada. Lihat: ${usedPrefix}lab list`)
      l[name].on = act === 'on'; saveLabs(l)
      return m.reply(`✅ Eksperimen "${name}": *${act === 'on' ? 'ON' : 'OFF'}*`)
    }
    const l = labs()
    const keys = Object.keys(l)
    if (!keys.length) return m.reply(`🔬 *Laboratorium Fitur*\nBelum ada eksperimen.\nTambah: ${usedPrefix}lab tambah <nama> [deskripsi]`)
    return m.reply('🔬 *Laboratorium Fitur:*\n' + keys.map((k) => `${l[k].on ? '🟢' : '⚪'} ${k}${l[k].desc ? ' — ' + l[k].desc : ''}`).join('\n') + `\n\nNyalakan/matikan: ${usedPrefix}lab on/off <nama>`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'lab',
  alias: ["eksperimen", "laboratorium", "eks", "labo"],
  category: 'owner',
  description: 'Laboratorium fitur eksperimen (owner only)',
  usage: '.lab list | .lab on <nama>',
  isOwner: true,
}
handler.command = ["lab", "eksperimen", "laboratorium", "eks", "labo"]
handler.help = ["lab list", "lab on/off <nama>", "lab tambah <nama> [deskripsi]", "lab hapus <nama>"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler