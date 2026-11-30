// Migrated from plugins-foreign/rara-rewrite/rara-toolsB-kalkulatur.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsB-kalkulatur.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsB-kalkulatur.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/kalkulatur.js): .kalkulatur <mode> ... —
// kalkulator kantoran Indonesia: PPh 21 (PTKP + tarif progresif Pasal 17
// UU HPP), BPJS Kesehatan & Ketenagakerjaan (JHT/JPN), THR prorata, lembur
// (1,5x/2x/3x/4x), dan take-home pay. Rumus ditulis ulang dari aturan
// pajak/ketenagakerjaan Indonesia yang berlaku umum. Tanpa API, tanpa key.
function rp(n) {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID')
}

const PTKP = { tk0: 54000000, tk1: 58500000, tk2: 63000000, tk3: 67500000, k0: 58500000, k1: 63000000, k2: 67500000, k3: 72000000 }
const TARIF = [
  { limit: 60000000, rate: 0.05 },
  { limit: 250000000, rate: 0.15 },
  { limit: 500000000, rate: 0.25 },
  { limit: 5000000000, rate: 0.30 },
  { limit: Infinity, rate: 0.35 }
]

function calcPPh21(gajiBruto, kawin, tanggungan) {
  const key = (kawin ? 'k' : 'tk') + Math.min(tanggungan, 3)
  const ptkp = PTKP[key] || 54000000
  const brutoSetahun = gajiBruto * 12
  const biayaJabatan = Math.min(brutoSetahun * 0.05, 6000000)
  const nettoSetahun = brutoSetahun - biayaJabatan
  const pkp = Math.max(nettoSetahun - ptkp, 0)
  let pphSetahun = 0
  let sisa = pkp
  let prev = 0
  for (const t of TARIF) {
    const kena = Math.min(sisa, t.limit - prev)
    if (kena <= 0) break
    pphSetahun += kena * t.rate
    sisa -= kena
    prev = t.limit
  }
  return { pphBulanan: pphSetahun / 12, pphSetahun, ptkp, pkp, nettoSetahun, biayaJabatan }
}

function calcBPJS(gajiBruto) {
  const kesCap = Math.min(gajiBruto, 12000000)
  const jpnCap = Math.min(gajiBruto, 10547400)
  const kesKaryawan = kesCap * 0.01
  const jhtKaryawan = gajiBruto * 0.02
  const jpnKaryawan = jpnCap * 0.01
  return { kesKaryawan, jhtKaryawan, jpnKaryawan, totalKaryawan: kesKaryawan + jhtKaryawan + jpnKaryawan, kesPerusahaan: kesCap * 0.04 }
}

function calcLembur(upahPerJam, jam, jenis) {
  if (jenis === 'kerja') return jam <= 1 ? upahPerJam * 1.5 * jam : upahPerJam * 1.5 + upahPerJam * 2 * (jam - 1)
  if (jenis === 'libur') return jam <= 7 ? upahPerJam * 2 * jam : upahPerJam * 2 * 7 + upahPerJam * 3 * (jam - 7)
  if (jenis === 'liburnasional') return jam <= 8 ? upahPerJam * 3 * jam : upahPerJam * 3 * 8 + upahPerJam * 4 * (jam - 8)
  return 0
}

const config = {
  name: 'kalkulatur',
  alias: ['klkl'],
  category: 'tools',
  description: 'Kalkulator kantoran: PPh21, BPJS, THR, lembur, THP',
  usage: '.kalkulatur <mode> <angka> ...'
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'klkl': 'kalkulatur' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const parts = String(ctx.text ?? m.text ?? '').trim().toLowerCase().split(/\s+/)
  const cmd = parts[0] || ''
  if (!cmd || cmd === 'help' || cmd === 'menu') {
    return m.reply(`🧮 *Kalkulatur Kantoran*\n\nMode:\n  ${p}kalkulatur pph21 <gaji> [k/tk] [tanggungan]\n  ${p}kalkulatur thr <gaji> [masa kerja bulan]\n  ${p}kalkulatur lembur <upah/jam> <jam> [kerja/libur/liburnasional]\n  ${p}kalkulatur bpjs <gaji>\n  ${p}kalkulatur thp <gaji> [k/tk] [tanggungan]\n\nKeterangan: k = kawin, tk = belum kawin, tanggungan 0-3.\n\nContoh:\n  ${p}kalkulatur pph21 10000000 k 1\n  ${p}kalkulatur thr 5000000 6\n  ${p}kalkulatur lembur 30000 4 kerja\n  ${p}kalkulatur thp 8000000 tk 0`)
  }
  const num = (i) => parseFloat(parts[i]) || 0
  try {
    if (cmd === 'pph21' || cmd === 'pph') {
      const gaji = num(1)
      if (!gaji) return m.reply(`Format: ${p}kalkulatur pph21 <gaji> [k/tk] [tanggungan]`)
      const kawin = parts[2] === 'k'
      const tg = Math.min(Math.max(parseInt(parts[3] || '0', 10) || 0, 0), 3)
      const r = calcPPh21(gaji, kawin, tg)
      return m.reply(`🧮 *PPh 21*\n\nGaji bruto/bln: ${rp(gaji)}\nStatus: ${kawin ? 'Kawin' : 'Belum kawin'}${tg ? `, tanggungan ${tg}` : ''}\nPTKP: ${rp(r.ptkp)}\nBiaya jabatan/thn: ${rp(r.biayaJabatan)}\nPenghasilan neto/thn: ${rp(r.nettoSetahun)}\nPKP: ${rp(r.pkp)}\n\nPPh 21/bln: *${rp(r.pphBulanan)}*\nPPh 21/thn: ${rp(r.pphSetahun)}`)
    }
    if (cmd === 'bpjs') {
      const gaji = num(1)
      if (!gaji) return m.reply(`Format: ${p}kalkulatur bpjs <gaji>`)
      const r = calcBPJS(gaji)
      return m.reply(`🧮 *BPJS (potongan karyawan)*\n\nGaji: ${rp(gaji)}\nKesehatan (1%): ${rp(r.kesKaryawan)}\nJHT (2%): ${rp(r.jhtKaryawan)}\nJPN (1%): ${rp(r.jpnKaryawan)}\n\nTotal potongan/bln: *${rp(r.totalKaryawan)}*\nKesehatan perusahaan (4%): ${rp(r.kesPerusahaan)}`)
    }
    if (cmd === 'thr') {
      const gaji = num(1)
      if (!gaji) return m.reply(`Format: ${p}kalkulatur thr <gaji> [masa kerja bulan]`)
      const bulan = Math.min(Math.max(parseInt(parts[2] || '12', 10) || 12, 0), 12)
      const thr = bulan >= 12 ? gaji : (bulan / 12) * gaji
      return m.reply(`🧮 *THR*\n\nGaji: ${rp(gaji)}\nMasa kerja: ${bulan} bulan\n\nTHR: *${rp(thr)}*${bulan < 12 ? ' (prorata)' : ' (1x gaji)'}`)
    }
    if (cmd === 'lembur') {
      const upah = num(1)
      const jam = num(2)
      if (!upah || !jam) return m.reply(`Format: ${p}kalkulatur lembur <upah/jam> <jam> [kerja/libur/liburnasional]`)
      const jenis = ['kerja', 'libur', 'liburnasional'].includes(parts[3]) ? parts[3] : 'kerja'
      const total = calcLembur(upah, jam, jenis)
      return m.reply(`🧮 *Lembur (${jenis})*\n\nUpah/jam: ${rp(upah)}\nJam lembur: ${jam}\n\nUpah lembur: *${rp(total)}*`)
    }
    if (cmd === 'thp' || cmd === 'takehome') {
      const gaji = num(1)
      if (!gaji) return m.reply(`Format: ${p}kalkulatur thp <gaji> [k/tk] [tanggungan]`)
      const kawin = parts[2] === 'k'
      const tg = Math.min(Math.max(parseInt(parts[3] || '0', 10) || 0, 0), 3)
      const pph = calcPPh21(gaji, kawin, tg)
      const bpjs = calcBPJS(gaji)
      const potongan = pph.pphBulanan + bpjs.totalKaryawan
      return m.reply(`🧮 *Take Home Pay*\n\nGaji bruto: ${rp(gaji)}\nPPh 21/bln: ${rp(pph.pphBulanan)}\nBPJS karyawan/bln: ${rp(bpjs.totalKaryawan)}\nTotal potongan: ${rp(potongan)}\n\nTHP: *${rp(gaji - potongan)}*`)
    }
    return m.reply(`❌ Mode tidak dikenal: ${cmd}\nKetik ${p}kalkulatur untuk daftar mode.`)
  } catch (e) {
    await m.reply(`❌ Kalkulatur gagal: ${String(e?.message || e).slice(0, 150)}`)
  }
}

handler.command = ['kalkulatur', 'klkl']
handler.help = ['kalkulatur <mode> ...']
handler.tags = ['tools']

module.exports = handler