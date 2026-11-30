// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/tools/cekplat.js -> plugins/tools/cekplat.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
// [Stage 13 Batch A 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchA.md).
// Dilepas: import ElysiaRuntime (tidak dipakai); reply/example didefinisikan lokal (bridge tidak menyediakannya).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "cekplat",
    alias: ["plat"],
    category: "tools",
    description: "cekplat",
    usage: ".cekplat",
    example: ".cekplat",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  const PLAT = {
      BL: 'Aceh',
      BB: 'Sumatera Utara (Tapanuli: Sibolga, Tarutung, Padangsidimpuan, dll)',
      BK: 'Sumatera Utara (Medan, Deli Serdang, Binjai, dll)',
      BA: 'Sumatera Barat',
      BM: 'Riau',
      BP: 'Kepulauan Riau',
      BH: 'Jambi',
      BG: 'Sumatera Selatan',
      BD: 'Bengkulu',
      BE: 'Lampung',
      BN: 'Kepulauan Bangka Belitung',
      A: 'Banten (Serang, Cilegon, Pandeglang, Lebak)',
      B: 'DKI Jakarta, Depok, Tangerang, Bekasi',
      D: 'Jawa Barat (Bandung dan sekitarnya)',
      E: 'Jawa Barat (Cirebon, Indramayu, Majalengka, Kuningan)',
      F: 'Jawa Barat (Bogor, Sukabumi, Cianjur)',
      T: 'Jawa Barat (Karawang, Purwakarta, Subang)',
      Z: 'Jawa Barat (Garut, Tasikmalaya, Sumedang, Ciamis, Banjar, Pangandaran)',
      G: 'Jawa Tengah (Pekalongan, Tegal, Brebes, Batang, Pemalang)',
      H: 'Jawa Tengah (Semarang, Kendal, Salatiga, Demak, Ungaran)',
      K: 'Jawa Tengah (Pati, Kudus, Jepara, Rembang, Blora, Grobogan)',
      R: 'Jawa Tengah (Banyumas, Cilacap, Purbalingga, Banjarnegara)',
      AA: 'Jawa Tengah (Kedu: Magelang, Purworejo, Temanggung, Kebumen, Wonosobo)',
      AD: 'Jawa Tengah (Surakarta, Sukoharjo, Boyolali, Klaten, Karanganyar)',
      AB: 'DI Yogyakarta',
      L: 'Jawa Timur (Surabaya)',
      M: 'Jawa Timur (Madura)',
      N: 'Jawa Timur (Malang, Pasuruan, Probolinggo, Batu, Lumajang)',
      P: 'Jawa Timur (Besuki: Jember, Banyuwangi, Bondowoso, Situbondo)',
      S: 'Jawa Timur (Bojonegoro, Tuban, Lamongan, Mojokerto, Jombang)',
      W: 'Jawa Timur (Sidoarjo, Gresik)',
      AE: 'Jawa Timur (Madiun, Ngawi, Magetan, Ponorogo, Pacitan)',
      AG: 'Jawa Timur (Kediri, Blitar, Tulungagung, Nganjuk, Trenggalek)',
      DK: 'Bali',
      DR: 'Nusa Tenggara Barat (Pulau Lombok)',
      EA: 'Nusa Tenggara Barat (Pulau Sumbawa)',
      DH: 'Nusa Tenggara Timur (Kupang dan Timor)',
      EB: 'Nusa Tenggara Timur (Flores)',
      ED: 'Nusa Tenggara Timur (Sumba)',
      KB: 'Kalimantan Barat',
      KH: 'Kalimantan Tengah',
      DA: 'Kalimantan Selatan',
      KT: 'Kalimantan Timur',
      KU: 'Kalimantan Utara',
      DB: 'Sulawesi Utara (Manado dan sekitarnya)',
      DL: 'Sulawesi Utara (Kepulauan Sangihe dan Talaud)',
      DM: 'Gorontalo',
      DN: 'Sulawesi Tengah',
      DT: 'Sulawesi Tenggara',
      DD: 'Sulawesi Selatan (Makassar dan sekitarnya)',
      DP: 'Sulawesi Selatan (Makassar / Ujung Pandang)',
      DC: 'Sulawesi Barat',
      DE: 'Maluku',
      DG: 'Maluku Utara',
      PA: 'Papua',
      DS: 'Papua',
      PB: 'Papua Barat'
  }

  const SPECIAL = {
      CD: 'Korps Diplomatik (kedutaan besar / perwakilan negara asing)',
      CC: 'Korps Konsuler (konsulat negara asing)'
  }

  const WARNA = [
      'Putih, tulisan hitam: kendaraan pribadi',
      'Kuning, tulisan hitam: angkutan umum',
      'Merah, tulisan putih: kendaraan dinas pemerintah',
      'Hijau, tulisan hitam: kawasan perdagangan bebas',
      'Dasar hitam, tulisan putih: kendaraan sementara / uji coba (dahulu pribadi)'
  ]

  async function handler(m, { text, usedPrefix, command }) {
      const reply = (...a) => m.reply(...a)
      const example = (ex) => m.reply(`Contoh: ${(usedPrefix || '.') + (command || 'cekplat')} ${ex}`)
      const input = String(text || '').trim().toUpperCase()
      if (!input) return example('BK 1234 ABC')

      const letters = (input.match(/^[A-Z]{1,2}/) || [''])[0]
      if (!letters) return reply('Plat tidak valid. Plat diawali 1-2 huruf kode wilayah, contoh: BK 1234 ABC')

      const hit = SPECIAL[letters] ? { code: letters, info: SPECIAL[letters] }
          : PLAT[letters] ? { code: letters, info: PLAT[letters] }
          : null

      if (!hit) {
          return reply(`Kode wilayah *${letters}* tidak ada di data.\n\nPeriksa lagi hurufnya. Contoh plat: B 1234 XYZ, DK 5678 AB`)
      }

      const rest = input.slice(hit.code.length).trim()
      const suffix = (rest.match(/[A-Z]{1,3}$/) || [''])[0]

      return reply(
          `🚘 *CEK PLAT NOMOR*\n\n` +
          `Plat   : ${input}\n` +
          `Kode   : *${hit.code}*\n` +
          `Wilayah: ${hit.info}` +
          (suffix && !SPECIAL[hit.code] ? `\nHuruf akhir: ${suffix} (kode seri, bukan penentu wilayah pasti)` : '') +
          `\n\n*Warna plat*\n${WARNA.map(w => `- ${w}`).join('\n')}` +
          `\n\n_Kode wilayah menunjukkan tempat registrasi awal kendaraan, bukan lokasi pemilik saat ini._`
      )
  }
module.exports = wrapRichbot(pluginConfig, handler)