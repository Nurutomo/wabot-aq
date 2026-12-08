// Migrated from plugins-foreign/rara-rewrite/rara-ownerB-loker.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerB-loker.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerB-loker.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI plugins/owner/loker.js):
// .loker (owner) — broadcast lowongan kerja remote otomatis ke target.
//   help/menu, aktif/on (grup: pilih mode), pilih/mode group|group_channel|
//   private (1/2/3), nonaktif/off, kata kunci, kategori (14 pilihan),
//   jadwal (maks 3 waktu, label Pagi/Siang/Sore), jumlah (1–10), test
//   (preview live), sumber (toggle/reset), status, reset (bersihkan ID
//   terkirim).
// Sumber live tanpa key: Remotive, Arbeitnow, TheMuse, Jobicy.
//   Sumber ID (LinkedIn/Jobstreet/Glints/Kalibrr/Indeed) butuh scraper
//   proprietary Rara — TIDAK tersedia di wabot; test hanya memakai 4 API
//   tanpa key di atas dan menyebut sumber ID tidak tersedia.
// Penyimpanan: memori proses + cermin global.db settings bila tersedia.
// Target default: grup tempat perintah dijalankan (mode group).
const MEM = globalThis.__raraOwnerB_mem || (globalThis.__raraOwnerB_mem = new Map())
function clone(v) { try { return v === undefined ? v : JSON.parse(JSON.stringify(v)) } catch { return v } }
function dbSettings() { try { const d = globalThis.db?.data || globalThis.global?.db?.data; return d && d.settings && typeof d.settings === 'object' ? d.settings : null } catch { return null } }
function loadSetting(key, fallback) {
  if (MEM.has(key)) return MEM.get(key)
  const s = dbSettings()
  if (s && s[key] !== undefined) { const v = clone(s[key]); MEM.set(key, v); return v }
  const v = typeof fallback === 'function' ? fallback() : clone(fallback)
  MEM.set(key, v); return v
}
function saveSetting(key, value) { MEM.set(key, value); try { const s = dbSettings(); if (s) s[key] = value } catch {} }
function argText(m, ctx = {}) {
  if (Array.isArray(ctx.args) && ctx.args.length) return ctx.args.map(String).join(' ').trim()
  if (Array.isArray(m.args) && m.args.length) return m.args.map(String).join(' ').trim()
  const t = String(ctx.text ?? '').trim()
  if (t) return t
  const raw = String(m.text || m.body || '').trim()
  const cmd = String(ctx.command || m.command || '')
  let s = raw.replace(/^[!#./\\]/, '')
  if (cmd && s.toLowerCase().startsWith(cmd.toLowerCase())) s = s.slice(cmd.length)
  return s.trim()
}
const argList = (m, ctx) => argText(m, ctx).split(/\s+/).filter(Boolean)
function ownerDenied(m, ctx = {}) {
  const vals = [m.isOwner, m.isROwner, ctx.isOwner, ctx.isROwner]
  return vals.some(v => v === false) && !vals.some(v => v === true)
}
function getSock(ctx = {}) { return ctx.sock || ctx.conn?.sock || ctx.conn || null }
async function fetchJson(url, timeoutMs = 15000) {
  const res = await fetch(url, { headers: { 'User-Agent': 'wabot-aq/loker' }, signal: AbortSignal.timeout(timeoutMs) })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}

const CATEGORY_OPTIONS = [
  { id: 'software-dev', label: 'Software Development' },
  { id: 'design', label: 'Design' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'sales', label: 'Sales' },
  { id: 'customer-support', label: 'Customer Support' },
  { id: 'data', label: 'Data' },
  { id: 'finance', label: 'Finance' },
  { id: 'hr', label: 'HR' },
  { id: 'management', label: 'Management' },
  { id: 'writing', label: 'Writing' },
  { id: 'qa', label: 'QA' },
  { id: 'devops', label: 'DevOps' },
  { id: 'product', label: 'Product' },
  { id: 'legal', label: 'Legal' }
]
const SOURCE_LIST = [
  { id: 'remotive', label: 'Remotive', available: true },
  { id: 'arbeitnow', label: 'Arbeitnow', available: true },
  { id: 'themuse', label: 'TheMuse', available: true },
  { id: 'jobicy', label: 'Jobicy', available: true },
  { id: 'linkedin', label: 'LinkedIn', available: false },
  { id: 'jobstreet', label: 'Jobstreet', available: false },
  { id: 'glints', label: 'Glints', available: false },
  { id: 'kalibrr', label: 'Kalibrr', available: false },
  { id: 'indeed', label: 'Indeed', available: false }
]
const MODE_LABELS = { 1: 'Grup (group)', 2: 'Grup + Channel (group_channel)', 3: 'Private (private)' }
const SCHEDULE_LABELS = ['Pagi', 'Siang', 'Sore']
function lokerCfg() {
  const cfg = loadSetting('lokerCfg', null)
  if (cfg && typeof cfg === 'object') {
    if (!Array.isArray(cfg.keywords)) cfg.keywords = []
    if (!Array.isArray(cfg.categories)) cfg.categories = []
    if (!Array.isArray(cfg.schedules)) cfg.schedules = []
    if (!Array.isArray(cfg.sources)) cfg.sources = ['remotive', 'arbeitnow', 'themuse', 'jobicy']
    if (!Array.isArray(cfg.sentIds)) cfg.sentIds = []
    if (cfg.count === undefined) cfg.count = 5
    if (cfg.mode === undefined) cfg.mode = 1
    if (cfg.enabled === undefined) cfg.enabled = false
    if (cfg.target === undefined) cfg.target = null
    return cfg
  }
  const fresh = { enabled: false, mode: 1, target: null, keywords: [], categories: [], schedules: [], count: 5, sources: ['remotive', 'arbeitnow', 'themuse', 'jobicy'], sentIds: [] }
  saveSetting('lokerCfg', fresh); return fresh
}
function statusText(cfg) {
  const lines = ['💼 *Loker Otomatis*', '']
  lines.push(`Status: ${cfg.enabled ? '🟢 AKTIF' : '🔴 NONAKTIF'}`)
  lines.push(`Mode: ${MODE_LABELS[cfg.mode] || cfg.mode}`)
  lines.push(`Target: ${cfg.target || '(belum diatur — aktifkan di grup target)'}`)
  lines.push(`Kata kunci: ${cfg.keywords.length ? cfg.keywords.join(', ') : '(semua)'}`)
  lines.push(`Kategori: ${cfg.categories.length ? cfg.categories.join(', ') : '(semua)'}`)
  lines.push(`Jadwal: ${cfg.schedules.length ? cfg.schedules.map((t, i) => `${SCHEDULE_LABELS[i] || 'Waktu ' + (i + 1)} ${t}`).join(' • ') : '(belum diatur)'}`)
  lines.push(`Jumlah per kirim: ${cfg.count}`)
  lines.push(`Sumber aktif: ${cfg.sources.filter(s => SOURCE_LIST.find(x => x.id === s && x.available)).join(', ') || '(tidak ada)'}`)
  lines.push(`ID terkirim: ${cfg.sentIds.length}`)
  lines.push('')
  lines.push('Perintah:')
  lines.push('.loker aktif/on — aktifkan (di grup target)')
  lines.push('.loker pilih <group|group_channel|private> — pilih mode')
  lines.push('.loker nonaktif/off — matikan')
  lines.push('.loker kata <kata kunci, pisah koma>')
  lines.push('.loker kategori <id kategori, pisah koma>')
  lines.push('.loker jadwal <HH:MM,HH:MM,...> (maks 3)')
  lines.push('.loker jumlah <1-10>')
  lines.push('.loker sumber <list|toggle|reset> — kelola sumber')
  lines.push('.loker test — preview lowongan sekarang')
  lines.push('.loker status — status saat ini')
  lines.push('.loker reset — bersihkan ID terkirim')
  lines.push('')
  lines.push('Kategori: ' + CATEGORY_OPTIONS.map(c => c.id).join(', '))
  return lines.join('\n')
}
function matchesJob(job, cfg) {
  const hay = ((job.title || '') + ' ' + (job.category || '') + ' ' + (job.tags || []).join(' ')).toLowerCase()
  if (cfg.keywords.length) {
    const ok = cfg.keywords.some(k => hay.includes(k.toLowerCase()))
    if (!ok) return false
  }
  if (cfg.categories.length) {
    const cat = (job.category || '').toLowerCase()
    const ok = cfg.categories.some(c => cat.includes(c.toLowerCase().replace('-', ' ')) || cat.includes(c.toLowerCase()))
    if (!ok) return false
  }
  return true
}
async function fetchJobs(cfg) {
  const jobs = []
  const seen = new Set()
  const push = (j) => { if (j && j.title && j.url && !seen.has(j.url)) { seen.add(j.url); jobs.push(j) } }
  if (cfg.sources.includes('remotive')) {
    try {
      const data = await fetchJson('https://remotive.com/api/remote-jobs?limit=20')
      for (const j of (data?.jobs || [])) push({ id: 'remotive-' + j.id, title: j.title, company: j.company_name, category: j.category, location: j.candidate_required_location || 'Remote', url: j.url, tags: j.tags || [] })
    } catch {}
  }
  if (cfg.sources.includes('arbeitnow')) {
    try {
      const data = await fetchJson('https://www.arbeitnow.com/api/job-board-api?page=1')
      for (const j of (data?.data || [])) push({ id: 'arbeitnow-' + j.slug, title: j.title, company: j.company_name, category: '', location: j.location || 'Remote', url: j.url, tags: j.tags || [] })
    } catch {}
  }
  if (cfg.sources.includes('themuse')) {
    try {
      const data = await fetchJson('https://www.themuse.com/api/public/jobs?page=0&limit=20')
      for (const j of (data?.results || [])) push({ id: 'themuse-' + j.id, title: j.name, company: j.company?.name || '', category: j.categories?.[0]?.name || '', location: (j.locations?.[0]?.name || 'Remote'), url: j.refs?.landing_page || '', tags: [] })
    } catch {}
  }
  if (cfg.sources.includes('jobicy')) {
    try {
      const data = await fetchJson('https://jobicy.com/api/v2/remote-jobs')
      for (const j of (data?.jobs || [])) push({ id: 'jobicy-' + j.id, title: j.jobTitle, company: j.companyName, category: j.jobCategory?.[0] || '', location: j.jobGeo || 'Remote', url: j.url, tags: j.jobTags || [] })
    } catch {}
  }
  return jobs.filter(j => matchesJob(j, cfg))
}
function formatJobs(jobs, cfg, title) {
  let text = `💼 *${title}*\n\n`
  if (!jobs.length) return text + 'Tidak ada lowongan yang cocok dengan filter saat ini.\n\nCoba ubah kata kunci/kategori atau cek sumber yang aktif.'
  jobs.slice(0, cfg.count || 5).forEach((j, i) => {
    text += `${i + 1}. *${j.title}*\n`
    if (j.company) text += `   🏢 ${j.company}\n`
    if (j.category) text += `   📂 ${j.category}\n`
    if (j.location) text += `   📍 ${j.location}\n`
    text += `   🔗 ${j.url}\n\n`
  })
  return text.trim()
}
async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  const prefix = String(ctx.usedPrefix || ctx.prefix || m.prefix || '.')
  if (ownerDenied(m, ctx)) return m.reply('❌ Khusus owner.')
  const args = argList(m, ctx)
  const action = (args[0] || '').toLowerCase()
  const cfg = lokerCfg()
  const save = () => saveSetting('lokerCfg', cfg)
  const sock = getSock(ctx)
  if (!action || action === 'help' || action === 'menu' || action === 'status') return m.reply(statusText(cfg))
  if (action === 'aktif' || action === 'on') {
    const isGroup = m.isGroup || (m.chat && String(m.chat).endsWith('@g.us'))
    if (!isGroup) {
      return m.reply(`💼 *Aktifkan Loker Otomatis*\n\nPerintah ini harus dijalankan di grup target.\n\nPilih mode dulu:\n${prefix}loker pilih group — kirim ke grup ini\n${prefix}loker pilih group_channel — grup + channel\n${prefix}loker pilih private — kirim ke chat ini`)
    }
    cfg.enabled = true
    cfg.target = m.chat
    save()
    return m.reply(`✅ *Loker Otomatis AKTIF*\n\nMode: ${MODE_LABELS[cfg.mode]}\nTarget: ${m.chat}\nJadwal: ${cfg.schedules.length ? cfg.schedules.join(', ') : '(belum diatur — atur dengan ' + prefix + 'loker jadwal)'}\n\nKirim preview: ${prefix}loker test`)
  }
  if (action === 'pilih' || action === 'mode') {
    const raw = (args[1] || '').toLowerCase()
    const map = { '1': 1, 'group': 1, '2': 2, 'group_channel': 2, 'group-channel': 2, '3': 3, 'private': 3 }
    const mode = map[raw]
    if (!mode) return m.reply(`Format: ${prefix}loker pilih <group|group_channel|private>\n\n1 = Grup\n2 = Grup + Channel\n3 = Private`)
    cfg.mode = mode; save()
    return m.reply(`✅ Mode loker diset: ${MODE_LABELS[mode]}`)
  }
  if (action === 'nonaktif' || action === 'off') {
    cfg.enabled = false; save()
    return m.reply(`❌ *Loker Otomatis NONAKTIF*`)
  }
  if (action === 'kata' || action === 'kunci' || action === 'keyword') {
    const rest = args.slice(1).join(' ').trim()
    if (!rest) return m.reply(`Kata kunci saat ini: ${cfg.keywords.length ? cfg.keywords.join(', ') : '(semua)'}\n\nFormat: ${prefix}loker kata <kata, pisah koma>\nContoh: ${prefix}loker kata developer, designer`)
    cfg.keywords = rest.split(',').map(s => s.trim()).filter(Boolean); save()
    return m.reply(`✅ Kata kunci diset: ${cfg.keywords.join(', ')}`)
  }
  if (action === 'kategori') {
    const rest = args.slice(1).join(' ').trim().toLowerCase()
    if (!rest) {
      let t = `Kategori saat ini: ${cfg.categories.length ? cfg.categories.join(', ') : '(semua)'}\n\nKategori tersedia:\n`
      for (const c of CATEGORY_OPTIONS) t += `• ${c.id} — ${c.label}\n`
      t += `\nFormat: ${prefix}loker kategori <id, pisah koma>`
      return m.reply(t)
    }
    const ids = rest.split(',').map(s => s.trim()).filter(Boolean)
    const invalid = ids.filter(id => !CATEGORY_OPTIONS.some(c => c.id === id))
    if (invalid.length) return m.reply(`Kategori tidak dikenal: ${invalid.join(', ')}\n\nKategori: ${CATEGORY_OPTIONS.map(c => c.id).join(', ')}`)
    cfg.categories = ids; save()
    return m.reply(`✅ Kategori diset: ${ids.join(', ')}`)
  }
  if (action === 'jadwal') {
    const rest = args.slice(1).join(' ')
    const times = rest.split(/[\s,]+/).filter(Boolean)
    if (!times.length || times.length > 3) return m.reply(`Format: ${prefix}loker jadwal <HH:MM,HH:MM,...> (maks 3)\n\nContoh: ${prefix}loker jadwal 08:00,12:00,17:00`)
    const ok = times.every(t => /^([01]?\d|2[0-3]):[0-5]\d$/.test(t))
    if (!ok) return m.reply(`Format jam salah. Gunakan HH:MM, contoh: 08:00,12:00,17:00`)
    cfg.schedules = times.map(t => { const [h, mm] = t.split(':'); return `${h.padStart(2, '0')}:${mm}` }); save()
    return m.reply(`✅ Jadwal loker diset:\n${cfg.schedules.map((t, i) => `${SCHEDULE_LABELS[i]} ${t}`).join('\n')}`)
  }
  if (action === 'jumlah') {
    const n = parseInt(args[1], 10)
    if (isNaN(n) || n < 1 || n > 10) return m.reply(`Format: ${prefix}loker jumlah <1-10>\n\nSaat ini: ${cfg.count}`)
    cfg.count = n; save()
    return m.reply(`✅ Jumlah lowongan per kirim diset: ${n}`)
  }
  if (action === 'sumber') {
    const sub = (args[1] || '').toLowerCase()
    if (!sub || sub === 'list') {
      let t = `📚 *Sumber Lowongan*\n\n`
      for (const s of SOURCE_LIST) {
        const active = cfg.sources.includes(s.id)
        t += `${active ? '✅' : '❌'} ${s.label} — ${s.available ? 'tersedia' : 'TIDAK TERSEDIA (scraper ID proprietary, tidak bisa dipakai di wabot)'}\n`
      }
      t += `\nFormat:\n${prefix}loker sumber toggle <id>\n${prefix}loker sumber reset`
      return m.reply(t)
    }
    if (sub === 'reset') {
      cfg.sources = ['remotive', 'arbeitnow', 'themuse', 'jobicy']; save()
      return m.reply(`✅ Sumber direset ke default: ${cfg.sources.join(', ')}`)
    }
    if (sub === 'toggle') {
      const id = (args[2] || '').toLowerCase()
      const src = SOURCE_LIST.find(s => s.id === id)
      if (!src) return m.reply(`Sumber tidak dikenal: ${id}\n\nSumber: ${SOURCE_LIST.map(s => s.id).join(', ')}`)
      if (!src.available) return m.reply(`❌ Sumber ${src.label} tidak tersedia di wabot (scraper ID proprietary Rara — tidak bisa ditulis ulang tanpa menyalin kode).`)
      if (cfg.sources.includes(id)) cfg.sources = cfg.sources.filter(s => s !== id)
      else cfg.sources.push(id)
      save()
      return m.reply(`✅ Sumber ${src.label}: ${cfg.sources.includes(id) ? 'AKTIF' : 'NONAKTIF'}`)
    }
    return m.reply(`Format: ${prefix}loker sumber <list|toggle <id>|reset>`)
  }
  if (action === 'test') {
    try {
      const jobs = await fetchJobs(cfg)
      const fresh = jobs.filter(j => !cfg.sentIds.includes(j.id))
      const list = fresh.length ? fresh : jobs
      return m.reply(formatJobs(list, cfg, 'Preview Lowongan (test)') + `\n\nSumber: ${cfg.sources.join(', ')} • ID sumber LinkedIn/Jobstreet/Glints/Kalibrr/Indeed tidak tersedia di wabot.`)
    } catch (e) { return m.reply(`❌ Gagal mengambil lowongan: ${e.message}`) }
  }
  if (action === 'reset') {
    cfg.sentIds = []; save()
    return m.reply(`✅ ID lowongan terkirim dibersihkan. Lowongan lama bisa dikirim lagi.`)
  }
  return m.reply(`Perintah tidak dikenal. Ketik ${prefix}loker untuk bantuan.`)
}

const config = {
  name: 'loker',
  alias: [],
  category: 'owner',
  description: 'Broadcast lowongan kerja remote otomatis (Remotive/Arbeitnow/TheMuse/Jobicy, tanpa key)',
  usage: '.loker <aktif|pilih|kata|kategori|jadwal|jumlah|sumber|test|status|reset>',
  isOwner: true
}

handler.command = ['loker']
handler.help = ['loker <aktif|pilih|kata|kategori|jadwal|jumlah|sumber|test|status|reset>']
handler.tags = ['owner']

module.exports = handler