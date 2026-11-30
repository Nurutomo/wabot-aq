// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-chart.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-chart.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-chart.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/chart.js): bikin grafik bar dari data
// (label + nilai) — referensi menggambar dengan canvas lokal. Canvas tidak
// terpasang di VPS, jadi implementasi ini ditulis dari nol memakai QuickChart
// public API (tanpa key) yang mengembalikan gambar PNG grafik.
const config = {
  name: 'chart',
  alias: ['barchart', 'grafik', 'graph', 'barc'],
  category: 'tools',
  description: 'Bikin grafik bar dari data sendiri (QuickChart, tanpa key)',
  usage: '.chart <label>,<label> | <nilai>,<nilai>  atau  .chart <nilai>,<nilai>'
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  try {
    if (!arg) {
      await m.reply('Contoh: .chart Apel,Jeruk,Mangga | 10,25,15\nContoh: .chart 5,10,7 (label otomatis Data 1, 2, 3)')
      return
    }
    let labels, values
    if (arg.includes('|')) {
      const [l, v] = arg.split('|')
      labels = l.split(',').map((s) => s.trim()).filter(Boolean)
      values = v.split(',').map((s) => Number(s.trim()))
    } else {
      values = arg.split(',').map((s) => Number(s.trim()))
      labels = values.map((_, i) => 'Data ' + (i + 1))
    }
    if (!values.length || values.some((v) => Number.isNaN(v)) || labels.length !== values.length) {
      await m.reply('Format tidak valid. Contoh: .chart Apel,Jeruk | 10,25')
      return
    }
    if (values.length > 20) { await m.reply('Maksimal 20 data.'); return }
    const cfg = { type: 'bar', data: { labels, datasets: [{ label: 'Nilai', data: values }] }, options: { plugins: { legend: { display: false } } } }
    const url = 'https://quickchart.io/chart?c=' + encodeURIComponent(JSON.stringify(cfg)) + '&width=800&height=450&backgroundColor=white'
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) })
    if (!res.ok) throw new Error('QuickChart HTTP ' + res.status)
    const buf = Buffer.from(await res.arrayBuffer())
    const head = buf.subarray(0, 8)
    const isPng = head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47
    if (!isPng || buf.length < 1000) throw new Error('QuickChart tidak mengembalikan gambar PNG')
    await sock.sendMessage(m.chat, { image: buf, caption: `Grafik: ${labels.map((l, i) => `${l}=${values[i]}`).join(', ')}` }, { quoted: m })
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['chart <label>,<label> | <nilai>,<nilai>']
handler.tags = ['tools']

module.exports = handler