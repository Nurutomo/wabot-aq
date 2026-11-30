// Adaptasi Stage 4 Batch B dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-29.
// Sumber: src/plugins/tools/negara.js + data src/lib/data/negara.js (87 negara, disalin utuh)
// Perubahan: data NEGARA + helper find/panel sumber (lib/data, lib/lookup, lib/uitext) di-port
// inline; kontrak engine dipetakan ke kontrak target (m, { command, args, usedPrefix }).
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

const NEGARA = `Indonesia|Indonesia|Jakarta|IDR (Rupiah)|62|Asia
Malaysia|Malaysia|Kuala Lumpur|MYR (Ringgit)|60|Asia
Singapura|Singapore|Singapura|SGD (Dolar Singapura)|65|Asia
Thailand|Thailand|Bangkok|THB (Baht)|66|Asia
Vietnam|Vietnam|Hanoi|VND (Dong)|84|Asia
Filipina|Philippines|Manila|PHP (Peso)|63|Asia
Brunei|Brunei|Bandar Seri Begawan|BND (Dolar Brunei)|673|Asia
Kamboja|Cambodia|Phnom Penh|KHR (Riel)|855|Asia
Laos|Laos|Vientiane|LAK (Kip)|856|Asia
Myanmar|Myanmar|Naypyidaw|MMK (Kyat)|95|Asia
Timor Leste|Timor-Leste|Dili|USD (Dolar AS)|670|Asia
Jepang|Japan|Tokyo|JPY (Yen)|81|Asia
Korea Selatan|South Korea|Seoul|KRW (Won)|82|Asia
Korea Utara|North Korea|Pyongyang|KPW (Won Korea Utara)|850|Asia
Tiongkok|China|Beijing|CNY (Yuan Renminbi)|86|Asia
Taiwan|Taiwan|Taipei|TWD (Dolar Taiwan Baru)|886|Asia
Mongolia|Mongolia|Ulaanbaatar|MNT (Tugrik)|976|Asia
India|India|New Delhi|INR (Rupee)|91|Asia
Pakistan|Pakistan|Islamabad|PKR (Rupee Pakistan)|92|Asia
Bangladesh|Bangladesh|Dhaka|BDT (Taka)|880|Asia
Sri Lanka|Sri Lanka|Sri Jayawardenepura Kotte|LKR (Rupee Sri Lanka)|94|Asia
Nepal|Nepal|Kathmandu|NPR (Rupee Nepal)|977|Asia
Afghanistan|Afghanistan|Kabul|AFN (Afghani)|93|Asia
Kazakhstan|Kazakhstan|Astana|KZT (Tenge)|7|Asia
Uzbekistan|Uzbekistan|Tashkent|UZS (Som)|998|Asia
Arab Saudi|Saudi Arabia|Riyadh|SAR (Riyal Saudi)|966|Asia
Uni Emirat Arab|United Arab Emirates|Abu Dhabi|AED (Dirham)|971|Asia
Qatar|Qatar|Doha|QAR (Riyal Qatar)|974|Asia
Kuwait|Kuwait|Kuwait City|KWD (Dinar Kuwait)|965|Asia
Bahrain|Bahrain|Manama|BHD (Dinar Bahrain)|973|Asia
Oman|Oman|Muscat|OMR (Riyal Oman)|968|Asia
Yaman|Yemen|Sanaa|YER (Riyal Yaman)|967|Asia
Irak|Iraq|Baghdad|IQD (Dinar Irak)|964|Asia
Iran|Iran|Teheran|IRR (Rial Iran)|98|Asia
Turki|Turkey|Ankara|TRY (Lira Turki)|90|Asia
Suriah|Syria|Damaskus|SYP (Pound Suriah)|963|Asia
Yordania|Jordan|Amman|JOD (Dinar Yordania)|962|Asia
Lebanon|Lebanon|Beirut|LBP (Pound Lebanon)|961|Asia
Inggris|United Kingdom|London|GBP (Pound Sterling)|44|Eropa
Irlandia|Ireland|Dublin|EUR (Euro)|353|Eropa
Prancis|France|Paris|EUR (Euro)|33|Eropa
Jerman|Germany|Berlin|EUR (Euro)|49|Eropa
Italia|Italy|Roma|EUR (Euro)|39|Eropa
Spanyol|Spain|Madrid|EUR (Euro)|34|Eropa
Portugal|Portugal|Lisboa|EUR (Euro)|351|Eropa
Belanda|Netherlands|Amsterdam|EUR (Euro)|31|Eropa
Belgia|Belgium|Brussel|EUR (Euro)|32|Eropa
Swiss|Switzerland|Bern|CHF (Franc Swiss)|41|Eropa
Austria|Austria|Wina|EUR (Euro)|43|Eropa
Swedia|Sweden|Stockholm|SEK (Krona Swedia)|46|Eropa
Norwegia|Norway|Oslo|NOK (Krone Norwegia)|47|Eropa
Denmark|Denmark|Kopenhagen|DKK (Krone Denmark)|45|Eropa
Finlandia|Finland|Helsinki|EUR (Euro)|358|Eropa
Polandia|Poland|Warsawa|PLN (Zloty)|48|Eropa
Ceko|Czechia|Praha|CZK (Koruna Ceko)|420|Eropa
Hungaria|Hungary|Budapest|HUF (Forint)|36|Eropa
Yunani|Greece|Athena|EUR (Euro)|30|Eropa
Rusia|Russia|Moskow|RUB (Rubel)|7|Eropa/Asia
Ukraina|Ukraine|Kyiv|UAH (Hryvnia)|380|Eropa
Rumania|Romania|Bukares|RON (Leu)|40|Eropa
Mesir|Egypt|Kairo|EGP (Pound Mesir)|20|Afrika
Afrika Selatan|South Africa|Pretoria|ZAR (Rand)|27|Afrika
Nigeria|Nigeria|Abuja|NGN (Naira)|234|Afrika
Kenya|Kenya|Nairobi|KES (Syiling Kenya)|254|Afrika
Ethiopia|Ethiopia|Addis Ababa|ETB (Birr)|251|Afrika
Maroko|Morocco|Rabat|MAD (Dirham Maroko)|212|Afrika
Aljazair|Algeria|Aljir|DZD (Dinar Aljazair)|213|Afrika
Tunisia|Tunisia|Tunis|TND (Dinar Tunisia)|216|Afrika
Ghana|Ghana|Accra|GHS (Cedi)|233|Afrika
Tanzania|Tanzania|Dodoma|TZS (Syiling Tanzania)|255|Afrika
Amerika Serikat|United States|Washington, D.C.|USD (Dolar AS)|1|Amerika Utara
Kanada|Canada|Ottawa|CAD (Dolar Kanada)|1|Amerika Utara
Meksiko|Mexico|Kota Meksiko|MXN (Peso Meksiko)|52|Amerika Utara
Kuba|Cuba|Havana|CUP (Peso Kuba)|53|Amerika Utara
Brasil|Brazil|Brasilia|BRL (Real)|55|Amerika Selatan
Argentina|Argentina|Buenos Aires|ARS (Peso Argentina)|54|Amerika Selatan
Cile|Chile|Santiago|CLP (Peso Cile)|56|Amerika Selatan
Kolombia|Colombia|Bogota|COP (Peso Kolombia)|57|Amerika Selatan
Peru|Peru|Lima|PEN (Sol)|51|Amerika Selatan
Venezuela|Venezuela|Caracas|VES (Bolivar)|58|Amerika Selatan
Australia|Australia|Canberra|AUD (Dolar Australia)|61|Oseania
Selandia Baru|New Zealand|Wellington|NZD (Dolar Selandia Baru)|64|Oseania
Papua Nugini|Papua New Guinea|Port Moresby|PGK (Kina)|675|Oseania
Fiji|Fiji|Suva|FJD (Dolar Fiji)|679|Oseania`
  .split('\n')
  .map((l) => {
    const [id, en, ibukota, uang, kode, benua] = l.split('|')
    return { id, en, ibukota, uang, kode, benua }
  })

const card = (n) =>
  panel('INFO NEGARA', [{ head: `🌍 *${n.id.toUpperCase()}*`, lines: [`Nama Inggris : ${n.en}`, `Ibukota : ${n.ibukota}`, `Mata uang : ${n.uang}`, `Kode telepon : +${n.kode}`, `Benua : ${n.benua}`] }])

let handler = async (m, { command, args, usedPrefix }) => {
  const _ALIASMAP = { 'kode': 'kodetelp' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const q = (args || []).join(' ').trim()

  if (command === 'kodetelp') {
    const code = q.replace(/^\+/, '').replace(/\D/g, '')
    if (!code) return m.reply(`Contoh: ${usedPrefix}kodetelp 62  atau  ${usedPrefix}kodetelp +81`)
    const hit = NEGARA.filter((n) => n.kode === code)
    if (!hit.length) return m.reply(`Kode +${code} tidak ada di data. Contoh: ${usedPrefix}kodetelp 62`)
    return m.reply(panel('KODE TELEPON', [{ head: `📞 *+${code}*`, lines: hit.map((n) => `${n.id} (${n.ibukota})`) }]))
  }

  if (!q) {
    return m.reply(
      panel('INFO NEGARA', [{ head: '📖 *CARA PAKAI*', lines: [`${usedPrefix}negara jepang`, `${usedPrefix}negara germany  (nama Inggris juga bisa)`, `${usedPrefix}negara asia  (daftar negara per benua)`] }], { tip: `💡 ${NEGARA.length} negara tersedia. Cari dari kode: ${usedPrefix}kodetelp 62` })
    )
  }
  // daftar per benua
  const bn = NEGARA.filter((n) => n.benua.toLowerCase().replace(/\s/g, '') === q.toLowerCase().replace(/\s/g, ''))
  if (bn.length) return m.reply(panel(`NEGARA ${bn[0].benua.toUpperCase()}`, [{ head: `🌍 *${bn.length} NEGARA*`, lines: [bn.map((n) => n.id).join(', ')], plain: true }]))

  const r = find(NEGARA, q, (n) => [n.id, n.en])
  if (r.exact) return m.reply(card(r.exact))
  if (r.partial.length) return m.reply(`Maksud kamu:\n${r.partial.slice(0, 8).map((n) => `• ${n.id}`).join('\n')}`)
  m.reply(`Negara "${q}" tidak ada di data (${NEGARA.length} negara). Coba nama lain atau ${usedPrefix}negara asia.`)
}
handler.help = ['negara <nama negara> | kodetelp <kode>', 'kodetelp <kode>']
handler.tags = ['tools']
handler.command = /^(negara|kodetelp|kode)$/i

module.exports = handler
