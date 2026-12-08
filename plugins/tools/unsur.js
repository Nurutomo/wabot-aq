// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/unsur.js + data src/lib/data/unsur.js (118 unsur, disalin utuh)
// Perubahan: data UNSUR/GOLONGAN + helper find/panel sumber di-port inline; kontrak engine
// dipetakan ke kontrak target (m, { args, usedPrefix }).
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

const RAW = `H Hidrogen 1.008|He Helium 4.0026|Li Litium 6.94|Be Berilium 9.0122|B Boron 10.81|C Karbon 12.011|N Nitrogen 14.007|O Oksigen 15.999|F Fluor 18.998|Ne Neon 20.180|Na Natrium 22.990|Mg Magnesium 24.305|Al Aluminium 26.982|Si Silikon 28.085|P Fosfor 30.974|S Belerang 32.06|Cl Klor 35.45|Ar Argon 39.948|K Kalium 39.098|Ca Kalsium 40.078|Sc Skandium 44.956|Ti Titanium 47.867|V Vanadium 50.942|Cr Kromium 51.996|Mn Mangan 54.938|Fe Besi 55.845|Co Kobalt 58.933|Ni Nikel 58.693|Cu Tembaga 63.546|Zn Seng 65.38|Ga Galium 69.723|Ge Germanium 72.630|As Arsen 74.922|Se Selenium 78.971|Br Brom 79.904|Kr Kripton 83.798|Rb Rubidium 85.468|Sr Stronsium 87.62|Y Itrium 88.906|Zr Zirkonium 91.224|Nb Niobium 92.906|Mo Molibdenum 95.95|Tc Teknesium [98]|Ru Rutenium 101.07|Rh Rodium 102.91|Pd Paladium 106.42|Ag Perak 107.87|Cd Kadmium 112.41|In Indium 114.82|Sn Timah 118.71|Sb Antimon 121.76|Te Telurium 127.60|I Iodin 126.90|Xe Xenon 131.29|Cs Sesium 132.91|Ba Barium 137.33|La Lantanum 138.91|Ce Serium 140.12|Pr Praseodimium 140.91|Nd Neodimium 144.24|Pm Prometium [145]|Sm Samarium 150.36|Eu Europium 151.96|Gd Gadolinium 157.25|Tb Terbium 158.93|Dy Disprosium 162.50|Ho Holmium 164.93|Er Erbium 167.26|Tm Tulium 168.93|Yb Iterbium 173.05|Lu Lutesium 174.97|Hf Hafnium 178.49|Ta Tantalum 180.95|W Wolfram 183.84|Re Renium 186.21|Os Osmium 190.23|Ir Iridium 192.22|Pt Platina 195.08|Au Emas 196.97|Hg Raksa 200.59|Tl Talium 204.38|Pb Timbal 207.2|Bi Bismut 208.98|Po Polonium [209]|At Astatin [210]|Rn Radon [222]|Fr Fransium [223]|Ra Radium [226]|Ac Aktinium [227]|Th Torium 232.04|Pa Protaktinium 231.04|U Uranium 238.03|Np Neptunium [237]|Pu Plutonium [244]|Am Amerisium [243]|Cm Kurium [247]|Bk Berkelium [247]|Cf Kalifornium [251]|Es Einsteinium [252]|Fm Fermium [257]|Md Mendelevium [258]|No Nobelium [259]|Lr Lawrensium [266]|Rf Rutherfordium [267]|Db Dubnium [268]|Sg Seaborgium [269]|Bh Bohrium [270]|Hs Hasium [277]|Mt Meitnerium [278]|Ds Darmstadtium [281]|Rg Roentgenium [282]|Cn Kopernikium [285]|Nh Nihonium [286]|Fl Flerovium [289]|Mc Moskovium [290]|Lv Livermorium [293]|Ts Tenesin [294]|Og Oganeson [294]`
const UNSUR = RAW.split('|').map((s, i) => {
  const [simbol, nama, ar] = s.split(' ')
  return { no: i + 1, simbol, nama, ar }
})
const GOLONGAN = (n) =>
  [2, 10, 18, 36, 54, 86, 118].includes(n) ? 'Gas mulia'
  : [3, 11, 19, 37, 55, 87].includes(n) ? 'Logam alkali'
  : [4, 12, 20, 38, 56, 88].includes(n) ? 'Logam alkali tanah'
  : [9, 17, 35, 53, 85, 117].includes(n) ? 'Halogen'
  : (n >= 57 && n <= 71) ? 'Lantanida'
  : (n >= 89 && n <= 103) ? 'Aktinida'
  : [1, 6, 7, 8, 15, 16, 34].includes(n) ? 'Nonlogam'
  : [5, 14, 32, 33, 51, 52].includes(n) ? 'Metaloid'
  : [13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116].includes(n) ? 'Logam pasca-transisi'
  : 'Logam transisi'

const card = (u) =>
  panel('UNSUR KIMIA', [{ head: `⚗️ *${u.nama.toUpperCase()}* (${u.simbol})`, lines: [`Nomor atom : ${u.no}`, `Simbol : ${u.simbol}`, `Massa atom relatif : ${String(u.ar).replace('.', ',')}`, `Golongan : ${GOLONGAN(u.no)}`] }], {
    tip: String(u.ar).startsWith('[') ? '💡 Angka dalam [ ] = nomor massa isotop paling stabil (unsur radioaktif).' : undefined
  })

let handler = async (m, { args, usedPrefix }) => {
  const q = (args || []).join(' ').trim()
  if (!q) {
    const rows = []
    for (let i = 0; i < UNSUR.length; i += 10) rows.push(UNSUR.slice(i, i + 10).map((u) => `${u.no}${u.simbol}`).join(' '))
    return m.reply(panel('TABEL PERIODIK', [{ head: '⚗️ *118 UNSUR (nomor + simbol)*', lines: rows, plain: true }], { tip: `💡 Detail: ${usedPrefix}unsur Fe  •  ${usedPrefix}unsur emas  •  ${usedPrefix}unsur 79` }))
  }
  if (/^\d{1,3}$/.test(q)) {
    const u = UNSUR[Number(q) - 1]
    return u ? m.reply(card(u)) : m.reply('Nomor atom harus 1 sampai 118.')
  }
  // simbol persis (huruf besar/kecil diabaikan) diprioritaskan agar "Co" tidak jadi "Cobalt/Copper"
  const sym = UNSUR.find((u) => u.simbol.toLowerCase() === q.toLowerCase())
  if (sym) return m.reply(card(sym))
  const r = find(UNSUR, q, (u) => [u.nama, u.simbol])
  if (r.exact) return m.reply(card(r.exact))
  if (r.partial.length) return m.reply(`Maksud kamu:\n${r.partial.slice(0, 8).map((u) => `• ${u.nama} (${u.simbol}, ${u.no})`).join('\n')}`)
  m.reply(`Unsur "${q}" tidak ditemukan. Coba simbol (Fe), nama (besi), atau nomor atom (26).`)
}
handler.help = ['unsur <simbol | nama | nomor>', 'tabelperiodik <simbol | nama | nomor>']
handler.tags = ['tools']
handler.command = /^(unsur|tabelperiodik|tabe)$/i

module.exports = handler
