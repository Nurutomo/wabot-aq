// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/indonesia.js + data src/lib/data/indonesia.js
// (38 provinsi + 51 kode plat, disalin utuh)
// Perubahan: data PROVINSI/PLAT + helper find/norm/panel sumber di-port inline; kontrak
// engine dipetakan ke kontrak target (m, { command, args, usedPrefix }).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).

const line = '──────────────────────'
function panel(title, sections = [], { intro, tip } = {}) {
  const out = [`> ―――《 ❝ ${title} ❞ 》―――`]
  if (intro) out.push(...[].concat(intro).map((l) => `> ${l}`))
  for (const s of sections.filter((x) => x && x.lines && x.lines.length)) {
    out.push('')
    if (s.head) out.push(`> [ ${s.head} ]`)
    for (const l of s.lines) out.push(s.plain ? `> ${l}` : `> ${s.bullet || '➥'} ${l}`)
  }
  if (tip) out.push('', `> ${line}`, `> ${tip}`)
  return out.join('\n')
}
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '')
function find(list, query, fields) {
  const q = norm(query)
  if (!q) return { exact: null, partial: [] }
  const keys = (it) => fields(it).map(norm)
  const exact = list.find((it) => keys(it).includes(q)) || null
  if (exact) return { exact, partial: [] }
  const starts = list.filter((it) => keys(it).some((k) => k.startsWith(q)))
  if (starts.length) return { exact: starts.length === 1 ? starts[0] : null, partial: starts }
  const has = list.filter((it) => keys(it).some((k) => k.includes(q)))
  return { exact: has.length === 1 ? has[0] : null, partial: has }
}

const PROVINSI = `Aceh|Banda Aceh|Sumatera
Sumatera Utara|Medan|Sumatera
Sumatera Barat|Padang|Sumatera
Riau|Pekanbaru|Sumatera
Kepulauan Riau|Tanjungpinang|Sumatera
Jambi|Jambi|Sumatera
Sumatera Selatan|Palembang|Sumatera
Kepulauan Bangka Belitung|Pangkalpinang|Sumatera
Bengkulu|Bengkulu|Sumatera
Lampung|Bandar Lampung|Sumatera
Banten|Serang|Jawa
DKI Jakarta|Jakarta|Jawa
Jawa Barat|Bandung|Jawa
Jawa Tengah|Semarang|Jawa
DI Yogyakarta|Yogyakarta|Jawa
Jawa Timur|Surabaya|Jawa
Bali|Denpasar|Bali & Nusa Tenggara
Nusa Tenggara Barat|Mataram|Bali & Nusa Tenggara
Nusa Tenggara Timur|Kupang|Bali & Nusa Tenggara
Kalimantan Barat|Pontianak|Kalimantan
Kalimantan Tengah|Palangka Raya|Kalimantan
Kalimantan Selatan|Banjarmasin|Kalimantan
Kalimantan Timur|Samarinda|Kalimantan
Kalimantan Utara|Tanjung Selor|Kalimantan
Sulawesi Utara|Manado|Sulawesi
Gorontalo|Gorontalo|Sulawesi
Sulawesi Tengah|Palu|Sulawesi
Sulawesi Barat|Mamuju|Sulawesi
Sulawesi Selatan|Makassar|Sulawesi
Sulawesi Tenggara|Kendari|Sulawesi
Maluku|Ambon|Maluku
Maluku Utara|Sofifi|Maluku
Papua|Jayapura|Papua
Papua Barat|Manokwari|Papua
Papua Barat Daya|Sorong|Papua
Papua Selatan|Merauke|Papua
Papua Tengah|Nabire|Papua
Papua Pegunungan|Wamena|Papua`
  .split('\n')
  .map((l) => {
    const [nama, ibukota, wilayah] = l.split('|')
    return { nama, ibukota, wilayah }
  })

const PLAT = `A|Banten (Serang, Cilegon, Pandeglang, Lebak)
B|DKI Jakarta, Kota/Kab. Tangerang, Tangerang Selatan, Bekasi, Depok
D|Bandung dan sekitarnya (Jawa Barat)
E|Cirebon, Indramayu, Majalengka, Kuningan (Jawa Barat)
F|Bogor, Sukabumi, Cianjur (Jawa Barat)
T|Karawang, Purwakarta, Subang (Jawa Barat)
Z|Garut, Tasikmalaya, Sumedang, Ciamis, Banjar (Jawa Barat)
G|Pekalongan, Tegal, Brebes, Batang (Jawa Tengah)
H|Semarang, Kendal, Salatiga, Demak (Jawa Tengah)
K|Pati, Kudus, Jepara, Rembang, Blora (Jawa Tengah)
R|Banyumas, Cilacap, Purbalingga (Jawa Tengah)
AA|Kedu: Magelang, Purworejo, Temanggung, Kebumen (Jawa Tengah)
AD|Surakarta, Sukoharjo, Klaten, Boyolali, Karanganyar (Jawa Tengah)
AB|DI Yogyakarta
L|Surabaya (Jawa Timur)
M|Madura (Jawa Timur)
N|Malang, Probolinggo, Pasuruan, Lumajang (Jawa Timur)
P|Besuki: Jember, Banyuwangi, Bondowoso (Jawa Timur)
S|Bojonegoro, Lamongan, Tuban, Mojokerto, Jombang (Jawa Timur)
W|Sidoarjo, Gresik (Jawa Timur)
AE|Madiun, Ngawi, Magetan, Ponorogo (Jawa Timur)
AG|Kediri, Blitar, Tulungagung, Nganjuk (Jawa Timur)
DK|Bali
DR|Lombok (Nusa Tenggara Barat)
EA|Sumbawa (Nusa Tenggara Barat)
DH|Timor (Nusa Tenggara Timur)
EB|Flores (Nusa Tenggara Timur)
ED|Sumba (Nusa Tenggara Timur)
BL|Aceh
BB|Sumatera Utara bagian barat (Tapanuli, Sibolga)
BK|Sumatera Utara bagian timur (Medan, Deli Serdang)
BA|Sumatera Barat
BM|Riau
BP|Kepulauan Riau
BH|Jambi
BG|Sumatera Selatan
BN|Kepulauan Bangka Belitung
BD|Bengkulu
BE|Lampung
KB|Kalimantan Barat
DA|Kalimantan Selatan
KH|Kalimantan Tengah
KT|Kalimantan Timur & Kalimantan Utara
DB|Sulawesi Utara (Manado, Minahasa)
DL|Kepulauan Sangihe & Talaud (Sulawesi Utara)
DM|Gorontalo
DN|Sulawesi Tengah
DC|Sulawesi Barat
DD|Sulawesi Selatan
DT|Sulawesi Tenggara
DE|Maluku
DG|Maluku Utara
PA|Papua
PB|Papua Barat`
  .split('\n')
  .map((l) => {
    const i = l.indexOf('|')
    return { kode: l.slice(0, i), wilayah: l.slice(i + 1) }
  })

let handler = async (m, { command, args, usedPrefix }) => {
  const _ALIASMAP = { 'prv': 'provinsi', 'plt': 'platnomor' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const q = (args || []).join(' ').trim()

  if (command === 'provinsi') {
    if (!q) {
      const regions = [...new Set(PROVINSI.map((p) => p.wilayah))]
      return m.reply(
        panel('PROVINSI INDONESIA', regions.map((w) => ({ head: `🗺️ *${w.toUpperCase()}*`, lines: PROVINSI.filter((p) => p.wilayah === w).map((p) => `${p.nama} — ${p.ibukota}`) })), {
          tip: `💡 Total ${PROVINSI.length} provinsi. Detail: ${usedPrefix}provinsi <nama atau ibukota>`
        })
      )
    }
    const r = find(PROVINSI, q, (p) => [p.nama, p.ibukota])
    const p = r.exact
    if (!p && !r.partial.length) return m.reply(`Provinsi "${q}" tidak ditemukan. Ketik ${usedPrefix}provinsi untuk melihat daftar lengkap.`)
    if (!p) return m.reply(`Maksud kamu:\n${r.partial.slice(0, 8).map((x) => `• ${x.nama} (${x.ibukota})`).join('\n')}`)
    const nomor = PROVINSI.indexOf(p) + 1
    return m.reply(panel('DATA PROVINSI', [{ head: `🇮🇩 *${p.nama.toUpperCase()}*`, lines: [`Ibukota : ${p.ibukota}`, `Wilayah : ${p.wilayah}`, `Daftar ke : ${nomor} dari ${PROVINSI.length}`] }]))
  }

  // platnomor
  if (!q) {
    return m.reply(panel('KODE PLAT NOMOR', [{ head: '📖 *CARA PAKAI*', lines: [`${usedPrefix}platnomor B  → wilayah plat B`, `${usedPrefix}platnomor DK  → Bali`, `${usedPrefix}platnomor jawa timur  → semua kode Jawa Timur`] }], { tip: `💡 ${PLAT.length} kode tersedia. Wilayah bisa berubah karena pemekaran.` }))
  }
  const k = norm(q)
  const byCode = PLAT.find((x) => norm(x.kode) === k)
  if (byCode) return m.reply(panel('KODE PLAT NOMOR', [{ head: `🚗 *PLAT ${byCode.kode}*`, lines: [byCode.wilayah], plain: true }]))
  const byRegion = PLAT.filter((x) => norm(x.wilayah).includes(k))
  if (!byRegion.length) return m.reply(`"${q}" tidak ditemukan. Contoh: ${usedPrefix}platnomor B  atau  ${usedPrefix}platnomor bali`)
  m.reply(panel('KODE PLAT NOMOR', [{ head: `🚗 *"${q.toUpperCase()}"* • ${byRegion.length} kode`, lines: byRegion.slice(0, 25).map((x) => `${x.kode} — ${x.wilayah}`) }]))
}
handler.help = ['provinsi <nama provinsi/ibukota>', 'platnomor <kode>']
handler.tags = ['tools']
handler.command = /^(provinsi|platnomor|prv|plt)$/i

module.exports = handler
