// Migrated from plugins-foreign/rara-rewrite/rara-otherA-case.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-case.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-case.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (case/rara.js): .cping/.cspeed/.clatency = ukur latensi pesan,
// .lcase/.caselist/.allcase/.listallcase = daftar case bot,
// .lplugin/.pluginlist/.allplugin/.listallplugin = daftar semua plugin yang termuat,
// dikelompokkan per kategori. Implementasi ini ditulis dari nol memakai registry
// plugin bot sendiri (global.plugins) dan performance.now().
const { performance } = require('node:perf_hooks')

const COMMANDS = ['cping', 'cspeed', 'clatency', 'lcase', 'caselist', 'allcase', 'listallcase', 'lplugin', 'pluginlist', 'allplugin', 'listallplugin']

const config = {
  name: 'cping',
  alias: [...COMMANDS.filter((c) => c !== 'cping'), 'clat', 'csl', 'allc', 'lse', 'lp', 'pst', 'allp', 'lisn'],
  category: 'info',
  description: 'Cek latensi bot + daftar semua case dan plugin yang termuat',
  usage: 'cping | listallcase | listallplugin'
}

const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }
const fmtNum = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

function cmdNamesOf(plugin) {
  const c = plugin?.command
  if (Array.isArray(c)) return c.filter((x) => typeof x === 'string')
  if (typeof c === 'string') return [c]
  if (c instanceof RegExp) return [String(c.source).replace(/[^a-z0-9_|]/gi, '')]
  return []
}

function pluginListText(prefix) {
  const all = (typeof global !== 'undefined' && global.plugins) || {}
  const byTag = {}
  let total = 0
  for (const key of Object.keys(all)) {
    const p = all[key]
    if (!p || p.disabled) continue
    const names = cmdNamesOf(p)
    if (!names.length) continue
    total += names.length
    const tags = Array.isArray(p.tags) && p.tags.length ? p.tags : ['lainnya']
    for (const t of tags) {
      byTag[t] = byTag[t] || []
      byTag[t].push(...names)
    }
  }
  if (!total) return 'Belum ada plugin yang termuat. Coba restart bot dulu ya.'
  const lines = [`📋 *DAFTAR PLUGIN*`, ``, `Total: ${fmtNum(total)} command`, `Kategori: ${Object.keys(byTag).length}`, `────────────────`]
  for (const tag of Object.keys(byTag).sort()) {
    const names = [...new Set(byTag[tag])].sort()
    lines.push(``, `▸ ${tag} (${names.length})`)
    lines.push(names.map((n) => `${prefix}${n}`).join(' · '))
  }
  lines.push(``, `💡 Cari fitur: ${prefix}carifitur <nama>`)
  return lines.join('\n')
}

const CASE_LIST = [
  ['info', ['cping', 'listallcase', 'listallplugin']],
]
const CASE_ALIASES = {
  cping: ['cspeed', 'clatency'],
  listallcase: ['lcase', 'caselist', 'allcase'],
  listallplugin: ['lplugin', 'pluginlist', 'allplugin']
}

function caseListText(prefix) {
  const lines = ['📋 *DAFTAR CASE*', '', 'Total: 3 case', 'Kategori: 1', '────────────────', '', '▸ info']
  for (const cmd of CASE_LIST[0][1]) {
    const al = CASE_ALIASES[cmd] ? ` (${CASE_ALIASES[cmd].join(', ')})` : ''
    lines.push(`${prefix}${cmd}${al}`)
  }
  lines.push('', `💡 Lihat semua plugin: ${prefix}listallplugin`)
  return lines.join('\n')
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'allc': 'allcase', 'allp': 'allplugin', 'clat': 'clatency', 'csl': 'caselist', 'lisn': 'listallplugin', 'lp': 'lplugin', 'lse': 'listallcase', 'pst': 'pluginlist' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  try {
    if (cmd === 'cping' || cmd === 'cspeed' || cmd === 'clatency') {
      const start = performance.now()
      await react(m, '🕐')
      const sentAt = m.messageTimestamp ? m.messageTimestamp * 1000 : Date.now()
      const latency = Math.max(1, Date.now() - sentAt)
      const proc = (performance.now() - start).toFixed(2)
      const status = latency <= 100 ? '🟢 Excellent' : latency <= 300 ? '🟡 Good' : '🔴 Poor'
      await m.reply(`⚡ *CASE PING*\n\n▪ Latensi: ${latency} ms\n▪ Proses: ${proc} ms\n▪ Status: ${status}`)
      await react(m, '✅')
      return
    }
    if (cmd === 'lcase' || cmd === 'caselist' || cmd === 'allcase' || cmd === 'listallcase') {
      await react(m, '🔍')
      await m.reply(caseListText(p))
      await react(m, '✅')
      return
    }
    // lplugin / pluginlist / allplugin / listallplugin
    await react(m, '🔍')
    const full = pluginListText(p)
    const chunks = []
    for (let i = 0; i < full.length; i += 5500) chunks.push(full.slice(i, i + 5500))
    for (const c of chunks) await m.reply(c)
    await react(m, '✅')
  } catch (e) {
    await react(m, '❌')
    await m.reply(`❌ Gagal: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "allc", "allp", "clat", "csl", "lisn", "lp", "lse", "pst"]
handler.help = ['cping', 'listallcase', 'listallplugin']
handler.tags = ['info']

module.exports = handler