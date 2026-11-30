const express = require('express')
const { asyncHandler, requireParam } = require('../errors')

/**
 * Primbon jodoh — dihitung LOKAL (deterministik, tanpa API).
 * Primbon kecocokan nama pada dasarnya perhitungan dari huruf nama, jadi
 * tidak butuh API luar: skor dihitung dari kedua nama (hash sederhana),
 * lalu teks positif/negatif dipilih dari daftar tetap berdasarkan skor.
 * thumb memakai picsum.photos (gambar stabil per pasangan) supaya plugin
 * random/jodoh.js yang membuat stiker dari thumb tetap jalan.
 * Bentuk respons dipertahankan seperti plugin lama:
 * { status, result: { nama1, nama2, thumb, positif, negatif } }
 * (+ skor, supaya transparan bahwa ini hitungan lokal, bukan ramalan)
 * path: /api/primbonjodoh
 */

const POSITIF = [
  'Kalian saling melengkapi — yang satu tenang, yang satu semangat, jadi kalau ada masalah biasanya cepat adem.',
  'Komunikasi kalian lancar dan sama-sama mau mendengar. Ini modal paling penting buat hubungan yang awet.',
  'Sifat kalian banyak cocoknya, terutama soal cara menghadapi masalah dan cara menghargai satu sama lain.',
  'Ada chemistry yang kuat: kalian gampang nyambung, gampang ketawa bareng, dan saling dukung saat susah.',
  'Kecocokan kalian di atas rata-rata — sama-sama setia dan sama-sama mau berjuang, bukan cuma mau enaknya saja.',
]

const NEGATIF = [
  'Hati-hati soal ego: kalian berdua sama-sama keras kepala kalau lagi yakin. Belajar ngalah sedikit akan banyak membantu.',
  'Perbedaan cara mengatur uang bisa jadi sumber ribut. Bicarakan soal uang sejak awal, jangan ditunda.',
  'Kadang salah satu merasa kurang diperhatikan karena yang lain sibuk. Luangkan waktu khusus berdua, walau sebentar.',
  'Sifat kalian ada yang bertolak belakang soal kerapian dan rencana. Sepakati pembagian urusan biar tidak saling menyalahkan.',
  'Cemburu bisa muncul karena kalian sama-sama perhatian. Jaga kepercayaan dan jangan main belakang, sekecil apa pun.',
]

/** Hash sederhana dari nama (FNV-1a 32-bit) -> skor 0..100. */
function scoreNames(nama1, nama2) {
  const text = `${String(nama1).toLowerCase().trim()}|${String(nama2).toLowerCase().trim()}`
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h % 101
}

/** Hitung primbon jodoh (fungsi murni, mudah dites). */
function computeJodoh(nama1, nama2) {
  const n1 = String(nama1 || '').trim()
  const n2 = String(nama2 || '').trim()
  const skor = scoreNames(n1, n2)
  const idx = skor < 20 ? 0 : skor < 40 ? 1 : skor < 60 ? 2 : skor < 80 ? 3 : 4
  const seed = `jodoh-${skor}-${n1.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${n2.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return {
    nama1: n1,
    nama2: n2,
    skor,
    thumb: `https://picsum.photos/seed/${encodeURIComponent(seed)}/512`,
    positif: POSITIF[idx],
    negatif: NEGATIF[idx],
  }
}

module.exports = {
  name: 'primbonjodoh',
  path: '/api/primbonjodoh',
  computeJodoh,
  scoreNames,
  createRouter() {
    const router = express.Router()
    router.get('/', asyncHandler(async (req, res) => {
      const nama1 = requireParam(req.query.nama1, 'nama1')
      const nama2 = requireParam(req.query.nama2, 'nama2')
      res.json({ status: true, result: computeJodoh(nama1, nama2) })
    }))
    return router
  },
}
