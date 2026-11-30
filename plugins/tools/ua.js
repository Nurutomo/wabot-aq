// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-ua.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-ua.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-ua.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/ua.js): parse User-Agent jadi info browser,
// engine, OS, device & CPU + generator UA acak. Implementasi ini ditulis dari
// nol (parser regex sendiri + daftar UA umum).
const BROWSERS = [
  [/Edg\/([\d.]+)/, 'Microsoft Edge'], [/OPR\/([\d.]+)/, 'Opera'], [/Chrome\/([\d.]+)/, 'Chrome'],
  [/Firefox\/([\d.]+)/, 'Firefox'], [/Version\/([\d.]+).*Safari\//, 'Safari'], [/Safari\/([\d.]+)/, 'Safari'],
  [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'], [/Whale\/([\d.]+)/, 'Naver Whale']
]
const RANDOM_UA = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'
]
const config = {
  name: 'ua',
  alias: ['cekuaset', 'uaparse', 'useragent', 'ckst', 'uap', 'srg'],
  category: 'tools',
  description: 'Parse User-Agent jadi info browser, OS & device — plus UA acak siap pakai',
  usage: '.ua <string user-agent> | .ua acak'
}

function parse(ua) {
  let browser = 'Tidak dikenal'; let version = '-'
  for (const [re, name] of BROWSERS) {
    const m = ua.match(re)
    if (m) { browser = name; version = m[1]; break }
  }
  let os = 'Tidak dikenal'
  if (/Windows NT 10/.test(ua)) os = 'Windows 10/11'
  else if (/Windows NT 6\.3/.test(ua)) os = 'Windows 8.1'
  else if (/Windows NT 6\.1/.test(ua)) os = 'Windows 7'
  else if (/Mac OS X (\d+)[_.](\d+)/.test(ua)) { const m = ua.match(/Mac OS X (\d+)[_.](\d+)/); os = `macOS ${m[1]}.${m[2]}` }
  else if (/Android (\d+)/.test(ua)) { const m = ua.match(/Android (\d+)/); os = `Android ${m[1]}` }
  else if (/iPhone OS (\d+)_(\d+)/.test(ua)) { const m = ua.match(/iPhone OS (\d+)_(\d+)/); os = `iOS ${m[1]}.${m[2]}` }
  else if (/Linux/.test(ua)) os = 'Linux'
  else if (/CrOS/.test(ua)) os = 'ChromeOS'
  const mobile = /Mobile|Android|iPhone|iPad/.test(ua)
  const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : mobile ? 'Mobile' : 'Desktop'
  const engine = /AppleWebKit/.test(ua) ? 'WebKit/Blink' : /Gecko\//.test(ua) ? 'Gecko' : '-'
  const arch = /Win64|x86_64|WOW64/.test(ua) ? '64-bit' : /arm|aarch64/i.test(ua) ? 'ARM' : '32-bit'
  return [`Browser: ${browser} ${version}`, `Engine: ${engine}`, `OS: ${os}`, `Device: ${device} (${mobile ? 'mobile' : 'desktop'})`, `Arsitektur: ${arch}`].join('\n')
}

async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    if (!arg) { await m.reply('Contoh: .ua <string user-agent>\nContoh: .ua acak — dapat UA acak siap pakai'); return }
    if (arg.toLowerCase() === 'acak') {
      await m.reply(RANDOM_UA[Math.floor(Math.random() * RANDOM_UA.length)])
      return
    }
    await m.reply(parse(arg) + '\n\nUA:\n' + arg.slice(0, 500))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['ua <string user-agent>', 'ua acak']
handler.tags = ['tools']

module.exports = handler