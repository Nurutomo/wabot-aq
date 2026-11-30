// Migrated from plugins-foreign/rara-rewrite/rara-otherA-bootdoctor.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-bootdoctor.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-bootdoctor.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/bot/bootdoctor.js): cek kesehatan fitur — probe
// endpoint/API yang dipakai bot, laporkan yang bermasalah. Versi ini mem-probe
// endpoint PUBLIK TANPA KEY yang dipakai plugin bot ini (dog.ceo, TinyURL,
// Pollinations, DiceBear, OpenTDB, Photon, UnlimitedAI). Tidak ada key yang
// dicek/disimpan. Alias "healthcheck" DITRIM (sudah dipakai plugin lain) dan
// "doctor" diserahkan ke klaster doctor (4244).
// Catatan: laporan otomatis ke DM saat boot TIDAK diimplementasikan di plugin
// asing (butuh hook startup); toggle on/off hanya menyimpan preferensi.
const axios = require('axios')

const COMMANDS = ['bootdoctor', 'dokterfitur']
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const config = {
  name: 'bootdoctor',
  alias: ['dokterfitur', 'boot', 'dok'],
  category: 'bot',
  description: 'Cek kesehatan endpoint publik yang dipakai fitur bot (tanpa key)',
  usage: 'bootdoctor | bootdoctor status | bootdoctor on/off',
  isOwner: true
}

const PROBES = [
  { name: 'dog.ceo (foto anjing)', method: 'get', url: 'https://dog.ceo/api/breeds/image/random', ok: (r) => r.status === 200 && r.data?.status === 'success' },
  { name: 'TinyURL (shortlink)', method: 'get', url: 'https://tinyurl.com/api-create.php?url=https://example.com', ok: (r) => r.status === 200 && typeof r.data === 'string' && r.data.startsWith('http') },
  { name: 'Pollinations (gambar AI)', method: 'get', url: 'https://image.pollinations.ai/prompt/test?seed=1&width=128&height=128&nologo=true', ok: (r) => r.status === 200 && String(r.headers?.['content-type'] || '').startsWith('image/') },
  { name: 'DiceBear (avatar)', method: 'get', url: 'https://api.dicebear.com/7.x/bottts/png?seed=test&size=64', ok: (r) => r.status === 200 && String(r.headers?.['content-type'] || '').startsWith('image/') },
  { name: 'OpenTDB (soal kuis)', method: 'get', url: 'https://opentdb.com/api.php?amount=1&type=multiple', ok: (r) => r.status === 200 && r.data?.response_code === 0 },
  { name: 'Photon (geocoder Maps)', method: 'get', url: 'https://photon.komoot.io/api/?q=monas&limit=1', ok: (r) => r.status === 200 && Array.isArray(r.data?.features) },
  { name: 'UnlimitedAI (AI chat)', method: 'get', url: 'https://app.unlimitedai.chat/api/chat', ok: (r) => r.status === 405 || r.status === 200 },
  { name: 'Siputzx Primbon (SUDAH MATI)', method: 'get', url: 'https://api.siputzx.my.id/api/primbon/arah-rejeki?tgl=7&bln=7&thn=2005', ok: () => false }
]

const state = { enabled: false, lastRun: 0, lastSummary: '', autoBootDone: false, lastSent: 0 }
const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }
const fmtTgl = (ts) => new Date(ts).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) + ' WIB'

async function probeOne(p) {
  const t0 = Date.now()
  try {
    const r = await axios({ method: p.method, url: p.url, timeout: 20000, responseType: p.url.includes('pollinations') || p.url.includes('dicebear') ? 'arraybuffer' : 'json', headers: { 'User-Agent': UA }, validateStatus: () => true })
    const ok = p.ok(r)
    return { name: p.name, status: ok ? 'ok' : 'fail', ms: Date.now() - t0, code: r.status }
  } catch (e) {
    return { name: p.name, status: 'fail', ms: Date.now() - t0, code: String(e?.message || e).slice(0, 60) }
  }
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  if (sub === 'status') {
    const lines = [
      '🩺 *STATUS BOOT DOCTOR*', '━━━━━━━━━━━━━━',
      `▪ *Auto-cek pas boot:* ${state.enabled ? '✅ AKTIF' : '❌ MATI'} (tidak didukung plugin asing — cek manual)`,
      '', '📊 *RIWAYAT*', '━━━━━━━━━━━━━━'
    ]
    if (state.lastRun) {
      lines.push(`▪ *Cek terakhir:* 🕒 ${fmtTgl(state.lastRun)}`)
      lines.push(`▪ *Hasil:* ${state.lastSummary || 'belum ada data'}`)
    } else lines.push('Belum ada riwayat — cek pertama belum jalan')
    lines.push('', `💡 Ketik *${p}bootdoctor* buat cek ulang sekarang`)
    await m.reply(lines.join('\n'))
    return
  }
  if (sub === 'on' || sub === 'off' || sub === 'aktif' || sub === 'matikan') {
    state.enabled = sub === 'on' || sub === 'aktif'
    await m.reply(
      `🩺 *AUTO-CEK PAS BOOT: ${state.enabled ? 'AKTIF' : 'MATI'}*\n\n` +
      (state.enabled
        ? 'Preferensi disimpan, tapi laporan otomatis saat boot tidak jalan di plugin asing (butuh hook startup). Cek manual kapan saja: *' + p + 'bootdoctor*'
        : 'Cek manual kapan saja: *' + p + 'bootdoctor*')
    )
    return
  }
  await react(m, '🕒')
  const results = []
  for (const pr of PROBES) results.push(await probeOne(pr))
  const bad = results.filter((r) => r.status !== 'ok')
  state.lastRun = Date.now()
  state.lastSummary = `${results.length - bad.length}/${results.length} OK`
  const lines = ['🩺 *BOOT DOCTOR — HASIL CEK*', '━━━━━━━━━━━━━━']
  for (const r of results) lines.push(`${r.status === 'ok' ? '✅' : '❌'} ${r.name} — ${r.status === 'ok' ? `OK (${r.ms} ms)` : `GAGAL (HTTP ${r.code})`}`)
  lines.push('', `Ringkasan: *${state.lastSummary}*`)
  if (bad.length) lines.push(`❗ *${bad.length} ENDPOINT BERMASALAH* — fitur yang memakainya akan gagal sampai endpoint pulih.`)
  await m.reply(lines.join('\n'))
  await react(m, bad.length ? '⚠️' : '✅')
}

handler.command = [...COMMANDS, "boot", "dok"]
handler.help = ['bootdoctor', 'bootdoctor status']
handler.tags = ['bot']

module.exports = handler