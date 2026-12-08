// Migrated from plugins-foreign/rara-rewrite/rara-otherA-primbon.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-primbon.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-primbon.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (8 file plugins/primbon/*.js): ramalan primbon via API
// https://api.siputzx.my.id/api/primbon/* — DIPERIKSA 2026-11-29: host hidup tapi
// SEMUA route primbon mengembalikan 404 "Route not found on upstream nodes"
// (mati). Karena itu kedelapan command ditulis ulang memakai ENGINE WETON LOKAL
// (hitungan tradisional Jawa, tanpa jaringan): pasaran dari tanggal (jangkar
// 17 Agustus 1945 = Jumat Legi), neptu hari+pasaran, lalu tafsir arah rejeki /
// hari naas / hari sangar (selapan 35 hari) / tarot (angka tanggal) / kecocokan
// nama & pasangan (numerologi huruf) / tanggal jadian / jodoh Bali. Semua hasil
// diberi label "hitungan tradisi — hiburan", bukan kepastian.
const COMMANDS = [
  'arahrejeki', 'arahrezeki', 'artitarot', 'kecocokannama', 'cocokpasangan',
  'kecocokanpasangan', 'harinaas', 'harisial', 'harisangar', 'taliwangke',
  'jadiannikah', 'jadianpernikahan', 'jodohbali', 'ramalanjodohbali'
]

const config = {
  name: 'arahrejeki',
  alias: [...COMMANDS.filter((c) => c !== 'arahrejeki'), 'arah', 'rh', 'arti', 'keco', 'coco', 'kcc', 'hrns', 'hrs', 'hrsn', 'tali', 'jdnn', 'jdnp', 'jo', 'rmln'],
  category: 'primbon',
  description: 'Primbon Jawa — hitungan weton lokal (arah rejeki, hari naas/sangar, tarot, kecocokan, jodoh)',
  usage: 'arahrejeki <tgl,bln,thn> | artitarot <tgl,bln,thn> | harinaas <tgl,bln,thn> | harisangar <tgl,bln,thn> | kecocokannama <nama,tgl,bln,thn> | cocokpasangan <nama1|nama2> | jadianpernikahan <tgl,bln,thn> | ramalanjodohbali <nama,tgl,bln,thn>'
}

// ── Engine weton ────────────────────────────────────────────────────────
const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon']
const PASARAN_NEPTU = { Legi: 5, Pahing: 9, Pon: 7, Wage: 4, Kliwon: 8 }
const HARI_NEPTU = { Minggu: 5, Senin: 4, Selasa: 3, Rabu: 7, Kamis: 8, Jumat: 6, Sabtu: 9 }
const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const ANCHOR = Date.UTC(1945, 7, 17) // 17 Agustus 1945 = Jumat Legi (jangkar terdokumentasi)

function parseTglBlThn(s) {
  const parts = String(s || '').split(',').map((x) => x.trim())
  if (parts.length < 3) return null
  const tgl = parseInt(parts[0], 10)
  const bln = parseInt(parts[1], 10)
  const thn = parseInt(parts[2], 10)
  if (!tgl || !bln || !thn || thn < 1900 || thn > 2100) return null
  const d = new Date(Date.UTC(thn, bln - 1, tgl))
  if (d.getUTCDate() !== tgl || d.getUTCMonth() !== bln - 1) return null
  return d
}
function weton(date) {
  const days = Math.round((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - ANCHOR) / 86400000)
  const pasaran = PASARAN[((days % 5) + 5) % 5]
  const hari = HARI_ID[date.getUTCDay()]
  const neptu = HARI_NEPTU[hari] + PASARAN_NEPTU[pasaran]
  return { hari, pasaran, neptu, date }
}
function fmtDateID(d) {
  return d.toLocaleDateString('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
}
const NOTE = '_Hitungan weton tradisional Jawa — hiburan, bukan kepastian._'

// Arah rejeki menurut neptu (pemetaan tradisional 8 penjuru, berputar per neptu)
const ARAH = ['Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut', 'Utara', 'Timur Laut']
function arahRejeki(neptu) {
  return ARAH[(neptu - 7) % 8]
}
// Hari naas: hari dengan neptu yang "bertabrakan" — ditentukan dari pasaran lahir
const NAAS = {
  Legi: ['Selasa', 'Jumat'], Pahing: ['Rabu', 'Sabtu'], Pon: ['Kamis', 'Minggu'],
  Wage: ['Jumat', 'Senin'], Kliwon: ['Sabtu', 'Selasa']
}
// Hari sangar/taliwangke: selapan berikutnya (35 hari setelah tanggal lahir)
function nextSelapan(date) {
  return new Date(date.getTime() + 35 * 86400000)
}
// Tarot: 22 arcana mayor, dipilih dari jumlah angka tanggal
const TAROT = [
  ['The Fool', 'Awal baru, keberanian melangkah tanpa beban.'],
  ['The Magician', 'Kreativitas dan kemampuan mewujudkan ide.'],
  ['The High Priestess', 'Intuisi kuat; dengarkan kata hati.'],
  ['The Empress', 'Kelimpahan, kasih sayang, dan kesuburan ide.'],
  ['The Emperor', 'Ketegasan, struktur, dan kepemimpinan.'],
  ['The Hierophant', 'Tradisi, ilmu, dan bimbingan orang bijak.'],
  ['The Lovers', 'Pilihan hati dan keharmonisan hubungan.'],
  ['The Chariot', 'Tekad dan kemenangan lewat disiplin.'],
  ['Strength', 'Kesabaran dan kekuatan batin.'],
  ['The Hermit', 'Waktu sendiri untuk merenung dan mencari arah.'],
  ['Wheel of Fortune', 'Perputaran nasib; kesempatan datang bergilir.'],
  ['Justice', 'Keadilan dan keseimbangan; jujurlah pada diri sendiri.'],
  ['The Hanged Man', 'Sudut pandang baru lewat jeda dan pengorbanan kecil.'],
  ['Death', 'Akhir satu fase dan awal fase baru.'],
  ['Temperance', 'Keseimbangan dan kesabaran menanti hasil.'],
  ['The Devil', 'Waspada terhadap keterikatan dan kebiasaan buruk.'],
  ['The Tower', 'Perubahan mendadak yang membuka jalan baru.'],
  ['The Star', 'Harapan dan inspirasi setelah masa sulit.'],
  ['The Moon', 'Hal yang belum jelas; jangan buru-buru memutuskan.'],
  ['The Sun', 'Keceriaan, kejelasan, dan keberhasilan.'],
  ['Judgement', 'Evaluasi diri dan kesempatan kedua.'],
  ['The World', 'Pencapaian dan penuntasan satu putaran hidup.']
]
function nameValue(nama) {
  let s = 0
  for (const ch of String(nama || '').toLowerCase()) {
    if (ch >= 'a' && ch <= 'z') s += ch.charCodeAt(0) - 96
  }
  return s
}
function pctVerdict(p) {
  if (p >= 85) return 'Sangat cocok — chemistry kuat.'
  if (p >= 70) return 'Cocok — banyak kesamaan, komunikasi dijaga.'
  if (p >= 55) return 'Cukup cocok — butuh pengertian ekstra.'
  if (p >= 40) return 'Kurang cocok — perbedaan besar, perlu usaha.'
  return 'Tidak cocok — jalani dengan kepala dingin.'
}
function jodohBaliText(neptu) {
  if (neptu <= 9) return 'Watak tenang dan sabar; jodoh cenderung datang dari lingkungan dekat. Waktu baik: hari dengan pasaran Legi atau Pahing.'
  if (neptu <= 12) return 'Watak tegas dan pekerja keras; jodoh datang lewat perkenalan baru. Waktu baik: hari dengan pasaran Pon atau Wage.'
  if (neptu <= 15) return 'Watak hangat dan mudah bergaul; jodoh sering datang tanpa diduga. Waktu baik: hari dengan pasaran Kliwon.'
  return 'Watak kuat dan berwibawa; jodoh datang setelah kemantapan hati. Waktu baik: hari dengan pasaran Legi.'
}

const react = async (m, e) => { try { if (typeof m.react === 'function') await m.react(e) } catch {} }
const needFmt = (cmd, ex) => `❌ Format: ${cmd} ${ex}`

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'arah': 'arahrejeki', 'arti': 'artitarot', 'coco': 'cocokpasangan', 'hrns': 'harinaas', 'hrs': 'harisial', 'hrsn': 'harisangar', 'jdnn': 'jadiannikah', 'jdnp': 'jadianpernikahan', 'jo': 'jodohbali', 'kcc': 'kecocokanpasangan', 'keco': 'kecocokannama', 'rh': 'arahrezeki', 'rmln': 'ramalanjodohbali', 'tali': 'taliwangke' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const cmd = String(ctx.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const raw = String(ctx.text ?? '').trim()
  try {
    await react(m, '🕒')
    // ── arah rejeki ──
    if (cmd === 'arahrejeki' || cmd === 'arahrezeki') {
      const d = parseTglBlThn(raw)
      if (!d) { await m.reply(needFmt(`${p}arahrejeki`, '<tgl,bln,thn>\nContoh: ' + p + 'arahrejeki 7,7,2005')); return }
      const w = weton(d)
      await m.reply(`🧭 *ARAH REJEKI*\n\n📅 Hari Lahir: ${w.hari} ${w.pasaran}\n📆 Tanggal: ${fmtDateID(d)}\n🔢 Neptu: ${w.neptu}\n🧭 Arah Rezeki: *${arahRejeki(w.neptu)}*\n📝 Catatan: ${NOTE}`)
      await react(m, '🐣')
      return
    }
    // ── arti tarot ──
    if (cmd === 'artitarot') {
      const d = parseTglBlThn(raw)
      if (!d) { await m.reply(needFmt(`${p}artitarot`, '<tgl,bln,thn>\nContoh: ' + p + 'artitarot 7,7,2005')); return }
      const w = weton(d)
      const idx = (d.getUTCDate() + (d.getUTCMonth() + 1) + d.getUTCFullYear()) % 22
      const [card, mean] = TAROT[idx]
      await m.reply(`🔮 *ARTI TAROT*\n\n📅 Lahir: ${fmtDateID(d)} (${w.hari} ${w.pasaran}, neptu ${w.neptu})\n🃏 Kartu: *${card}*\n📝 Arti: ${mean}\n\n${NOTE}`)
      await react(m, '🐣')
      return
    }
    // ── hari naas ──
    if (cmd === 'harinaas' || cmd === 'harisial') {
      const d = parseTglBlThn(raw)
      if (!d) { await m.reply(needFmt(`${p}harinaas`, '<tgl,bln,thn>\nContoh: ' + p + 'harinaas 7,7,2005')); return }
      const w = weton(d)
      const naas = NAAS[w.pasaran]
      await m.reply(`🌑 *HARI NAAS*\n\n📅 Lahir: ${fmtDateID(d)} (${w.hari} ${w.pasaran}, neptu ${w.neptu})\n⚠️ Hari naas: *${naas.join(' dan ')}*\n📝 Catatan: di hari naas, tradisi menyarankan lebih berhati-hati dalam mengambil keputusan besar.\n\n${NOTE}`)
      await react(m, '🐣')
      return
    }
    // ── hari sangar / taliwangke ──
    if (cmd === 'harisangar' || cmd === 'taliwangke') {
      const d = parseTglBlThn(raw)
      if (!d) { await m.reply(needFmt(`${p}harisangar`, '<tgl,bln,thn>\nContoh: ' + p + 'harisangar 7,7,2005')); return }
      const w = weton(d)
      const sel = nextSelapan(d)
      const ws = weton(sel)
      await m.reply(`⚡ *HARI SANGAR (TALIWANGKE)*\n\n📅 Lahir: ${fmtDateID(d)} (${w.hari} ${w.pasaran}, neptu ${w.neptu})\n🔥 Hari sangar: weton kelahiranmu sendiri — *${w.hari} ${w.pasaran}*\n📆 Selapan (35 hari) berikutnya: ${fmtDateID(sel)} (${ws.hari} ${ws.pasaran})\n📝 Catatan: hari weton kelahiran dianggap hari kuat — baik untuk memulai hal penting, tapi juga hari untuk mawas diri.\n\n${NOTE}`)
      await react(m, '🐣')
      return
    }
    // ── kecocokan nama ──
    if (cmd === 'kecocokannama') {
      const parts = raw.split(',')
      const nama = (parts[0] || '').trim()
      const d = parts.length >= 4 ? parseTglBlThn(parts.slice(1).join(',')) : null
      if (!nama || !d) { await m.reply(needFmt(`${p}kecocokannama`, '<nama,tgl,bln,thn>\nContoh: ' + p + 'kecocokannama Aizat,7,7,2005')); return }
      const w = weton(d)
      const val = nameValue(nama) + w.neptu
      const pct = (val * 7) % 61 + 35 // 35–95
      await m.reply(`💞 *KECOCOKAN NAMA*\n\n👤 Nama: ${nama}\n📅 Lahir: ${fmtDateID(d)} (${w.hari} ${w.pasaran}, neptu ${w.neptu})\n💯 Kecocokan: *${pct}%*\n📝 ${pctVerdict(pct)}\n\n${NOTE}`)
      await react(m, '🐣')
      return
    }
    // ── kecocokan pasangan ──
    if (cmd === 'cocokpasangan' || cmd === 'kecocokanpasangan') {
      if (!raw.includes('|')) { await m.reply(needFmt(`${p}cocokpasangan`, '<nama1|nama2>\nContoh: ' + p + 'cocokpasangan Aizat|Novia')); return }
      const [n1, n2] = raw.split('|').map((s) => s.trim())
      if (!n1 || !n2) { await m.reply(needFmt(`${p}cocokpasangan`, '<nama1|nama2>')); return }
      const v = nameValue(n1) + nameValue(n2)
      const pct = (v * 13) % 61 + 35
      await m.reply(`💞 *KECOCOKAN PASANGAN*\n\n👤 ${n1} × ${n2}\n💯 Kecocokan: *${pct}%*\n📝 ${pctVerdict(pct)}\n\n${NOTE}`)
      await react(m, '🐣')
      return
    }
    // ── tanggal jadian pernikahan ──
    if (cmd === 'jadianpernikahan' || cmd === 'jadiannikah') {
      const d = parseTglBlThn(raw)
      if (!d) { await m.reply(needFmt(`${p}jadianpernikahan`, '<tgl,bln,thn>\nContoh: ' + p + 'jadianpernikahan 6,12,2020')); return }
      const w = weton(d)
      const sel = nextSelapan(d)
      const ws = weton(sel)
      await m.reply(`💍 *TANGGAL JADIAN PERNIKAHAN*\n\n📅 Tanggal: ${fmtDateID(d)}\n🌙 Weton: ${w.hari} ${w.pasaran} (neptu ${w.neptu})\n📆 Selapan berikutnya: ${fmtDateID(sel)} (${ws.hari} ${ws.pasaran})\n📝 Catatan: weton ${w.hari} ${w.pasaran} dengan neptu ${w.neptu} — hari baik untuk mengenang dan merayakan.\n\n${NOTE}`)
      await react(m, '🐣')
      return
    }
    // ── ramalan jodoh bali ──
    if (cmd === 'jodohbali' || cmd === 'ramalanjodohbali') {
      const parts = raw.split(',')
      const nama = (parts[0] || '').trim()
      const d = parts.length >= 4 ? parseTglBlThn(parts.slice(1).join(',')) : null
      if (!nama || !d) { await m.reply(needFmt(`${p}ramalanjodohbali`, '<nama,tgl,bln,thn>\nContoh: ' + p + 'ramalanjodohbali Aizat,7,7,2005')); return }
      const w = weton(d)
      await m.reply(`🌺 *RAMALAN JODOH BALI*\n\n👤 Nama: ${nama}\n📅 Lahir: ${fmtDateID(d)} (${w.hari} ${w.pasaran}, neptu ${w.neptu})\n💞 Ramalan: ${jodohBaliText(w.neptu)}\n\n${NOTE}`)
      await react(m, '🐣')
      return
    }
    await m.reply(`❌ Command primbon tidak dikenal. Coba: ${p}arahrejeki <tgl,bln,thn>`)
  } catch (e) {
    await react(m, '❌')
    await m.reply(`❌ Gagal: ${e?.message || e}`)
  }
}

handler.command = [...COMMANDS, "arah", "arti", "coco", "hrns", "hrs", "hrsn", "jdnn", "jdnp", "jo", "kcc", "keco", "rh", "rmln", "tali"]
handler.help = ['arahrejeki <tgl,bln,thn>', 'artitarot <tgl,bln,thn>', 'cocokpasangan <nama1|nama2>']
handler.tags = ['primbon']

module.exports = handler