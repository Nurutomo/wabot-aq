// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-metatag.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-metatag.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-metatag.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/metatag.js): .metatag <url> — unduh
// halaman HTML lalu ekstrak title, description, keywords, canonical,
// favicon, Open Graph, dan Twitter Card (parser regex ditulis ulang).
// Tanpa API, tanpa key.
function attrValue(attrs, name) {
  const m = attrs.match(new RegExp(name + '\\s*=\\s*["\']([^"\']*)["\']', 'i'))
  return m ? m[1] : null
}

function extractMeta(html) {
  const out = { title: null, meta: {}, og: {}, twitter: {}, favicon: null, canonical: null }
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (title) out.title = title[1].replace(/<[^>]+>/g, '').trim()
  const metaRe = /<meta\s+([^>]+)>/gi
  let m
  while ((m = metaRe.exec(html)) !== null) {
    const attrs = m[1]
    const name = attrValue(attrs, 'name')
    const prop = attrValue(attrs, 'property')
    const content = attrValue(attrs, 'content')
    if (!content) continue
    if (prop && prop.toLowerCase().startsWith('og:')) out.og[prop] = content
    else if (name && name.toLowerCase().startsWith('twitter:')) out.twitter[name] = content
    else if (name) out.meta[name] = content
    else if (prop) out.meta[prop] = content
  }
  const canon = html.match(/<link\s+[^>]*rel\s*=\s*["']canonical["'][^>]*href\s*=\s*["']([^"']*)["']/i)
  if (canon) out.canonical = canon[1]
  const fav = html.match(/<link\s+[^>]*rel\s*=\s*["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*href\s*=\s*["']([^"']*)["']/i)
  if (fav) out.favicon = fav[1]
  return out
}

const config = {
  name: 'metatag',
  alias: ['met'],
  category: 'tools',
  description: 'Extract meta tags website (title, OG, Twitter, favicon)',
  usage: '.metatag <url>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const input = String(ctx.text ?? m.text ?? '').trim().split(/\s+/)[0] || ''
  if (!input) {
    return m.reply(`🏷️ *MetaTag*\n\nExtract meta tags dari website.\nInfo: title, description, OG tags, Twitter cards, favicon, canonical.\n\nContoh:\n${p}metatag https://github.com\n${p}metatag https://example.com`)
  }
  const url = /^https?:\/\//i.test(input) ? input : 'https://' + input
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (wabot-aq metatag)' },
      signal: AbortSignal.timeout(15000), redirect: 'follow'
    })
    if (!res.ok) return m.reply(`🏷️ *MetaTag*\n\nGagal fetch: ${res.status} ${res.statusText}`)
    const type = res.headers.get('content-type') || ''
    if (!type.includes('text/html')) return m.reply(`🏷️ *MetaTag*\n\nBukan halaman HTML! Content-Type: ${type.split(';')[0]}`)
    const html = await res.text()
    const meta = extractMeta(html)
    const lines = [`🏷️ *Meta Tags: ${url.replace(/^https?:\/\//, '')}*`, '']
    lines.push(`Title: ${meta.title || 'N/A'}`)
    if (meta.title && meta.title.length > 70) lines.push(`  ⚠️ Title > 70 karakter (${meta.title.length})`)
    const desc = meta.meta.description || meta.og.description || null
    lines.push('')
    lines.push(`Description: ${desc ? (desc.length > 120 ? desc.slice(0, 120) + '...' : desc) : 'N/A'}`)
    if (desc && desc.length > 160) lines.push(`  ⚠️ Description > 160 karakter (${desc.length})`)
    if (meta.meta.keywords) lines.push(`Keywords: ${meta.meta.keywords.slice(0, 80)}`)
    lines.push('')
    lines.push(`Canonical: ${meta.canonical || 'N/A'}`)
    lines.push(`Favicon: ${meta.favicon || 'N/A'}`)
    const ogKeys = Object.keys(meta.og)
    lines.push('')
    if (ogKeys.length) {
      lines.push(`Open Graph (${ogKeys.length} tags):`)
      for (const k of ogKeys) lines.push(`  ${k}: ${String(meta.og[k]).slice(0, 60)}`)
    } else lines.push('Open Graph: Tidak ada')
    const twKeys = Object.keys(meta.twitter)
    lines.push('')
    if (twKeys.length) {
      lines.push(`Twitter Card (${twKeys.length} tags):`)
      for (const k of twKeys) lines.push(`  ${k}: ${String(meta.twitter[k]).slice(0, 60)}`)
    } else lines.push('Twitter Card: Tidak ada')
    const other = Object.keys(meta.meta).filter((k) => k !== 'description' && k !== 'keywords')
    if (other.length) {
      lines.push('')
      lines.push(`Other Meta (${other.length} tags):`)
      for (const k of other.slice(0, 10)) lines.push(`  ${k}: ${String(meta.meta[k]).slice(0, 50)}`)
    }
    await m.reply(lines.slice(0, 40).join('\n'))
  } catch (e) {
    await m.reply(`🏷️ *MetaTag*\n\nError: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = ['metatag', 'met']
handler.help = ['metatag <url>']
handler.tags = ['tools']

module.exports = handler