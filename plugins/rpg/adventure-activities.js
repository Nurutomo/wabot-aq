// Migrated from plugins-foreign/rara-rewrite/rara-gameA-adventure.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameA-adventure.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameA-adventure.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI-Multi-Device, PROPRIETARY — referensi saja):
//  klaster 684 treasurehunt, 709 gardening, 925 farmrpg, 711 gunung, 795 detektif,
//  787 highwayrobber, 928 heist, 907 scavenger, 801 ridehailingrpg, 806 rangerpost.
// Ditulis ulang dari nol untuk wabot-aq; state di u.rpg + Map in-memory per proses.
// Alias bentrok dgn target-commands.txt di-DROP: berkebon, farming, tanam, begal,
// rampok, farm, kebun, gojek, ojek. Tanpa hook global.
const fmt = (n) => Number(n || 0).toLocaleString('id-ID')
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const sidOf = (m) => m.sender || m.chat
function userOf(m) {
  const users = (global.db && global.db.data && global.db.data.users) || {}
  return users[sidOf(m)] || (users[sidOf(m)] = {})
}
function rpgOf(u) {
  if (!u.rpg) u.rpg = {}
  const r = u.rpg
  if (r.energy == null) r.energy = 100
  if (r.maxEnergy == null) r.maxEnergy = 100
  if (r.hp == null) r.hp = 100
  if (r.maxHp == null) r.maxHp = 100
  if (!r.inventory) r.inventory = {}
  if (!r.materials) r.materials = {}
  if (!r.stats) r.stats = {}
  if (!r.tools) r.tools = []
  if (!r.location) r.location = 'Kota Awal'
  if (r.dead == null) r.dead = false
  const now = Date.now()
  if (!r.lastRegen) r.lastRegen = now
  const gain = Math.floor((now - r.lastRegen) / 300000)
  if (gain > 0) { r.energy = Math.min(r.maxEnergy, r.energy + gain); r.lastRegen = now }
  return r
}
const money = (u) => Number(u.money || 0)
const addMoney = (u, n) => { u.money = Math.max(0, money(u) + n) }
const addExp = (u, n) => { u.exp = Number(u.exp || 0) + n }
const lvl = (u) => Number(u.level || 0)
const CDS = new Map()
function cdLeft(key, ms) {
  const t = CDS.get(key) || 0
  if (Date.now() < t) return Math.ceil((t - Date.now()) / 1000)
  CDS.set(key, Date.now() + ms)
  return 0
}
const fmtDur = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return h ? `${h}j ${m}m` : m ? `${m}m ${ss}d` : `${ss}d` }
const fmtMins = (ms) => { const m = Math.ceil(ms / 60000); return m >= 60 ? Math.floor(m / 60) + 'j ' + (m % 60) + 'm' : m + 'm' }

// --- treasurehunt ---
const LOCATIONS = [
  { id: 'pantai', name: 'Pantai', aliases: ['pantai', 'beach'], cost: 10, min: 200, max: 800, items: ['Mutiara', 'Kerang', 'Koin Kuno'], text: 'Kamu menggali pasir pantai yang basah di bawah terik matahari...' },
  { id: 'gua', name: 'Gua', aliases: ['gua', 'cave'], cost: 15, min: 500, max: 1500, items: ['Ore Emas', 'Kristal', 'Berlian'], text: 'Kamu menancapkan cangkulmu ke tanah berbatu di dalam gua yang gelap...' },
  { id: 'hutan', name: 'Hutan', aliases: ['hutan', 'forest'], cost: 12, min: 300, max: 1000, items: ['Buah Ajaib', 'Kayu Langka', 'Herbal'], text: 'Kamu menyibak semak-semak dan menggali tanah subur di bawah naungan pohon...' },
  { id: 'gunung', name: 'Gunung', aliases: ['gunung', 'mountain'], cost: 18, min: 700, max: 2000, items: ['Mithril', 'Jade', 'Batu Meteor'], text: 'Kamu mendaki tebing curam dan menggali di antara celah bebatuan gunung...' },
  { id: 'laut_dalam', name: 'Laut Dalam', aliases: ['laut', 'lautdalam', 'sea'], cost: 25, min: 1000, max: 3000, items: ['Peti Karam', 'Mutiara Hitam', 'Mahkota Laut'], text: 'Kamu menyelam ke dasar laut dalam dan menggali di antara terumbu karang...' },
  { id: 'kuil_reruntuhan', name: 'Kuil Reruntuhan', aliases: ['kuil', 'kuilreruntuhan', 'temple'], cost: 30, min: 1500, max: 4000, items: ['Relik Kuno', 'Jimat Sihir', 'Artefak Emas'], text: 'Kamu membersihkan debu kuno dan menggali lantai batu kuil reruntuhan...' },
  { id: 'padang_pasir', name: 'Padang Pasir', aliases: ['padangpasir', 'pasir', 'desert'], cost: 15, min: 400, max: 1200, items: ['Kristal Gurun', 'Fosil Kuno', 'Lampu Ajaib'], text: 'Kamu menggali padang pasir panas di bawah gulungan angin gurun...' },
  { id: 'rawa', name: 'Rawa', aliases: ['rawa', 'swamp'], cost: 14, min: 350, max: 1100, items: ['Teratai Hitam', 'Jamur Mistik', 'Botol Racun'], text: 'Kamu menerobos lumpur pekat dan menggali di sekitar Rawa Mistik...' },
  { id: 'pohon_tua', name: 'Pohon Tua', aliases: ['pohontua', 'tree'], cost: 20, min: 800, max: 2500, items: ['Getah Suci', 'Daun Emas', 'Apel Keabadian'], text: 'Kamu menggali di antara akar raksasa Pohon Tua yang berusia ribuan tahun...' },
  { id: 'sungai', name: 'Sungai', aliases: ['sungai', 'river'], cost: 10, min: 200, max: 700, items: ['Serpihan Emas', 'Batu Licin', 'Koin Perak'], text: 'Kamu menyaring kerikil dan pasir di aliran sungai yang jernih...' },
]
const kompasOf = (r) => { if (!r.kompas) r.kompas = { level: 0, artifacts: 0 }; return r.kompas }
// --- gardening ---
const CROPS = {
  wheat: { name: 'Gandum', growMin: 10, yield: ['Gandum', 'Jerami'], gold: 150 },
  corn: { name: 'Jagung', growMin: 20, yield: ['Jagung', 'Tepung Jagung'], gold: 250 },
  herb: { name: 'Herba', growMin: 15, yield: ['Herba', 'Daun Obat'], gold: 200 },
  strawberry: { name: 'Stroberi', growMin: 30, yield: ['Stroberi', 'Selai Stroberi'], gold: 400 },
}
const traktorOf = (r) => { if (!r.traktor) r.traktor = { level: 0, flowers: 0 }; return r.traktor }
// --- farmrpg ---
const FARM_CROPS = {
  wortel: { name: 'Wortel', emoji: '🥕', seedCost: 100, growMin: 10, sell: 250 },
  tomat: { name: 'Tomat', emoji: '🍅', seedCost: 120, growMin: 15, sell: 300 },
  kentang: { name: 'Kentang', emoji: '🥔', seedCost: 150, growMin: 20, sell: 380 },
  padi: { name: 'Padi', emoji: '🌾', seedCost: 200, growMin: 30, sell: 500 },
  jagung: { name: 'Jagung', emoji: '🌽', seedCost: 180, growMin: 25, sell: 450 },
  cabai: { name: 'Cabai', emoji: '🌶️', seedCost: 250, growMin: 40, sell: 650 },
}
// --- gunung ---
const ZONES = [
  { name: 'Basecamp', alt: 0 }, { name: 'Hutan Pinus', alt: 1200 }, { name: 'Air Terjun', alt: 2100 },
  { name: 'Pos Pendaki', alt: 3000 }, { name: 'Kawah', alt: 3800 }, { name: 'Tebing Es', alt: 4500 },
  { name: 'Punggungan', alt: 5200 }, { name: 'Puncak Legenda', alt: 6000 },
]
// --- detektif ---
const CASES = [
  { victim: 'Tuan Hartawan', place: 'Mansion Tua', suspects: ['Pelayan Sari', 'Sopir Budi', 'Koki Rina'], clues: ['Sidik jari di gelas anggur', 'Surat ancaman di laci', 'Jejak lumpur di koridor'], culprit: 1, answer: 'sopir budi', question: 'Siapa yang memalsukan surat wasiat?' },
  { victim: 'Nona Melati', place: 'Galeri Seni', suspects: ['Kurator Dedi', 'Seniman Joko', 'Satpam Agus'], clues: ['Kuas cat merah di TKP', 'Rekaman CCTV terpotong 10 menit', 'Kunci galeri yang hilang'], culprit: 0, answer: 'kurator dedi', question: 'Siapa yang mencuri lukisan langka?' },
  { victim: 'Pak RT Slamet', place: 'Balai Desa', suspects: ['Bendahara Wati', 'Sekretaris Andi', 'Hansip Jono'], clues: ['Buku kas dengan halaman robek', 'Kwitansi palsu', 'Saksi melihat bayangan malam hari'], culprit: 2, answer: 'hansip jono', question: 'Siapa yang menggelapkan dana desa?' },
]
const DETEKTIF = new Map() // chat -> {caseIdx, visited:Set, clues:Set, interrogated:Set, solved}
// --- heist ---
const HEISTS = [
  { id: 'minimarket', name: 'Minimarket', cost: 5, risk: 30, min: 300, max: 900 },
  { id: 'toko', name: 'Toko Sembako', cost: 8, risk: 40, min: 500, max: 1500 },
  { id: 'bank', name: 'Bank', cost: 15, risk: 65, min: 2000, max: 8000 },
  { id: 'museum', name: 'Museum', cost: 12, risk: 55, min: 1500, max: 5000 },
]
// --- scavenger ---
const TRASH = [
  { name: 'Botol Plastik', gold: 30, exp: 15 }, { name: 'Kaleng Aluminium', gold: 45, exp: 20 },
  { name: 'Kertas Bekas', gold: 25, exp: 10 }, { name: 'Besi Tua', gold: 80, exp: 30 },
  { name: 'Elektronik Rusak', gold: 120, exp: 40 },
]
const gerobakOf = (r) => { if (!r.gerobak) r.gerobak = { level: 0, scraps: 0 }; return r.gerobak }
// --- ojek ---
const PASSENGERS = [
  { name: 'Pak Budi', from: 'Pasar', to: 'Kantor', fare: 350 }, { name: 'Bu Sari', from: 'Rumah', to: 'Sekolah', fare: 280 },
  { name: 'Mas Joko', from: 'Stasiun', to: 'Mall', fare: 420 }, { name: 'Mbak Rina', from: 'Kampus', to: 'Kos', fare: 300 },
  { name: 'Pak Dosen', from: 'Kampus', to: 'Bandara', fare: 650 },
]
// --- ranger ---
const RANGER_TASKS = [
  { name: 'Defeat Monster', reward: 300, exp: 40 }, { name: 'Gather Intel', reward: 200, exp: 30 }, { name: 'Rescue Civilian', reward: 400, exp: 50 },
]
const radarOf = (r) => { if (!r.radar) r.radar = { level: 0, badges: 0 }; return r.radar }

async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'bega': 'begalrpg', 'berb': 'berburuharta', 'bua': 'buangsampah', 'dete': 'detektif', 'dig': 'digtreasure', 'dt': 'detektifkasus', 'frmr': 'farmrpg', 'gard': 'gardening', 'gun': 'gununglejenda', 'hig': 'highwayrobber', 'mou': 'mountainclimber', 'mst': 'masterdetective', 'oj': 'ojekrpg', 'patr': 'patrolduty', 'pend': 'pendakian', 'ptln': 'petualanggunung', 'rang': 'rangerduty', 'rng': 'rangerpost', 'sang': 'sangdetektif', 'scav': 'scavenger', 'tax': 'taxirpg', 'trea': 'treasurehunt' };
  command = _ALIASMAP[command] || command;
  const p = usedPrefix || '.'
  const arg = (text || '').trim()
  const args = arg.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const u = userOf(m)
  const r = rpgOf(u)
  try {
    if (['beach', 'berburuharta', 'digtreasure', 'harta', 'pantai', 'treasurehunt'].includes(command)) {
      const tool = kompasOf(r)
      if (sub === 'list') {
        return m.reply(['🏝️ *LOKASI BERBURU HARTA*', ...LOCATIONS.map((l) => `• *${l.name}* (\`${l.aliases[0]}\`) — ${l.cost} energi | hadiah ${fmt(l.min)}-${fmt(l.max)} gold`), '', `Gali: ${p}treasurehunt <lokasi>`, `Kompas: ${p}treasurehunt kompas`].join('\n'))
      }
      if (sub === 'kompas' || sub === 'status') {
        return m.reply(`🧭 *KOMPAS DETECTOR KAMU*\n\nLevel : *Lv.${tool.level}*\n💨 Peluang zonk : −${2 * tool.level}% (zonk maks ${Math.max(6, 20 - 2 * tool.level)}%)\n🗝️ Artefak Kuno : ${tool.artifacts || 0}x\n💵 Uang : ${fmt(money(u))}\n\n💡 Upgrade ke Lv.${tool.level + 1}: ${2 * (tool.level + 1)}x Artefak + ${fmt(50000 * (tool.level + 1))}\nKetik: ${p}treasurehunt upgrade`)
      }
      if (sub === 'upgrade') {
        const needArt = 2 * (tool.level + 1)
        const needRp = 50000 * (tool.level + 1)
        if ((tool.artifacts || 0) < needArt) return m.reply(`🗝️ Upgrade Kompas ke Lv.${tool.level + 1} butuh:\n\n• Artefak Kuno : ${needArt}x (punya ${tool.artifacts || 0}x)\n• Biaya : ${fmt(needRp)}\n\n💡 Artefak didapat dari berburu harta (30% tiap berhasil).`)
        if (money(u) < needRp) return m.reply(`💵 Upgrade butuh *${fmt(needRp)}*. Uang kamu: ${fmt(money(u))}`)
        tool.artifacts -= needArt; addMoney(u, -needRp); tool.level += 1
        return m.reply(`🧭 *KOMPAS UPGRADED!*\nLevel : Lv.${tool.level - 1} → Lv.${tool.level}\n💨 Peluang zonk : −${2 * tool.level}% (zonk maks ${Math.max(6, 20 - 2 * tool.level)}%)`)
      }
      if (!arg) {
        return m.reply(`🏝️ *TREASURE HUNT* — berburu harta karun di 10 lokasi!\n\nDaftar lokasi: ${p}treasurehunt list\nGali: ${p}treasurehunt pantai\nKompas: ${p}treasurehunt kompas`)
      }
      const loc = LOCATIONS.find((l) => l.id === sub || l.aliases.includes(sub))
      if (!loc) return m.reply(`Lokasi "${sub}" tidak ditemukan. Ketik *${p}treasurehunt list* untuk melihat daftar lokasi.`)
      if (r.energy < loc.cost) return m.reply(`Energi kamu tidak cukup! Membutuhkan *${loc.cost} Energi*, kamu hanya memiliki *${r.energy} Energi*.`)
      const left = cdLeft('hunt:' + sidOf(m), 60 * 1000)
      if (left) return m.reply(`Tunggu ${fmtDur(left)} sebelum menggali lagi.`)
      r.energy -= loc.cost
      const zonkCh = Math.max(6, 20 - 2 * tool.level)
      if (Math.random() * 100 < zonkCh) return m.reply(`${loc.text}\n\n💨 Zonk! Kamu tidak menemukan apa-apa kali ini. (Kompas Lv.${tool.level} mengurangi peluang zonk.)`)
      const gold = rnd(loc.min, loc.max)
      const item = pick(loc.items)
      addMoney(u, gold); addExp(u, 25)
      r.inventory[item] = (r.inventory[item] || 0) + 1
      r.location = loc.name
      let extra = ''
      if (Math.random() * 100 < 30) { tool.artifacts = (tool.artifacts || 0) + 1; extra = '\n🗝️ Bonus: +1 Artefak Kuno!' }
      return m.reply(`${loc.text}\n\n💰 *HARTA DITEMUKAN!*\n+${fmt(gold)} gold\n🎁 Item: ${item} x1${extra}\n+25 EXP`)
    }
    if (['gardening', 'kebon'].includes(command)) {
      const tr = traktorOf(r)
      if (sub === 'traktor' || sub === 'status') {
        return m.reply(`🚜 *TRAKTOR MINI KAMU*\n\nLevel : *Lv.${tr.level}*\n⏱️ Grow time : −${Math.round((1 - Math.max(0.5, 1 - 0.1 * tr.level)) * 100)}%\n🌻 Bunga Langka : ${tr.flowers || 0}x\n\n💡 Upgrade ke Lv.${tr.level + 1}: ${3 * (tr.level + 1)}x Bunga Langka + ${fmt(20000 * (tr.level + 1))}\nKetik: ${p}gardening upgrade`)
      }
      if (sub === 'upgrade') {
        const needFl = 3 * (tr.level + 1)
        const needRp = 20000 * (tr.level + 1)
        if ((tr.flowers || 0) < needFl) return m.reply(`🌻 Upgrade Traktor ke Lv.${tr.level + 1} butuh:\n• Bunga Langka : ${needFl}x (punya ${tr.flowers || 0}x)\n• Biaya : ${fmt(needRp)}\n💡 Bunga didapat dari panen (kadang muncul).`)
        if (money(u) < needRp) return m.reply(`💵 Upgrade butuh *${fmt(needRp)}*. Uang kamu: ${fmt(money(u))}`)
        tr.flowers -= needFl; addMoney(u, -needRp); tr.level += 1
        return m.reply(`🚜 *TRAKTOR UPGRADED!*\nLevel : Lv.${tr.level - 1} → Lv.${tr.level}\n⏱️ Grow time : −${Math.round((1 - Math.max(0.5, 1 - 0.1 * tr.level)) * 100)}%`)
      }
      if (sub === 'tanam' || sub === 'plant') {
        const key = (args[1] || '').toLowerCase()
        const crop = CROPS[key]
        if (!crop) return m.reply(`Tanaman tidak dikenal. Pilih: ${Object.keys(CROPS).join(', ')}`)
        if (r.plot) return m.reply('Masih ada tanaman yang tumbuh. Panen dulu!')
        if (r.energy < 5) return m.reply(`Energi kurang! Butuh *5*. Energy: *${r.energy}/${r.maxEnergy}*`)
        r.energy -= 5
        const growMs = crop.growMin * 60000 * Math.max(0.5, 1 - 0.1 * tr.level)
        r.plot = { crop: key, readyAt: Date.now() + growMs }
        return m.reply(`🌱 *BERHASIL MENANAM!*\n🌻 ${crop.name} — siap panen dalam ${fmtMins(growMs)}.\nCek: ${p}gardening cek`)
      }
      if (sub === 'panen' || sub === 'harvest') {
        if (!r.plot) return m.reply('Tidak ada tanaman untuk dipanen.')
        if (Date.now() < r.plot.readyAt) return m.reply(`Belum siap panen. Sisa ${fmtMins(r.plot.readyAt - Date.now())}.`)
        const crop = CROPS[r.plot.crop]
        const cropKey = r.plot.crop
        r.plot = null
        const item = pick(crop.yield)
        r.inventory[item] = (r.inventory[item] || 0) + 1
        if (cropKey === 'herb') r.materials.herb = (r.materials.herb || 0) + 2
        addMoney(u, crop.gold); addExp(u, 30)
        if (Math.random() < 0.25) { tr.flowers = (tr.flowers || 0) + 1; return m.reply(`🌻 *PANEN BERHASIL!*\n${crop.name} → ${item} x1 + ${fmt(crop.gold)} gold + 30 EXP\n🌸 Bonus: +1 Bunga Langka!`) }
        return m.reply(`🌻 *PANEN BERHASIL!*\n${crop.name} → ${item} x1 + ${fmt(crop.gold)} gold + 30 EXP`)
      }
      if (sub === 'cek') {
        if (!r.plot) return m.reply(`Kebun kosong. Tanam dulu: ${p}gardening tanam <${Object.keys(CROPS).join('|')}>`)
        const crop = CROPS[r.plot.crop]
        const left = r.plot.readyAt - Date.now()
        return m.reply(`🌱 *KEBUN KAMU*\n${crop.name} — ${left > 0 ? 'siap dalam ' + fmtMins(left) : 'SIAP PANEN! Ketik ' + p + 'gardening panen'}`)
      }
      return m.reply([`🌻 *GARDENING*`, `Tanam: ${p}gardening tanam <${Object.keys(CROPS).join('|')}>`, `Panen: ${p}gardening panen`, `Cek: ${p}gardening cek`, `Traktor: ${p}gardening traktor`].join('\n'))
    }
    if (['farmrpg'].includes(command)) {
      if (sub === 'shop') {
        return m.reply(['🌾 *TOKO BENIH*', ...Object.entries(FARM_CROPS).map(([k, c]) => `• ${c.emoji} *${c.name}* (\`${k}\`) — benih ${fmt(c.seedCost)} | panen ${c.growMin}m | jual ${fmt(c.sell)}`), '', `Tanam: ${p}farmrpg plant <tanaman>`].join('\n'))
      }
      if (sub === 'plant') {
        const key = (args[1] || '').toLowerCase()
        const crop = FARM_CROPS[key]
        if (!crop) return m.reply(`Tanaman tidak ditemukan. Lihat: ${p}farmrpg shop`)
        if (!r.farmPlots) r.farmPlots = []
        if (r.farmPlots.length >= 3) return m.reply('Kebun penuh! Panen dulu.')
        if (money(u) < crop.seedCost) return m.reply(`Gold kurang! Butuh ${fmt(crop.seedCost)} gold.`)
        if (r.energy < 1) return m.reply('Energi tidak cukup (butuh 1).')
        addMoney(u, -crop.seedCost); r.energy -= 1
        r.farmPlots.push({ crop: key, readyAt: Date.now() + crop.growMin * 60000 })
        return m.reply(`${crop.emoji} Berhasil tanam *${crop.name}*! Siap panen dalam ${crop.growMin}m`)
      }
      if (sub === 'harvest') {
        if (!r.farmPlots || !r.farmPlots.length) return m.reply('Tidak ada tanaman untuk dipanen.')
        const ready = r.farmPlots.filter((x) => Date.now() >= x.readyAt)
        if (!ready.length) {
          const next = r.farmPlots.slice().sort((a, b) => a.readyAt - b.readyAt)[0]
          return m.reply(`Belum ada yang siap panen. Terdekat: *${FARM_CROPS[next.crop].emoji} ${FARM_CROPS[next.crop].name}* dalam ${fmtMins(next.readyAt - Date.now())}.`)
        }
        r.farmPlots = r.farmPlots.filter((x) => Date.now() < x.readyAt)
        if (!r.harvest) r.harvest = {}
        for (const x of ready) r.harvest[x.crop] = (r.harvest[x.crop] || 0) + 1
        return m.reply(`🌾 Panen: ${ready.map((x) => FARM_CROPS[x.crop].emoji + ' ' + FARM_CROPS[x.crop].name).join(', ')}\nJual: ${p}farmrpg sell`)
      }
      if (sub === 'sell') {
        if (!r.harvest || !Object.keys(r.harvest).length) return m.reply('Tidak ada hasil panen untuk dijual.')
        let total = 0, count = 0
        for (const [k, v] of Object.entries(r.harvest)) { total += FARM_CROPS[k].sell * v; count += v }
        r.harvest = {}
        addMoney(u, total); addExp(u, count * 10)
        return m.reply(`💰 Jual ${count} hasil panen = *+${fmt(total)} gold*!`)
      }
      const plots = (r.farmPlots || []).map((x) => `${FARM_CROPS[x.crop].emoji} ${FARM_CROPS[x.crop].name} — ${Date.now() >= x.readyAt ? 'SIAP PANEN' : fmtMins(x.readyAt - Date.now()) + ' lagi'}`)
      return m.reply(['🌾 *KEBUN KAMU*', ...(plots.length ? plots : ['Kebun kosong.']), '', `Tanam: ${p}farmrpg plant <tanaman> | Toko benih: ${p}farmrpg shop`, `Panen: ${p}farmrpg harvest | Jual: ${p}farmrpg sell`].join('\n'))
    }
    if (['gunung', 'gununglejenda', 'mountainclimber', 'pendakian', 'petualanggunung'].includes(command)) {
      if (!r.gunung) r.gunung = { zone: 0, oxygen: 100, prestige: 0 }
      const g = r.gunung
      if (sub === 'daki') {
        const mode = (args[1] || 'aman').toLowerCase()
        if (g.zone >= ZONES.length - 1) return m.reply('🏔️ Kamu sudah di Puncak Legenda! Istirahat dulu atau mulai pendakian baru (.petualanggunung rebirth).')
        if (r.energy < 10) return m.reply(`Energi kurang! Butuh 10 energi.`)
        if (g.oxygen < 20) return m.reply(`Oksigen menipis (${g.oxygen}%)! Beli tabung oksigen di ${p}petualanggunung toko atau istirahat.`)
        r.energy -= 10
        const risk = mode === 'risiko' ? 0.35 : 0.1
        if (Math.random() < risk) {
          g.oxygen = Math.max(0, g.oxygen - 25)
          r.hp = Math.max(1, r.hp - 15)
          return m.reply(`⛈️ Cuaca buruk! Jalur ${mode} gagal — oksigen -25%, HP -15.\nCoba lagi setelah istirahat.`)
        }
        g.zone += 1
        g.oxygen = Math.max(0, g.oxygen - 10)
        const gold = 200 + g.zone * 150
        addMoney(u, gold); addExp(u, 40 + g.zone * 10)
        r.location = ZONES[g.zone].name
        if (g.zone === ZONES.length - 1) { g.prestige += 1; return m.reply(`🏔️ *PUNCAK LEGENDA TERCAPAI!* (${ZONES[g.zone].alt} mdpl)\n+${fmt(gold)} gold, +${40 + g.zone * 10} EXP\n🎖️ Prestasi +1 (total ${g.prestige})`) }
        return m.reply(`⛰️ Kamu mendaki ke *${ZONES[g.zone].name}* (${ZONES[g.zone].alt} mdpl)!\n+${fmt(gold)} gold, +${40 + g.zone * 10} EXP\nOksigen: ${g.oxygen}% | Zona ${g.zone + 1}/${ZONES.length}`)
      }
      if (sub === 'toko') {
        const item = (args[1] || '').toLowerCase()
        if (item === 'oksigen' || item === 'tabung') {
          if (money(u) < 500) return m.reply(`Tabung oksigen 500 gold. Kamu punya ${fmt(money(u))}.`)
          addMoney(u, -500); g.oxygen = Math.min(100, g.oxygen + 50)
          return m.reply(`🫧 Tabung oksigen dibeli! Oksigen sekarang ${g.oxygen}%.`)
        }
        if (item === 'jaket') {
          if (money(u) < 800) return m.reply(`Jaket gunung 800 gold. Kamu punya ${fmt(money(u))}.`)
          addMoney(u, -800); r.maxHp += 10; r.hp = Math.min(r.maxHp, r.hp + 10)
          return m.reply('🧥 Jaket gunung dibeli! Max HP +10.')
        }
        return m.reply([`🏪 *TOKO PENDAKI*`, `• oksigen — tabung oksigen +50% (500 gold)`, `• jaket — jaket gunung, Max HP +10 (800 gold)`, '', `Beli: ${p}petualanggunung toko <item>`].join('\n'))
      }
      if (sub === 'istirahat') {
        g.oxygen = 100; r.energy = Math.min(r.maxEnergy, r.energy + 30); r.hp = Math.min(r.maxHp, r.hp + 20)
        return m.reply('⛺ Istirahat di basecamp. Oksigen 100%, energi +30, HP +20.')
      }
      if (sub === 'daily') {
        const day = new Date().toISOString().slice(0, 10)
        if (g.lastDaily === day) return m.reply('Daily pendakian sudah diambil hari ini.')
        g.lastDaily = day; addMoney(u, 500); addExp(u, 50)
        return m.reply('🎁 *DAILY PENDAKI* +500 gold, +50 EXP')
      }
      if (sub === 'top') {
        const users = (global.db && global.db.data && global.db.data.users) || {}
        const rows = Object.entries(users).filter(([, x]) => x && x.rpg && x.rpg.gunung)
          .map(([jid, x]) => ({ name: x.name || jid.split('@')[0], z: x.rpg.gunung.zone, pr: x.rpg.gunung.prestige || 0 }))
          .sort((a, b) => b.z - a.z || b.pr - a.pr).slice(0, 10)
        return m.reply(['🏔️ *TOP PENDAKI*', '', ...(rows.length ? rows.map((x, i) => `${i + 1}. ${x.name} — ${ZONES[x.z].name} (prestasi ${x.pr})`) : ['Belum ada pendaki.'])].join('\n'))
      }
      if (sub === 'prestasi') return m.reply(`🎖️ *PRESTASI PENDAKIAN*\nPuncak dicapai: ${g.prestige}x\nZona saat ini: ${ZONES[g.zone].name} (${ZONES[g.zone].alt} mdpl)`)
      if (sub === 'rebirth') {
        g.zone = 0; g.oxygen = 100
        return m.reply('🔄 Pendakian baru dimulai dari Basecamp.')
      }
      if (sub === 'peta') {
        return m.reply(['🗺️ *PETA GUNUNG LEGENDA*', ...ZONES.map((z, i) => `${i === g.zone ? '📍' : '·'} ${i + 1}. ${z.name} (${z.alt} mdpl)`)].join('\n'))
      }
      return m.reply([`🏔️ *PENDAKIAN GUNUNG LEGENDA*`, `📍 Zona: ${ZONES[g.zone].name} (${g.zone + 1}/${ZONES.length}) | Oksigen: ${g.oxygen}%`, '', `• ${p}petualanggunung daki [aman|risiko] — naik 1 zona`, `• ${p}petualanggunung toko <item> — beli perbekalan`, `• ${p}petualanggunung istirahat — pulihkan oksigen`, `• ${p}petualanggunung daily / top / prestasi / peta`].join('\n'))
    }
    if (['detektif', 'detektifkasus', 'masterdetective', 'sangdetektif'].includes(command)) {
      let s = DETEKTIF.get(m.chat)
      const need = ['kasus', 'pergi', 'cari', 'interogasi', 'tanya', 'jawab', 'bukti', 'tuduh', 'hint', 'daily', 'kopi', 'status', 'rank', 'rebirth', 'stop']
      if (!sub || !need.includes(sub)) {
        return m.reply([`🕵️ *SANG DETEKTIF* — pecahkan kasus kriminal!`, '', `• ${p}sangdetektif kasus — mulai kasus baru`, `• ${p}sangdetektif pergi <1-3> — jelajah lokasi`, `• ${p}sangdetektif cari — cari bukti`, `• ${p}sangdetektif interogasi <1-3> — interogasi tersangka`, `• ${p}sangdetektif tanya <1-3> — tanya saksi`, `• ${p}sangdetektif jawab <nama> — tebak pelaku`, `• ${p}sangdetektif bukti — lihat bukti`, `• ${p}sangdetektif tuduh <1-3> — tuduh pelaku`, `• ${p}sangdetektif hint / daily / kopi / status / rank / stop`].join('\n'))
      }
      if (sub === 'kasus') {
        const idx = Math.floor(Math.random() * CASES.length)
        DETEKTIF.set(m.chat, { caseIdx: idx, visited: new Set(), clues: new Set(), interrogated: new Set(), asked: new Set(), solved: false })
        const c = CASES[idx]
        return m.reply([`🕵️ *KASUS BARU*`, `Korban: ${c.victim} — ditemukan di ${c.place}`, `Pertanyaan: ${c.question}`, '', 'Tersangka:', ...c.suspects.map((x, i) => `${i + 1}. ${x}`), '', `Mulai: ${p}sangdetektif pergi 1`].join('\n'))
      }
      if (!s) return m.reply(`Belum ada kasus aktif. Mulai dulu: ${p}sangdetektif kasus`)
      const c = CASES[s.caseIdx]
      if (sub === 'stop') { DETEKTIF.delete(m.chat); return m.reply('Kasus ditutup. Mulai kasus baru kapan saja.') }
      if (sub === 'status') {
        return m.reply([`🕵️ *STATUS KASUS*`, `Korban: ${c.victim} (${c.place})`, `Lokasi dikunjungi: ${s.visited.size}/3 | Bukti: ${s.clues.size}/3 | Interogasi: ${s.interrogated.size}/3`, `Kasus terpecahkan: ${r.stats.casesSolved || 0}x`].join('\n'))
      }
      if (sub === 'bukti') {
        if (!s.clues.size) return m.reply('Belum ada bukti. Cari dulu: ' + p + 'sangdetektif cari')
        return m.reply(['🔍 *BUKTI TERKUMPUL*', ...[...s.clues].map((x) => `• ${x}`)].join('\n'))
      }
      if (sub === 'hint') {
        if (s.clues.size < 2) return m.reply('Kumpulkan minimal 2 bukti dulu untuk mendapat hint.')
        return m.reply(`💡 *HINT:* Pelaku punya hubungan dekat dengan ${c.victim} dan sempat berada di ${c.place} malam itu.`)
      }
      if (sub === 'daily') {
        const day = new Date().toISOString().slice(0, 10)
        if (r.detectiveDaily === day) return m.reply('Daily detektif sudah diambil hari ini.')
        r.detectiveDaily = day; addMoney(u, 300); addExp(u, 30)
        return m.reply('🎁 *DAILY DETEKTIF* +300 gold, +30 EXP')
      }
      if (sub === 'kopi') {
        if (money(u) < 100) return m.reply('Kopi 100 gold. Kamu punya ' + fmt(money(u)) + '.')
        addMoney(u, -100); r.energy = Math.min(r.maxEnergy, r.energy + 10)
        return m.reply('☕ Kopi diseduh. Energi +10. Fokus meningkat!')
      }
      if (sub === 'rank') {
        const users = (global.db && global.db.data && global.db.data.users) || {}
        const rows = Object.entries(users).filter(([, x]) => x && x.rpg && (x.rpg.stats?.casesSolved || 0) > 0)
          .map(([jid, x]) => ({ name: x.name || jid.split('@')[0], v: x.rpg.stats.casesSolved }))
          .sort((a, b) => b.v - a.v).slice(0, 10)
        return m.reply(['🕵️ *RANK DETEKTIF*', '', ...(rows.length ? rows.map((x, i) => `${i + 1}. ${x.name} — ${x.v} kasus`) : ['Belum ada yang memecahkan kasus.'])].join('\n'))
      }
      if (sub === 'rebirth') {
        r.stats.casesSolved = 0
        return m.reply('🔄 Statistik detektif direset. Mulai dari nol lagi!')
      }
      if (sub === 'pergi') {
        const n = parseInt(args[1] || '0', 10)
        if (n < 1 || n > 3) return m.reply(`Pilih lokasi 1-3. Lokasi: ${c.place} dan sekitarnya.`)
        s.visited.add(n)
        return m.reply(`📍 Kamu pergi ke lokasi ${n} di sekitar ${c.place}.\n${s.visited.size === 3 ? 'Semua lokasi sudah dijelajahi. Cari bukti: ' + p + 'sangdetektif cari' : 'Lokasi dikunjungi: ' + s.visited.size + '/3'}`)
      }
      if (sub === 'cari') {
        if (!s.visited.size) return m.reply(`Pergi ke lokasi dulu: ${p}sangdetektif pergi 1`)
        if (s.clues.size >= 3) return m.reply('Semua bukti sudah ditemukan! Lihat: ' + p + 'sangdetektif bukti')
        s.clues.add(c.clues[s.clues.size])
        return m.reply(`🔍 Bukti ditemukan: *${c.clues[s.clues.size - 1]}*\nBukti: ${s.clues.size}/3`)
      }
      if (sub === 'interogasi') {
        const n = parseInt(args[1] || '0', 10)
        if (n < 1 || n > 3) return m.reply('Pilih tersangka 1-3.')
        s.interrogated.add(n)
        const isCulprit = (n - 1) === c.culprit
        return m.reply(isCulprit ? `😰 *${c.suspects[n - 1]}* terlihat gugup dan jawabannya berbelit-belit...` : `😐 *${c.suspects[n - 1]}* menjawab tenang dengan alibi yang masuk akal.`)
      }
      if (sub === 'tanya') {
        const n = parseInt(args[1] || '0', 10)
        if (n < 1 || n > 3) return m.reply('Pilih saksi 1-3.')
        s.asked.add(n)
        return m.reply(`💬 Saksi ${n} berkata: "Malam itu saya melihat seseorang bergegas pergi dari ${c.place}..."`)
      }
      const guessName = args.slice(sub === 'jawab' || sub === 'tuduh' ? 1 : 0).join(' ').toLowerCase()
      if (sub === 'jawab' || sub === 'tuduh') {
        let idx = -1
        if (sub === 'tuduh') { idx = parseInt(args[1] || '0', 10) - 1 }
        else { idx = c.suspects.findIndex((x) => x.toLowerCase() === guessName || x.toLowerCase().includes(guessName)) }
        if (idx < 0 || idx > 2) return m.reply(`Tersangka tidak dikenal. Pilih: ${c.suspects.join(', ')}`)
        if (idx === c.culprit) {
          DETEKTIF.delete(m.chat)
          r.stats.casesSolved = (r.stats.casesSolved || 0) + 1
          addMoney(u, 2000); addExp(u, 200)
          return m.reply(`🎉 *KASUS TERPECAHKAN!*\nPelakunya adalah *${c.suspects[idx]}*!\nHadiah: +2000 gold, +200 EXP`)
        }
        return m.reply(`❌ *${c.suspects[idx]}* bukan pelakunya. Kumpulkan bukti lagi dan coba tuduh yang lain.`)
      }
      return m.reply('Perintah tidak dikenal.')
    }
    if (['begalrpg', 'highwayrobber'].includes(command)) {
      const tj = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender)
      if (!tj) return m.reply(`Tag target! Contoh: ${p}begalrpg @user`)
      if (tj === sidOf(m)) return m.reply('Nggak bisa begal diri sendiri 😅')
      const tu = userOf({ sender: tj })
      if (!tu.rpg) return m.reply('Target belum terdaftar RPG.')
      const left = cdLeft('begal:' + sidOf(m), 30 * 60 * 1000)
      if (left) return m.reply(`Cooldown begal tersisa *${fmtDur(left)}*`)
      if (r.energy < 10) return m.reply(`Energi kurang! Butuh *10*. Energy: *${r.energy}/${r.maxEnergy}*`)
      if (money(tu) < 500) return m.reply(`Target *${tu.name || tj.split('@')[0]}* terlalu miskin untuk dirampok 😅`)
      r.energy -= 10
      const diff = lvl(u) - lvl(tu)
      const chance = Math.max(20, Math.min(80, 50 + diff * 5))
      if (Math.random() * 100 < chance) {
        const steal = Math.round(money(tu) * rnd(5, 15) / 100)
        addMoney(tu, -steal); addMoney(u, steal); addExp(u, 40)
        return m.reply(`💰 *BEGAL BERHASIL!*\nKamu merampok ${fmt(steal)} gold dari ${tu.name || tj.split('@')[0]}!`)
      }
      const fine = rnd(100, 300)
      addMoney(u, -Math.min(money(u), fine))
      return m.reply(`💀 *BEGAL GAGAL!* Target melawan dan kamu kabur. Denda: -${fmt(fine)} gold.`)
    }
    if (['heist'].includes(command)) {
      if (!arg || sub === 'list') {
        return m.reply(['🏦 *HEIST* — rampok target, high risk high reward', ...HEISTS.map((h) => `• *${h.name}* (\`${h.id}\`) — ${h.cost} energi | risiko ${h.risk}% | hadiah ${fmt(h.min)}-${fmt(h.max)}`), '', `Rampok: ${p}heist <target>`].join('\n'))
      }
      const t = HEISTS.find((h) => h.id === sub)
      if (!t) return m.reply(`Target tidak ditemukan. Lihat: ${p}heist`)
      if (r.energy < t.cost) return m.reply(`Energi kurang! Butuh ${t.cost} energi.`)
      const left = cdLeft('heist:' + sidOf(m), 60 * 60 * 1000)
      if (left) return m.reply(`Cooldown heist tersisa ${fmtDur(left)}.`)
      r.energy -= t.cost
      if (Math.random() * 100 < t.risk) {
        const lost = rnd(200, 800)
        addMoney(u, -Math.min(money(u), lost))
        r.hp = Math.max(1, r.hp - 20)
        return m.reply(`🚨 *HEIST GAGAL!* Alarm berbunyi, kamu tertangkap basah!\n-${fmt(lost)} gold, HP -20.`)
      }
      const gold = rnd(t.min, t.max)
      addMoney(u, gold); addExp(u, 80)
      return m.reply(`💰 *HEIST BERHASIL!*\nKamu merampok ${t.name}: +${fmt(gold)} gold, +80 EXP`)
    }
    if (['buangsampah', 'sampah', 'scavenger'].includes(command)) {
      const g = gerobakOf(r)
      if (sub === 'gerobak' || sub === 'status') {
        return m.reply(`🚚 *GEROBAK DAUR ULANG KAMU*\n\nLevel : *Lv.${g.level}*\n💰 Bonus gold : +${10 * (g.level + 1)}%\n✨ Bonus EXP : +${10 * (g.level + 1)}%\n♻️ Kepingan Daur Ulang : ${g.scraps || 0}x\n\n💡 Upgrade ke Lv.${g.level + 1}: ${5 * (g.level + 1)}x Kepingan + ${fmt(15000 * (g.level + 1))}\nKetik: ${p}sampah upgrade`)
      }
      if (sub === 'upgrade') {
        const needSc = 5 * (g.level + 1)
        const needRp = 15000 * (g.level + 1)
        if ((g.scraps || 0) < needSc) return m.reply(`♻️ Upgrade Gerobak ke Lv.${g.level + 1} butuh:\n• Kepingan Daur Ulang : ${needSc}x (punya ${g.scraps || 0}x)\n• Biaya : ${fmt(needRp)}\n💡 Kepingan didapat dari mengumpulkan sampah.`)
        if (money(u) < needRp) return m.reply(`💵 Upgrade butuh *${fmt(needRp)}*. Uang kamu: ${fmt(money(u))}`)
        g.scraps -= needSc; addMoney(u, -needRp); g.level += 1
        return m.reply(`🚚 *GEROBAK UPGRADED!*\nLevel : Lv.${g.level - 1} → Lv.${g.level}\n💰 Bonus gold : +${10 * g.level}% ✨ Bonus EXP : +${10 * g.level}%`)
      }
      const left = cdLeft('sampah:' + sidOf(m), 5 * 60 * 1000)
      if (left) return m.reply(`Cooldown tersisa *${fmtDur(left)}*`)
      if (r.energy < 3) return m.reply(`Energi kurang! Butuh *3*. Energy: *${r.energy}/${r.maxEnergy}*`)
      r.energy -= 3
      const item = pick(TRASH)
      const bonus = 1 + 0.1 * g.level
      const gold = Math.round(item.gold * bonus)
      const exp = Math.round(item.exp * bonus)
      addMoney(u, gold); addExp(u, exp)
      r.stats.mine = (r.stats.mine || 0) + 0
      if (Math.random() < 0.3) g.scraps = (g.scraps || 0) + 1
      return m.reply(`♻️ *SAMPAH BERHASIL DIKUMPULKAN!*\n${item.name} → +${fmt(gold)} gold, +${exp} EXP${g.scraps ? `\n♻️ Kepingan Daur Ulang: ${g.scraps}x` : ''}`)
    }
    if (['ojekrpg', 'taxirpg'].includes(command)) {
      const left = cdLeft('ojek:' + sidOf(m), 10 * 60 * 1000)
      if (left) return m.reply(`Cooldown ojek tersisa *${fmtDur(left)}*`)
      if (r.energy < 8) return m.reply(`Energi kurang! Butuh *8*. Energy: *${r.energy}/${r.maxEnergy}*`)
      r.energy -= 8
      const ps = pick(PASSENGERS)
      const tip = Math.random() < 0.3 ? rnd(50, 200) : 0
      const total = ps.fare + tip
      addMoney(u, total); addExp(u, 25)
      return m.reply(`🛵 *OJek — ANTAR PENUMPANG*\n👤 ${ps.name}: ${ps.from} → ${ps.to}\n💰 Ongkos: ${fmt(ps.fare)}${tip ? ` + tip ${fmt(tip)}` : ''}\nTotal: +${fmt(total)} gold, +25 EXP`)
    }
    if (['patrolduty', 'ranger', 'rangerduty', 'rangerpost'].includes(command)) {
      const rd = radarOf(r)
      if (sub === 'radar' || sub === 'status') {
        return m.reply(`📡 *RADAR RANGER KAMU*\n\nLevel : *Lv.${rd.level}*\n⭐ Bonus : +${10 * (rd.level + 1)}% salary & reward\n🎖️ Lencana Jasa : ${rd.badges || 0}x\n\n💡 Upgrade ke Lv.${rd.level + 1}: ${2 * (rd.level + 1)}x Lencana Jasa + ${fmt(25000 * (rd.level + 1))}\nKetik: ${p}rangerpost upgrade`)
      }
      if (sub === 'upgrade') {
        const needB = 2 * (rd.level + 1)
        const needRp = 25000 * (rd.level + 1)
        if ((rd.badges || 0) < needB) return m.reply(`🎖️ Upgrade Radar ke Lv.${rd.level + 1} butuh:\n• Lencana Jasa : ${needB}x (punya ${rd.badges || 0}x)\n• Biaya : ${fmt(needRp)}\n💡 Lencana didapat dari menyelesaikan tugas patroli.`)
        if (money(u) < needRp) return m.reply(`💵 Upgrade butuh *${fmt(needRp)}*. Uang kamu: ${fmt(money(u))}`)
        rd.badges -= needB; addMoney(u, -needRp); rd.level += 1
        return m.reply(`📡 *RADAR UPGRADED!*\nLevel : Lv.${rd.level - 1} → Lv.${rd.level}\n⭐ Bonus : +${10 * rd.level}% salary & reward`)
      }
      if (sub === 'task') {
        const n = parseInt(args[1] || '0', 10)
        if (n < 1 || n > 3) return m.reply('Tugas tidak ditemukan. Pilih 1-3.')
        const day = new Date().toISOString().slice(0, 10)
        if (r.rangerDay !== day) { r.rangerDay = day; r.rangerDone = [] }
        if ((r.rangerDone || []).includes(n)) return m.reply(`Tugas "${RANGER_TASKS[n - 1].name}" sudah diselesaikan hari ini.`)
        if (r.energy < 3) return m.reply('Energi kurang! Butuh 3 energi.')
        r.energy -= 3
        const t = RANGER_TASKS[n - 1]
        const mult = 1 + 0.1 * rd.level
        const gold = Math.round(t.reward * mult)
        r.rangerDone = [...(r.rangerDone || []), n]
        rd.badges = (rd.badges || 0) + 1
        addMoney(u, gold); addExp(u, t.exp)
        return m.reply(`🎖️ *RANGER POST — TUGAS SELESAI*\n${t.name}: +${fmt(gold)} gold, +${t.exp} EXP\n🎖️ +1 Lencana Jasa (total ${rd.badges}x)`)
      }
      const day = new Date().toISOString().slice(0, 10)
      if (r.rangerDay !== day) { r.rangerDay = day; r.rangerDone = [] }
      if (!r.rangerCheckin || r.rangerCheckin !== day) {
        r.rangerCheckin = day
        const gold = Math.round(200 * (1 + 0.1 * rd.level))
        addMoney(u, gold); addExp(u, 20)
        return m.reply(`🎖️ *RANGER POST* — check-in harian!\n+${fmt(gold)} gold, +20 EXP\n\nTugas hari ini:\n${RANGER_TASKS.map((t, i) => `${i + 1}. ${t.name} — ${fmt(t.reward)} gold${(r.rangerDone || []).includes(i + 1) ? ' ✅' : ''}`).join('\n')}\n\nKerjakan: ${p}rangerpost task <1-3>`)
      }
      return m.reply([`🎖️ *RANGER POST* — sudah check-in hari ini.`, '', 'Tugas hari ini:', ...RANGER_TASKS.map((t, i) => `${i + 1}. ${t.name} — ${fmt(t.reward)} gold${(r.rangerDone || []).includes(i + 1) ? ' ✅' : ''}`), '', `Kerjakan: ${p}rangerpost task <1-3> | Radar: ${p}rangerpost radar`].join('\n'))
    }
    return m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rpgadventure',
  alias: ['beach', 'berburuharta', 'digtreasure', 'harta', 'pantai', 'treasurehunt', 'gardening', 'kebon', 'farmrpg', 'gunung', 'gununglejenda', 'mountainclimber', 'pendakian', 'petualanggunung', 'detektif', 'detektifkasus', 'masterdetective', 'sangdetektif', 'begalrpg', 'highwayrobber', 'heist', 'buangsampah', 'sampah', 'scavenger', 'ojekrpg', 'taxirpg', 'patrolduty', 'ranger', 'rangerduty', 'rangerpost', 'berb', 'dig', 'trea', 'gard', 'frmr', 'gun', 'mou', 'pend', 'ptln', 'dete', 'dt', 'mst', 'sang', 'bega', 'hig', 'bua', 'scav', 'oj', 'tax', 'patr', 'rang', 'rng'],
  category: 'rpg',
  description: 'RPG adventure: treasure hunt, gardening, farm, pendakian gunung, detektif, begal, heist, scavenger, ojek, ranger post',
  usage: '.treasurehunt list | .gardening tanam <tanaman> | .farmrpg shop | .petualanggunung daki | .sangdetektif kasus',
}
handler.command = ['beach', 'berburuharta', 'digtreasure', 'harta', 'pantai', 'treasurehunt', 'gardening', 'kebon', 'farmrpg', 'gunung', 'gununglejenda', 'mountainclimber', 'pendakian', 'petualanggunung', 'detektif', 'detektifkasus', 'masterdetective', 'sangdetektif', 'begalrpg', 'highwayrobber', 'heist', 'buangsampah', 'sampah', 'scavenger', 'ojekrpg', 'taxirpg', 'patrolduty', 'ranger', 'rangerduty', 'rangerpost', 'bega', 'berb', 'bua', 'dete', 'dig', 'dt', 'frmr', 'gard', 'gun', 'hig', 'mou', 'mst', 'oj', 'patr', 'pend', 'ptln', 'rang', 'rng', 'sang', 'scav', 'tax', 'trea']
handler.help = ['treasurehunt', 'gardening', 'farmrpg', 'petualanggunung', 'sangdetektif', 'begalrpg', 'heist', 'sampah', 'ojekrpg', 'rangerpost']
handler.tags = ['rpg']
module.exports = handler