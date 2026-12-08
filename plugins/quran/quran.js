// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/tools/quran.js -> plugins/quran/quran.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 14 Batch D 2026-11-29] quran — REWRITE Stage 14 Batch D dari xorizn src/plugins/tools/quran.js (format CJS { name, command, run } bukan handler — loader target akan melewatinya sebagai 'bukan fungsi handler'); ditulis ulang sebagai handler ESM dengan logika + endpoint yang sama (equran.id/api/v2/surat, live HTTP 200); command quran/alquran/surah — 'surah' dipertahankan di sini sehingga RYO surah.js di-SKIP sebagai duplikat.
const axios = require('axios');

const API = 'https://equran.id/api/v2/surat'
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')

let handler = async (m, { conn, args, usedPrefix }) => {
  const pfx = usedPrefix || '.'
  if (!args[0]) {
    return m.reply(`Contoh:\n${pfx}quran 1\n${pfx}quran 2 255\n${pfx}quran yasin 1-5\n${pfx}quran alfatihah`)
  }

  try {
    // surah bisa berupa nomor atau nama
    let number = /^\d+$/.test(args[0]) ? Number(args[0]) : 0
    let rest = args.slice(1)
    if (!number) {
      let name = norm(args[0])
      // nama dua kata, mis. "al baqarah"
      if (args[1] && !/^[\d-]+$/.test(args[1])) {
        name = norm(`${args[0]}${args[1]}`)
        rest = args.slice(2)
      }
      const list = (await axios.get(API, { timeout: 15000 })).data?.data || []
      const found = list.find((s) => norm(s.namaLatin) === name) || list.find((s) => norm(s.namaLatin).includes(name))
      if (!found) return m.reply(`Surah "${args[0]}" tidak ditemukan. Coba pakai nomor surah (1-114).`)
      number = found.nomor
    }
    if (number < 1 || number > 114) return m.reply('Nomor surah harus 1-114.')

    const s = (await axios.get(`${API}/${number}`, { timeout: 20000 })).data?.data
    if (!s?.ayat) throw new Error('kosong')

    const range = (rest[0] || '').match(/^(\d+)(?:-(\d+))?$/)
    let from = 1
    let to = Math.min(5, s.jumlahAyat)
    if (range) {
      from = Number(range[1])
      to = Number(range[2] || range[1])
    }
    if (from < 1 || from > s.jumlahAyat || to < from) return m.reply(`Surah ${s.namaLatin} hanya punya ${s.jumlahAyat} ayat.`)
    to = Math.min(to, s.jumlahAyat, from + 9) // maks 10 ayat per pesan

    const lines = [`*${s.namaLatin}* (${s.nama}) — ${s.arti}`, `${s.jumlahAyat} ayat • ${s.tempatTurun}`, '']
    for (const a of s.ayat.filter((x) => x.nomorAyat >= from && x.nomorAyat <= to)) {
      lines.push(`*${a.nomorAyat}.* ${a.teksArab}`, `_${a.teksLatin}_`, a.teksIndonesia, '')
    }
    if (to < s.jumlahAyat) lines.push(`Lanjut: ${pfx}quran ${number} ${to + 1}-${Math.min(to + 10, s.jumlahAyat)}`)
    await m.reply(lines.join('\n').trim())
  } catch {
    await m.reply('Gagal mengambil data Al-Quran. Coba lagi nanti.')
  }
}

handler.help = ['quran <surah> [ayat|awal-akhir]']
handler.tags = ['quran']
handler.command = ['surah']  // [Stage 14 coord] quran/alquran dipangkas — milik religi/alquran.js lokal
handler.limit = false

module.exports = handler;
