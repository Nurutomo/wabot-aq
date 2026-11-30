// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/singkatan.js + data src/lib/data/singkatan.js (103 singkatan, disalin utuh)
// Perubahan: data SINGKATAN + helper find/panel sumber (lib/data, lib/lookup, lib/uitext) di-port
// inline; kontrak engine dipetakan ke kontrak target (m, { args, usedPrefix }).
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

const SINGKATAN = `TNI|Tentara Nasional Indonesia
POLRI|Kepolisian Negara Republik Indonesia
BUMN|Badan Usaha Milik Negara
BUMD|Badan Usaha Milik Daerah
KTP|Kartu Tanda Penduduk
SIM|Surat Izin Mengemudi
STNK|Surat Tanda Nomor Kendaraan
BPKB|Buku Pemilik Kendaraan Bermotor
NPWP|Nomor Pokok Wajib Pajak
NIK|Nomor Induk Kependudukan
KK|Kartu Keluarga
BPJS|Badan Penyelenggara Jaminan Sosial
DPR|Dewan Perwakilan Rakyat
DPD|Dewan Perwakilan Daerah
DPRD|Dewan Perwakilan Rakyat Daerah
MPR|Majelis Permusyawaratan Rakyat
MK|Mahkamah Konstitusi
MA|Mahkamah Agung
KPK|Komisi Pemberantasan Korupsi
KPU|Komisi Pemilihan Umum
OJK|Otoritas Jasa Keuangan
BI|Bank Indonesia
BNI|Bank Negara Indonesia
BRI|Bank Rakyat Indonesia
BCA|Bank Central Asia
UMKM|Usaha Mikro, Kecil, dan Menengah
UMR|Upah Minimum Regional
UMP|Upah Minimum Provinsi
UMK|Upah Minimum Kabupaten/Kota
THR|Tunjangan Hari Raya
PHK|Pemutusan Hubungan Kerja
PNS|Pegawai Negeri Sipil
ASN|Aparatur Sipil Negara
CPNS|Calon Pegawai Negeri Sipil
PPPK|Pegawai Pemerintah dengan Perjanjian Kerja
RT|Rukun Tetangga
RW|Rukun Warga
SD|Sekolah Dasar
SMP|Sekolah Menengah Pertama
SMA|Sekolah Menengah Atas
SMK|Sekolah Menengah Kejuruan
PAUD|Pendidikan Anak Usia Dini
TK|Taman Kanak-Kanak
UI|Universitas Indonesia
UGM|Universitas Gadjah Mada
ITB|Institut Teknologi Bandung
IPB|Institut Pertanian Bogor
ITS|Institut Teknologi Sepuluh Nopember
UTBK|Ujian Tulis Berbasis Komputer
SNBP|Seleksi Nasional Berbasis Prestasi
SNBT|Seleksi Nasional Berbasis Tes
KKN|Kuliah Kerja Nyata
IPK|Indeks Prestasi Kumulatif
SKS|Satuan Kredit Semester
RS|Rumah Sakit
Puskesmas|Pusat Kesehatan Masyarakat
Posyandu|Pos Pelayanan Terpadu
IGD|Instalasi Gawat Darurat
PMI|Palang Merah Indonesia
BMKG|Badan Meteorologi, Klimatologi, dan Geofisika
BNPB|Badan Nasional Penanggulangan Bencana
Basarnas|Badan Nasional Pencarian dan Pertolongan
BRIN|Badan Riset dan Inovasi Nasional
PLN|Perusahaan Listrik Negara
PDAM|Perusahaan Daerah Air Minum
BBM|Bahan Bakar Minyak
SPBU|Stasiun Pengisian Bahan Bakar Umum
KRL|Kereta Rel Listrik
MRT|Moda Raya Terpadu
LRT|Lintas Rel Terpadu
PT|Perseroan Terbatas
CV|Commanditaire Vennootschap (persekutuan komanditer)
UD|Usaha Dagang
Tbk|Terbuka (perseroan terbuka)
PPN|Pajak Pertambahan Nilai
PPh|Pajak Penghasilan
PBB|Pajak Bumi dan Bangunan
SPT|Surat Pemberitahuan Tahunan
APBN|Anggaran Pendapatan dan Belanja Negara
APBD|Anggaran Pendapatan dan Belanja Daerah
PDB|Produk Domestik Bruto
PDRB|Produk Domestik Regional Bruto
BPS|Badan Pusat Statistik
HUT|Hari Ulang Tahun
WNI|Warga Negara Indonesia
WNA|Warga Negara Asing
NKRI|Negara Kesatuan Republik Indonesia
UUD|Undang-Undang Dasar
UU|Undang-Undang
PP|Peraturan Pemerintah
Perpres|Peraturan Presiden
Perda|Peraturan Daerah
Kapolri|Kepala Kepolisian Republik Indonesia
WIB|Waktu Indonesia Barat
WITA|Waktu Indonesia Tengah
WIT|Waktu Indonesia Timur
ATM|Anjungan Tunai Mandiri
QRIS|Quick Response Code Indonesian Standard
LPG|Liquefied Petroleum Gas (elpiji)
OTP|One-Time Password (kata sandi sekali pakai)
PIN|Personal Identification Number (nomor identifikasi pribadi)`
  .split('\n')
  .map((l) => {
    const i = l.indexOf('|')
    return { s: l.slice(0, i), k: l.slice(i + 1) }
  })

let handler = async (m, { args, usedPrefix }) => {
  const q = (args || []).join(' ').trim()
  if (!q) return m.reply(panel('SINGKATAN', [{ head: '📖 *CARA PAKAI*', lines: [`${usedPrefix}singkatan KTP`, `${usedPrefix}singkatan bpjs`, `${usedPrefix}singkatan pajak  (cari di kepanjangan)`] }], { tip: `💡 ${SINGKATAN.length} singkatan tersedia.` }))
  const r = find(SINGKATAN, q, (x) => [x.s])
  if (r.exact) return m.reply(panel('SINGKATAN', [{ head: `🔠 *${r.exact.s}*`, lines: [r.exact.k], plain: true }]))
  if (r.partial.length) return m.reply(panel('SINGKATAN', [{ head: `🔎 *"${q}"* • ${r.partial.length} cocok`, lines: r.partial.slice(0, 15).map((x) => `${x.s} = ${x.k}`) }]))
  // cari di kepanjangan
  const byText = SINGKATAN.filter((x) => x.k.toLowerCase().includes(q.toLowerCase()))
  if (byText.length) return m.reply(panel('SINGKATAN', [{ head: `🔎 *"${q}"* • ${byText.length} cocok`, lines: byText.slice(0, 15).map((x) => `${x.s} = ${x.k}`) }]))
  m.reply(`"${q}" tidak ada di data (${SINGKATAN.length} singkatan).`)
}
handler.help = ['singkatan <singkatan>', 'kepanjangan <singkatan>']
handler.tags = ['tools']
handler.command = /^(singkatan|kepanjangan|sin|kep)$/i

module.exports = handler
