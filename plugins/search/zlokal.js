// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-zlokal.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-zlokal.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-zlokal.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/search/zlokal.js): suite API lokal Indonesia —
// kode pos, wilayah (prov/kab/kota/kec/kel/pulau), klasemen liga, quotes anime,
// jadwal puasa sunnah, data sekolah, data pesantren, kamus undak-usuk Sunda, Quran.
// Implementasi ditulis dari nol memakai API publik tanpa key:
//  kodepos.vercel.app SUDAH MATI (402 DEPLOYMENT_DISABLED, dites VPS 2026-11-29)
//  -> zkodepos dialihkan ke Nominatim OpenStreetMap (address.postcode).
//  idn-area.up.railway.app, football-standings-api.vercel.app, katanime.vercel.app,
//  api.puasa-sunnah.granitebps.com, api-sekolah-indonesia.vercel.app,
//  api-pesantren-indonesia.vercel.app, hibersunda.vercel.app, quran-api-id.vercel.app.
// Trim konflik: katanime & puasasunnah sudah dimiliki plugin lain (target-commands.txt).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const NOM_UA = 'wabot-search/1.0 (research bot; contact: owner)'

const config = {
  name: 'zlokal',
  alias: ['zkodepos', 'carikodepos', 'zwilayah', 'zklasemen', 'klasemen', 'zkatanime', 'zpuasa', 'zsekolah', 'carisekolah', 'zpesantren', 'zbasa', 'basasunda', 'undakusukbasa', 'zquran', 'quranid', 'zko', 'crkd', 'zw', 'zkl', 'kla', 'zka', 'zsek', 'crs', 'zpe', 'bas', 'unda', 'qrnd'],
  category: 'search',
  description: 'API lokal Indonesia: kode pos, wilayah, klasemen, quotes anime, puasa, sekolah, pesantren, basa Sunda, Quran',
  usage: '.zlokal | .zkodepos menteng | .zwilayah kabupaten bandung | .zklasemen epl | .zkatanime luffy | .zpuasa | .zsekolah sman 1 | .zpesantren jawa barat | .zbasa makan | .zquran 112 1'
}

const LIGA = { epl: 'eng.1', premier: 'eng.1', inggris: 'eng.1', laliga: 'esp.1', spanyol: 'esp.1', seriea: 'ita.1', italia: 'ita.1', bundesliga: 'ger.1', jerman: 'ger.1', ligue1: 'fra.1', prancis: 'fra.1', eredivisie: 'ned.1', belanda: 'ned.1', brasil: 'bra.1', argentina: 'arg.1', mls: 'usa.1', meksiko: 'mex.1', turki: 'tur.1', arab: 'sau.1' }
const WILAYAH = { provinsi: 'provinces', kabupaten: 'regencies', kota: 'regencies', kecamatan: 'districts', kelurahan: 'villages', pulau: 'islands' }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, { ua = UA, tries = 3 } = {}) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': ua }, validateStatus: () => true })
      if (r.status === 200) return r.data
      if (r.status === 429 || r.status >= 500) { last = new Error('HTTP ' + r.status); await sleep(1500 * (i + 1)); continue }
      throw new Error('HTTP ' + r.status)
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
const pick = (d) => (d?.data ?? d?.result ?? d?.dataSekolah ?? d)
const short = (s, n = 120) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t }
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

function menu(p) {
  return `🇮🇩 *API Lokal Indonesia*\n\n` +
    `▸ ${p}zkodepos <daerah> — cari kode pos\n` +
    `▸ ${p}zwilayah <jenis> <nama> — provinsi/kabupaten/kota/kecamatan/kelurahan/pulau\n` +
    `▸ ${p}zklasemen <liga|list> — klasemen (epl, laliga, seriea, bundesliga, ...)\n` +
    `▸ ${p}zkatanime <kata> — quotes anime\n` +
    `▸ ${p}zpuasa [DD-MM-YYYY] — jadwal puasa sunnah\n` +
    `▸ ${p}zsekolah <nama> — cari sekolah\n` +
    `▸ ${p}zpesantren <provinsi>[|<kabupaten>] — data pesantren\n` +
    `▸ ${p}zbasa <kata> — kamus undak-usuk basa Sunda\n` +
    `▸ ${p}zquran <surah> [ayat] — Al-Quran + terjemahan`
}

async function kodepos(q) {
  const d = await getJson('https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(q + ', Indonesia') + '&format=json&addressdetails=1&limit=5', { ua: NOM_UA })
  const rows = (Array.isArray(d) ? d : []).filter((r) => r?.address?.postcode)
  if (!rows.length) return `Kode pos untuk "${q}" tidak ditemukan di OpenStreetMap. Coba nama daerah yang lebih spesifik (contoh: .zkodepos Monas Jakarta).`
  const lines = rows.slice(0, 5).map((r) => `• ${r.address.postcode} — ${r.display_name}`)
  return `📮 *Kode Pos: ${q}*\n\n${lines.join('\n')}\n\nSumber: OpenStreetMap / Nominatim`
}

async function wilayah(args) {
  const [jenisRaw, ...rest] = args
  const jenis = (jenisRaw || '').toLowerCase()
  if (!jenis || !WILAYAH[jenis]) {
    const d = await getJson('https://idn-area.up.railway.app/provinces')
    const list = pick(d)
    if (!Array.isArray(list) || !list.length) throw new Error('data provinsi kosong')
    return `🗺️ *Daftar Provinsi*\n\n${list.slice(0, 34).map((x) => `• ${x.name} (${x.code})`).join('\n')}\n\nPakai: .zwilayah <jenis> <nama> — jenis: provinsi, kabupaten, kota, kecamatan, kelurahan, pulau`
  }
  const nama = rest.join(' ').trim()
  if (!nama) return `Contoh: .zwilayah ${jenis} <nama>`
  const d = await getJson(`https://idn-area.up.railway.app/${WILAYAH[jenis]}?name=${encodeURIComponent(nama)}`)
  let list = pick(d)
  if (!Array.isArray(list)) list = []
  if (jenis === 'kota') list = list.filter((x) => /^kota/i.test(x.name || ''))
  if (!list.length) return `Wilayah ${jenis} "${nama}" tidak ditemukan.`
  return `🗺️ *${jenis[0].toUpperCase() + jenis.slice(1)}: ${nama}*\n\n${list.slice(0, 10).map((x) => `• ${x.name} — kode ${x.code}`).join('\n')}`
}

async function klasemen(arg) {
  const a = (arg || '').toLowerCase().trim()
  if (!a || a === 'list') {
    const d = await getJson('https://football-standings-api.vercel.app/leagues')
    const list = pick(d)
    const pop = ['eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'ned.1', 'bra.1', 'arg.1', 'usa.1']
    const rows = (Array.isArray(list) ? list : []).filter((l) => pop.includes(l.id))
    return `⚽ *Liga Populer*\n\n${rows.map((l) => `• ${l.name} — kode: ${l.id}`).join('\n')}\n\nPakai: .zklasemen <kode liga> (contoh: .zklasemen eng.1) atau nama: epl, laliga, seriea, bundesliga.`
  }
  const id = LIGA[a] || a
  const d = await getJson(`https://football-standings-api.vercel.app/leagues/${encodeURIComponent(id)}/standings`)
  const root = pick(d)
  // Bentuk ESPN: children[].standings.entries[] { team: {displayName}, stats: [{name, value}] }
  let entries = []
  const children = root?.children || root?.standings || []
  for (const c of Array.isArray(children) ? children : [children]) {
    const st = c?.standings
    const arr = Array.isArray(st) ? st : [st]
    for (const s of arr) {
      const e = s?.entries || s?.entry || []
      if (Array.isArray(e) && e.length) entries = e
    }
  }
  if (!entries.length && Array.isArray(root)) entries = root
  if (!entries.length) return `Klasemen liga "${id}" tidak ditemukan atau kosong. Coba .zklasemen list`
  const stat = (e, name) => { const s = (e.stats || []).find((x) => x.name === name); return s ? s.displayValue ?? s.value : '-' }
  const lines = entries.slice(0, 10).map((e, i) => {
    const team = e.team?.displayName || e.team?.name || e.name || '?'
    return `${i + 1}. ${team} — ${stat(e, 'points') ?? stat(e, 'pts')} poin (M${stat(e, 'wins')}/S${stat(e, 'ties')}/K${stat(e, 'losses')})`
  })
  return `⚽ *Klasemen ${id.toUpperCase()}*\n\n${lines.join('\n')}`
}

async function katanime(q) {
  const d = await getJson(`https://katanime.vercel.app/api/carikata?kata=${encodeURIComponent(q)}&page=1`)
  const list = pick(d)
  if (!Array.isArray(list) || !list.length) return `Quote anime dengan kata "${q}" tidak ditemukan.`
  const lines = list.slice(0, 5).map((x, i) => `${i + 1}. "${x.indo || x.english}"\n   — ${x.character || '?'} (${x.anime || '?'})`)
  return `💬 *Quotes Anime: ${q}*\n\n${lines.join('\n\n')}`
}

async function puasa(arg) {
  let tgl = todayStr()
  const m = String(arg || '').trim().match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/)
  if (m) tgl = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  const d = await getJson(`https://api.puasa-sunnah.granitebps.com/api/v1/fastings?tanggal=${tgl}`)
  const list = pick(d)
  if (!Array.isArray(list) || !list.length) return 'Jadwal puasa sunnah tidak ditemukan untuk tanggal tersebut.'
  const exact = list.find((x) => x.date === tgl)
  const upcoming = list.filter((x) => x.date >= tgl).slice(0, 5)
  const show = exact ? [exact] : upcoming
  const lines = show.map((x) => `• ${x.human_date || x.date} — ${x.type?.name || x.type_id} (${x.category?.name || ''})`)
  return `🌙 *Jadwal Puasa Sunnah*\n\n${lines.join('\n')}`
}

async function sekolah(q) {
  const d = await getJson(`https://api-sekolah-indonesia.vercel.app/sekolah?search=${encodeURIComponent(q)}`)
  const list = d?.dataSekolah || pick(d)
  if (!Array.isArray(list) || !list.length) return `Sekolah "${q}" tidak ditemukan.`
  const lines = list.slice(0, 5).map((x, i) => `${i + 1}. ${x.sekolah} (NPSN ${x.npsn})\n   ${x.bentuk || ''} • ${x.status === 'S' ? 'Swasta' : 'Negeri'} • ${x.kabupaten_kota || ''}\n   ${short(x.alamat_jalan || '', 90)}`)
  return `🏫 *Sekolah: ${q}*\n\n${lines.join('\n\n')}`
}

async function pesantren(arg) {
  const [provRaw, kabRaw] = String(arg || '').split('|').map((s) => s.trim())
  if (!provRaw) {
    const d = await getJson('https://api-pesantren-indonesia.vercel.app/provinsi.json')
    const list = pick(d)
    if (!Array.isArray(list)) throw new Error('data provinsi kosong')
    return `🕌 *Daftar Provinsi (Pesantren)*\n\n${list.map((x) => `• ${x.nama}`).join('\n')}\n\nPakai: .zpesantren <provinsi> atau .zpesantren <provinsi>|<kabupaten>`
  }
  const provs = pick(await getJson('https://api-pesantren-indonesia.vercel.app/provinsi.json'))
  const prov = (Array.isArray(provs) ? provs : []).find((x) => String(x.nama || '').toLowerCase().includes(provRaw.toLowerCase()))
  if (!prov) return `Provinsi "${provRaw}" tidak ditemukan.`
  if (!kabRaw) {
    const d = await getJson(`https://api-pesantren-indonesia.vercel.app/kabupaten/${prov.id}.json`)
    const list = pick(d)
    if (!Array.isArray(list) || !list.length) return `Kabupaten di ${prov.nama} tidak ditemukan.`
    return `🕌 *Kabupaten — ${prov.nama}*\n\n${list.slice(0, 30).map((x) => `• ${x.nama}`).join('\n')}\n\nPakai: .zpesantren ${prov.nama}|<kabupaten>`
  }
  const kabs = pick(await getJson(`https://api-pesantren-indonesia.vercel.app/kabupaten/${prov.id}.json`))
  const kab = (Array.isArray(kabs) ? kabs : []).find((x) => String(x.nama || '').toLowerCase().includes(kabRaw.toLowerCase()))
  if (!kab) return `Kabupaten "${kabRaw}" tidak ditemukan di ${prov.nama}.`
  const d = await getJson(`https://api-pesantren-indonesia.vercel.app/pesantren/${kab.id}.json`)
  const list = pick(d)
  if (!Array.isArray(list) || !list.length) return `Pesantren di ${kab.nama} tidak ditemukan.`
  const lines = list.slice(0, 8).map((x, i) => `${i + 1}. ${x.nama || x.name}${x.nspp ? ` (NSPP ${x.nspp})` : ''}\n   ${short(x.alamat || x.address || '', 100)}`)
  return `🕌 *Pesantren — ${kab.nama}, ${prov.nama}*\n\n${lines.join('\n\n')}`
}

async function basa(q) {
  const d = await getJson(`https://hibersunda.vercel.app/undakusukbasa/${encodeURIComponent(q)}`)
  const list = pick(d)
  if (!Array.isArray(list) || !list.length) return `Kata "${q}" tidak ditemukan di kamus undak-usuk basa Sunda.`
  const lines = list.slice(0, 5).map((x, i) => `${i + 1}. Loma: ${x.loma || '-'}\n   Sorangan: ${x.sorangan || '-'} • Batur: ${x.batur || '-'}\n   Arti (ID): ${x.bindo || '-'} • (EN): ${x.english || '-'}`)
  return `🗣️ *Undak-Usuk Basa Sunda: ${q}*\n\n${lines.join('\n\n')}`
}

async function quran(args) {
  const [surahRaw, ayatRaw] = String(args || '').trim().split(/\s+/)
  if (!surahRaw) {
    const d = await getJson('https://quran-api-id.vercel.app/surah')
    const list = pick(d)
    if (!Array.isArray(list)) throw new Error('daftar surah kosong')
    return `📖 *Daftar Surah (114)*\n\n${list.map((x) => `${x.number}. ${x.name?.transliteration?.id || ''} — ${x.name?.translation?.id || ''} (${x.numberOfVerses} ayat)`).join('\n')}\n\nPakai: .zquran <nomor surah> [ayat]`
  }
  const n = parseInt(surahRaw, 10)
  if (!n || n < 1 || n > 114) return 'Nomor surah harus 1–114.'
  if (ayatRaw) {
    const a = parseInt(ayatRaw, 10)
    const d = await getJson(`https://quran-api-id.vercel.app/surah/${n}/${a}`)
    const x = pick(d)
    if (!x?.text) return `Ayat ${a} surah ${n} tidak ditemukan.`
    return `📖 *QS ${n}:${a}*\n\n${x.text.arab}\n\n_${x.text.transliteration?.en || ''}_\n\n"${x.translation?.id || x.translation?.en || ''}"${x.tafsir?.id?.short ? `\n\nTafsir: ${short(x.tafsir.id.short, 400)}` : ''}`
  }
  const d = await getJson(`https://quran-api-id.vercel.app/surah/${n}`)
  const x = pick(d)
  const verses = x?.verses || x?.ayahs || []
  if (Array.isArray(verses) && verses.length) {
    const lines = verses.slice(0, 5).map((v) => {
      const num = v.number?.inSurah ?? v.number ?? '?'
      return `${num}. ${v.text?.arab || ''}\n   "${v.translation?.id || v.translation?.en || ''}"`
    })
    return `📖 *QS ${x.name?.transliteration?.id || n} (${x.numberOfVerses || verses.length} ayat)*\n\n${lines.join('\n\n')}\n\n... (menampilkan 5 ayat pertama — pakai .zquran ${n} <ayat> untuk ayat tertentu)`
  }
  return `📖 *QS ${x?.name?.transliteration?.id || n}*\n\n${short(x?.name?.translation?.id || '', 200)} — ${x?.numberOfVerses || '?'} ayat, ${x?.revelation?.id || ''}.`
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'bas': 'basasunda', 'crkd': 'carikodepos', 'crs': 'carisekolah', 'kla': 'klasemen', 'qrnd': 'quranid', 'unda': 'undakusukbasa', 'zka': 'zkatanime', 'zkl': 'zklasemen', 'zko': 'zkodepos', 'zpe': 'zpesantren', 'zsek': 'zsekolah', 'zw': 'zwilayah' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  try {
    if (command === 'zlokal' && !text) return m.reply(menu(p))
    if (command === 'zlokal') return m.reply(menu(p))
    if (['zkodepos', 'carikodepos'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}zkodepos Menteng Jakarta`)
      return m.reply(await kodepos(text))
    }
    if (command === 'zwilayah') return m.reply(await wilayah(text.split(/\s+/)))
    if (['zklasemen', 'klasemen'].includes(command)) return m.reply(await klasemen(text))
    if (['zkatanime', 'katanime'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}zkatanime luffy`)
      return m.reply(await katanime(text))
    }
    if (command === 'zpuasa') return m.reply(await puasa(text))
    if (['zsekolah', 'carisekolah'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}zsekolah sman 1 jakarta`)
      return m.reply(await sekolah(text))
    }
    if (['zpesantren'].includes(command)) return m.reply(await pesantren(text))
    if (['zbasa', 'basasunda', 'undakusukbasa'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}zbasa makan`)
      return m.reply(await basa(text.split(/\s+/)[0]))
    }
    if (['zquran', 'quranid'].includes(command)) return m.reply(await quran(text))
    return m.reply(menu(p))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['zlokal', 'zkodepos <daerah>', 'zwilayah <jenis> <nama>', 'zklasemen <liga>', 'zkatanime <kata>', 'zpuasa [tanggal]', 'zsekolah <nama>', 'zpesantren <prov>[|<kab>]', 'zbasa <kata>', 'zquran <surah> [ayat]']
handler.tags = ['search']

module.exports = handler