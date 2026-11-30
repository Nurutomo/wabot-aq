// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-briefing.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-briefing.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-briefing.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: smartbriefing (plugins/smart/smartbriefing.js) —
// briefing pagi: cuaca (wttr.in), jadwal sholat (api.myquran.com), dan
// berita terbaru (Google News RSS). Semua endpoint publik tanpa key.
// Kota sholat dicari di daftar kota MyQuran (default Jakarta). Ditulis dari nol.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
async function fetchT(url, ms = 10000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try { return await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal }) } finally { clearTimeout(timer) }
}
let kotaCache = null
async function findKotaId(name) {
  try {
    if (!kotaCache) {
      const res = await fetchT('https://api.myquran.com/v2/sholat/kota/semua', 12000)
      const j = await res.json().catch(() => null)
      kotaCache = Array.isArray(j?.data) ? j.data : []
    }
    const q = name.toLowerCase()
    const hit = kotaCache.find((k) => String(k.lokasi || '').toLowerCase().includes(q)) || kotaCache.find((k) => String(k.lokasi || '').toLowerCase().includes('jakarta'))
    return hit ? hit.id : '1301'
  } catch { return '1301' }
}
function rssTitles(xml, n = 5) {
  const items = []
  const re = /<item>([\s\S]*?)<\/item>/g
  let mm
  while ((mm = re.exec(xml)) && items.length < n) {
    const body = mm[1]
    const t = /<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/.exec(body)
    if (t) items.push(t[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim())
  }
  return items
}

const config = {
  name: 'smartbriefing',
  alias: ['smartbriefing', 'smrt'],
  category: 'other',
  description: 'Briefing pagi: cuaca + jadwal sholat + berita',
  usage: '.smartbriefing <kota>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const city = esc(ctx.text ?? '') || 'Jakarta'
  const now = new Date(Date.now() + 7 * 3600 * 1000)
  const y = now.getUTCFullYear()
  const mo = String(now.getUTCMonth() + 1).padStart(2, '0')
  const d = String(now.getUTCDate()).padStart(2, '0')
  const dateId = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })
  const out = ['🌅 *Smart Briefing — ' + dateId + '*', '']
  // Cuaca
  try {
    const res = await fetchT('https://wttr.in/' + encodeURIComponent(city) + '?format=%C+%t+%h+%w', 9000)
    const w = (await res.text()).trim()
    out.push('🌤️ *Cuaca ' + city + ':* ' + (w || 'tidak tersedia'))
  } catch { out.push('🌤️ *Cuaca ' + city + ':* gagal mengambil data') }
  // Jadwal sholat
  try {
    const id = await findKotaId(city)
    const res = await fetchT('https://api.myquran.com/v2/sholat/jadwal/' + id + '/' + y + '/' + mo + '/' + d, 9000)
    const j = await res.json().catch(() => null)
    const jd = j?.data?.jadwal
    if (jd) {
      out.push('', '🕌 *Jadwal Sholat (' + (j.data?.daerah || city) + '):*')
      out.push('Subuh ' + jd.subuh + ' • Dzuhur ' + jd.dzuhur + ' • Ashar ' + jd.ashar)
      out.push('Maghrib ' + jd.maghrib + ' • Isya ' + jd.isya)
    } else out.push('', '🕌 Jadwal sholat tidak tersedia untuk kota ini.')
  } catch { out.push('', '🕌 Jadwal sholat gagal diambil.') }
  // Berita
  try {
    const res = await fetchT('https://news.google.com/rss?hl=id&gl=ID&ceid=ID:id', 9000)
    const titles = rssTitles(await res.text(), 5)
    if (titles.length) {
      out.push('', '📰 *Berita Terbaru:*')
      titles.forEach((t, i) => out.push((i + 1) + '. ' + t))
    }
  } catch {}
  out.push('', '_Briefing otomatis — cuaca via wttr.in, sholat via MyQuran, berita via Google News._')
  return m.reply(out.join('\n'))
}

handler.command = ['smartbriefing', 'smrt']
handler.help = ['smartbriefing <kota>']
handler.tags = ['other']
module.exports = handler