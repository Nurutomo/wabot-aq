// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-nikparser2.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-nikparser2.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-nikparser2.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/nikparser2.js): parse dan validasi NIK KTP
// v2 — referensi mencoba API siputzx (endpoint-nya kini 404) lalu fallback
// parse manual. Implementasi ini ditulis dari nol dan sepenuhnya lokal:
// decode format NIK dari NIK yang diberikan pengguna sendiri (provinsi,
// tanggal lahir, gender). Tidak ada data yang dikirim ke server mana pun.
const PROV = { 11: 'Aceh', 12: 'Sumatera Utara', 13: 'Sumatera Barat', 14: 'Riau', 15: 'Jambi', 16: 'Sumatera Selatan', 17: 'Bengkulu', 18: 'Lampung', 19: 'Kep. Bangka Belitung', 21: 'Kep. Riau', 31: 'DKI Jakarta', 32: 'Jawa Barat', 33: 'Jawa Tengah', 34: 'DI Yogyakarta', 35: 'Jawa Timur', 36: 'Banten', 51: 'Bali', 52: 'Nusa Tenggara Barat', 53: 'Nusa Tenggara Timur', 61: 'Kalimantan Barat', 62: 'Kalimantan Tengah', 63: 'Kalimantan Selatan', 64: 'Kalimantan Timur', 65: 'Kalimantan Utara', 71: 'Sulawesi Utara', 72: 'Sulawesi Tengah', 73: 'Sulawesi Selatan', 74: 'Sulawesi Tenggara', 75: 'Gorontalo', 76: 'Sulawesi Barat', 81: 'Maluku', 82: 'Maluku Utara', 91: 'Papua', 92: 'Papua Barat' }
const BULAN = { '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April', '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus', '09': 'September', 10: 'Oktober', 11: 'November', 12: 'Desember' }
const config = {
  name: 'nikparser2',
  alias: ['nikparse2', 'nikcheck2', 'nikp', 'nk', 'nikc'],
  category: 'tools',
  description: 'Parse dan validasi NIK KTP v2 (decode lokal, tanpa API)',
  usage: '.nikparser2 <16 digit NIK>'
}

async function handler(m, ctx = {}) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const nik = text.replace(/\D/g, '')
  try {
    if (nik.length !== 16) {
      await m.reply('NIK harus 16 digit angka.\n\nContoh: .nikparser2 3517072109020003')
      return
    }
    const tgl = parseInt(nik.slice(6, 8), 10)
    const bln = nik.slice(8, 10)
    const thn = nik.slice(10, 12)
    const perempuan = tgl > 40
    const hari = perempuan ? tgl - 40 : tgl
    const tahun = parseInt(thn, 10) > 50 ? '19' + thn : '20' + thn
    if (hari < 1 || hari > 31 || !BULAN[bln]) { await m.reply('NIK tidak valid (tanggal lahir tidak masuk akal).'); return }
    const lines = [
      `NIK: ${nik}`,
      `Provinsi: ${PROV[nik.slice(0, 2)] || 'Kode ' + nik.slice(0, 2)}`,
      `Kab/Kota: kode ${nik.slice(0, 4)}`,
      `Kecamatan: kode ${nik.slice(0, 6)}`,
      `Tanggal lahir: ${hari} ${BULAN[bln]} ${tahun}`,
      `Jenis kelamin: ${perempuan ? 'Perempuan' : 'Laki-laki'}`,
      `Nomor urut: ${nik.slice(12)}`,
      '',
      'Decode lokal dari NIK yang kamu kirim — tidak dicek ke database kependudukan.'
    ]
    await m.reply(lines.join('\n'))
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['nikparser2 <16 digit NIK>']
handler.tags = ['tools']

module.exports = handler