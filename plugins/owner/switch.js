// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-switch.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-switch.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-switch.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Switch on/off semua fitur grup & otomatisasi bot (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

const GROUP_FEATURES = {
  welcome: 'Welcome', goodbye: 'Goodbye', autoreaction: 'Auto Reaction', autosticker: 'Auto Sticker',
  autoreply: 'Auto Reply', automedia: 'Auto Media', autodl: 'Auto Download', autosambut: 'Auto Sambut',
  autoforward: 'Auto Forward', antilinkgc: 'Anti Link Grup', antilinkall: 'Anti Link All',
  antivn: 'Anti VN', antifoto: 'Anti Foto', antivideo: 'Anti Video', antisticker: 'Anti Sticker',
  antitoxic: 'Anti Toxic', antikasar: 'Anti Kasar', anti18plus: 'Anti 18+', antibucin: 'Anti Bucin',
  antijudol: 'Anti Judol', antiribut: 'Anti Ribut', antibot: 'Anti Bot', antiphising: 'Anti Phising',
  antiswgc: 'Anti SW Grup', antitagsw: 'Anti Tag SW', antiremove: 'Anti Delete', anticustom: 'Anti Custom',
  antimedia: 'Anti Media', antidocument: 'Anti Document', antivirtex: 'Anti Virtex', antibug: 'Anti Bug',
  antinomorluar: 'Anti Nomor Luar', antispam: 'Anti Spam', mutegc: 'Mute Grup',
}
const GROUP_ALIASES = {
  antilink: 'antilinkgc', antigc: 'antilinkgc', antiall: 'antilinkall', asticker: 'antisticker',
  antidelete: 'antiremove', antihapus: 'antiremove', toxic: 'antitoxic', kasar: 'antikasar',
  nsfw: 'anti18plus', bucin: 'antibucin', judol: 'antijudol', ribut: 'antiribut', sambut: 'autosambut',
  forward: 'autoforward', reaction: 'autoreaction', sticker: 'autosticker', reply: 'autoreply',
  media: 'automedia', download: 'autodl', spam: 'antispam', bot: 'antibot', phising: 'antiphising',
  swgc: 'antiswgc', tagsw: 'antitagsw', antivid: 'antivideo', novideo: 'antivideo', avn: 'antivn',
  voice: 'antivn', vn: 'antivn', foto: 'antifoto', image: 'antifoto', photo: 'antifoto',
  mute: 'mutegc', virtex: 'antivirtex', virus: 'antivirtex', bug: 'antibug', nomorluar: 'antinomorluar',
  asing: 'antinomorluar', bye: 'goodbye', wb: 'welcome',
}
const GLOBAL_TOGGLES = {
  autojoingc: 'Auto Join Grup', autoreactsw: 'Auto React Status', autoread: 'Auto Read Pesan',
  autoreadsw: 'Auto Read Status', autotyping: 'Auto Typing',
}
const ALL = { ...GROUP_FEATURES, ...GLOBAL_TOGGLES }
const CATS = {
  'Utama': ['welcome', 'goodbye', 'autoreaction', 'autosticker', 'autoreply', 'automedia', 'autodl', 'autosambut', 'autoforward'],
  'Otomatisasi': ['autojoingc', 'autoreactsw', 'autoread', 'autoreadsw', 'autotyping'],
  'Anti Link': ['antilinkgc', 'antilinkall'],
  'Anti Media': ['antivn', 'antifoto', 'antivideo', 'antisticker', 'antimedia', 'antidocument'],
  'Anti Toxic': ['antitoxic', 'antikasar', 'anti18plus', 'antibucin', 'antijudol', 'antiribut'],
  'Anti Lain': ['antibot', 'antiphising', 'antiswgc', 'antitagsw', 'antiremove', 'anticustom', 'antispam', 'antivirtex', 'antibug', 'antinomorluar'],
  'Grup': ['mutegc'],
}
function normFeature(raw) {
  const f = String(raw || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (ALL[f]) return f
  if (GROUP_ALIASES[f]) return GROUP_ALIASES[f]
  return null
}
function setFeature(f, on) {
  const s = loadState()
  s['switch:' + f] = !!on
  saveState(s)
}
function getFeature(f) {
  return !!loadState()['switch:' + f]
}
function listText() {
  const lines = ['🔀 *SWITCH FITUR* — on/off per fitur']
  for (const [cat, feats] of Object.entries(CATS)) {
    lines.push(`\n*${cat}*`)
    for (const f of feats) lines.push(`${getFeature(f) ? '🟢' : '⚪'} ${f} — ${ALL[f]}`)
  }
  lines.push('\nPakai: .switch <fitur> on/off · .switch <fitur> status')
  lines.push('Catatan: saklar ini menyimpan status; penegakan otomatis di pesan masuk butuh hook dispatcher (belum dihubungkan).')
  return lines.join('\n')
}
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'aad': 'autoread', 'agc': 'autojoingc', 'auw': 'autoreactsw', 'ono': 'onofffitur', 'tog': 'togglefitur', 'trds': 'autoreadsw', 'tty': 'autotyping' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const raw = String(text || '').trim()
  const [a, b] = raw.split(/\s+/)
  if (GLOBAL_TOGGLES[cmd]) {
    const f = cmd
    const act = (a || '').toLowerCase()
    if (act === 'on' || act === 'off') {
      setFeature(f, act === 'on')
      return m.reply(`✅ ${ALL[f]}: *${act === 'on' ? 'ON' : 'OFF'}*`)
    }
    if (act === 'status' || !act) return m.reply(`ℹ️ ${ALL[f]}: *${getFeature(f) ? 'ON' : 'OFF'}*\nPakai: ${usedPrefix}${cmd} on/off`)
    return m.reply(`Pakai: ${usedPrefix}${cmd} on/off/status`)
  }
  if (!raw || (a || '').toLowerCase() === 'list') return m.reply(listText())
  const f = normFeature(a)
  if (!f) return m.reply(`❌ Fitur "${a}" tidak dikenal.\nLihat daftar: ${usedPrefix}switch list`)
  const act = (b || '').toLowerCase()
  if (act === 'on' || act === 'off') {
    setFeature(f, act === 'on')
    return m.reply(`✅ ${ALL[f]} (${f}): *${act === 'on' ? 'ON' : 'OFF'}*`)
  }
  if (act === 'status' || !act) return m.reply(`ℹ️ ${ALL[f]} (${f}): *${getFeature(f) ? 'ON' : 'OFF'}*\nPakai: ${usedPrefix}switch ${f} on/off`)
  return m.reply(`Pakai: ${usedPrefix}switch ${f} on/off/status`)
}
const config = {
  name: 'switch',
  alias: ["onoff", "onofffitur", "togglefitur", "autojoingc", "autoreactsw", "autoread", "autoreadsw", "autotyping", "ono", "tog", "agc", "auw", "aad", "trds", "tty"],
  category: 'owner',
  description: 'Switch on/off semua fitur grup & otomatisasi bot (owner only)',
  usage: '.switch <fitur> on/off | .switch list',
  isOwner: true,
}
handler.command = ["switch", "onoff", "onofffitur", "togglefitur", "autojoingc", "autoreactsw", "autoread", "autoreadsw", "autotyping", "aad", "agc", "auw", "ono", "tog", "trds", "tty"]
handler.help = ["switch <fitur> on/off/status", "switch list", "autoread on/off", "autotyping on/off"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler