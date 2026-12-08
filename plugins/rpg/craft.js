// Migrated from plugins-foreign/rara-rewrite/rara-gameA-craft.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameA-craft.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameA-craft.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI-Multi-Device, PROPRIETARY — referensi saja):
//  klaster 790 crafting2, 792 witchcauldron, 894 alchemist, 924 exchange, 802 warehouse,
//  687 rpgstore, 926 gachaitem, 923 petevolve, 710 redeem.
// Ditulis ulang dari nol untuk wabot-aq; state di u.rpg + Map in-memory (redeem codes).
// Alias bentrok dgn target-commands.txt di-DROP: ramuan.
// Tanpa hook global; semua aksi lewat command eksplisit.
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
  if (!r.inventory) r.inventory = {}
  if (!r.materials) r.materials = {}
  if (!r.stats) r.stats = {}
  if (!r.tools) r.tools = []
  if (!r.warehouse) r.warehouse = { items: [], slots: 10 }
  if (r.gachaToday == null) r.gachaToday = 0
  if (r.pity == null) r.pity = 0
  if (!r.location) r.location = 'Kota Awal'
  const now = Date.now()
  if (!r.lastRegen) r.lastRegen = now
  const gain = Math.floor((now - r.lastRegen) / 300000)
  if (gain > 0) { r.energy = Math.min(r.maxEnergy, r.energy + gain); r.lastRegen = now }
  return r
}
const money = (u) => Number(u.money || 0)
const addMoney = (u, n) => { u.money = Math.max(0, money(u) + n) }
const addExp = (u, n) => { u.exp = Number(u.exp || 0) + n }
const CDS = new Map()
function cdLeft(key, ms) {
  const t = CDS.get(key) || 0
  if (Date.now() < t) return Math.ceil((t - Date.now()) / 1000)
  CDS.set(key, Date.now() + ms)
  return 0
}
const fmtDur = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return h ? `${h}j ${m}m` : m ? `${m}m ${ss}d` : `${ss}d` }
const hasMats = (r, need) => Object.entries(need).every(([k, v]) => (r.materials[k] || 0) >= v)
const missingMats = (r, need) => Object.entries(need).filter(([k, v]) => (r.materials[k] || 0) < v).map(([k, v]) => `${k} (${r.materials[k] || 0}/${v})`)
const takeMats = (r, need) => { for (const [k, v] of Object.entries(need)) r.materials[k] -= v }

const CRAFT_RECIPES = {
  'iron sword': { name: 'Iron Sword', mats: { iron: 3, wood: 2 }, gold: 100 },
  'steel armor': { name: 'Steel Armor', mats: { iron: 5, crystal: 1 }, gold: 300 },
  'health potion': { name: 'Health Potion', mats: { herb: 3 }, gold: 50 },
  'mana potion': { name: 'Mana Potion', mats: { herb: 2, crystal: 1 }, gold: 80 },
  'dragon sword': { name: 'Dragon Sword', mats: { iron: 8, crystal: 3, gold_ore: 2 }, gold: 1000 },
  'phoenix cloak': { name: 'Phoenix Cloak', mats: { crystal: 4, herb: 5 }, gold: 800 },
  'lucky ring': { name: 'Lucky Ring', mats: { gold_ore: 3, crystal: 2 }, gold: 500 },
  'enchant scroll': { name: 'Enchant Scroll', mats: { crystal: 2, herb: 2 }, gold: 200 },
}
const CAULDRON_RECIPES = {
  'potion of strength': { name: 'Potion of Strength', mats: { herb: 4, crystal: 1 }, gold: 150 },
  'elixir of life': { name: 'Elixir of Life', mats: { herb: 5, crystal: 3, gold_ore: 1 }, gold: 500 },
  'ring of power': { name: 'Ring of Power', mats: { gold_ore: 4, crystal: 3 }, gold: 900 },
  'scroll of fortune': { name: 'Scroll of Fortune', mats: { crystal: 2, herb: 3 }, gold: 250 },
  'dark vial': { name: 'Dark Vial', mats: { herb: 2, iron: 2 }, gold: 120 },
}
const POTIONS = {
  health_potion: { name: 'Health Potion', mats: { herb: 3 }, gold: 50 },
  mana_potion: { name: 'Mana Potion', mats: { herb: 2, crystal: 1 }, gold: 80 },
  stamina_potion: { name: 'Stamina Potion', mats: { herb: 2 }, gold: 60 },
  antidote: { name: 'Antidote', mats: { herb: 4 }, gold: 100 },
}
const SHOP = {
  hppotion: { name: 'HP Potion', price: 150, cat: 'potion' },
  energydrink: { name: 'Energy Drink', price: 200, cat: 'potion' },
  manaorb: { name: 'Orb Mana', price: 300, cat: 'potion' },
  bread: { name: 'Bread', price: 50, cat: 'potion' },
  cookedmeat: { name: 'Cooked Meat', price: 120, cat: 'potion' },
  dragonsword: { name: 'Dragon Sword', price: 5000, cat: 'equip' },
  dragonarmor: { name: 'Dragon Armor', price: 4500, cat: 'equip' },
  busurelit: { name: 'Busur Elit', price: 3500, cat: 'equip' },
  kapaklegendaris: { name: 'Kapak Legendaris', price: 4000, cat: 'equip' },
  alatmedis: { name: 'Alat Medis Lengkap', price: 8000, cat: 'alat', job: 'dokter' },
  laptopkantor: { name: 'Laptop Kantor', price: 7000, cat: 'alat', job: 'kantoran' },
  bortambang: { name: 'Bor Tambang Berat', price: 6500, cat: 'alat', job: 'penambang' },
  kapalnlayan: { name: 'Kapal Nelayan', price: 6000, cat: 'alat', job: 'nelayan' },
  kitpetualang: { name: 'Kit Petualang', price: 5500, cat: 'alat', job: 'pemburu' },
  laptopprogrammer: { name: 'Laptop Programmer', price: 7500, cat: 'alat', job: 'programmer' },
  paketsmartboard: { name: 'Paket Smartboard', price: 6800, cat: 'alat', job: 'guru' },
  peralatanveteran: { name: 'Peralatan Veteran', price: 6200, cat: 'alat', job: 'tentara' },
  peralatantaktis: { name: 'Perlengkapan Taktis', price: 5800, cat: 'alat', job: 'tentara' },
}
const MYSTERY_PRICE = 5000
const GACHA_PRICE = 2000
const GACHA_TIERS = [
  { tier: 'COMMON', w: 60, gold: 500, items: ['Health Potion', 'Bread', 'Herb'] },
  { tier: 'RARE', w: 25, gold: 1500, items: ['Steel Armor', 'Mana Potion', 'Lucky Ring'] },
  { tier: 'EPIC', w: 10, gold: 4000, items: ['Dragon Sword', 'Phoenix Cloak', 'Enchant Scroll'] },
  { tier: 'LEGENDARY', w: 4, gold: 10000, items: ['Dragon Armor', 'Ring of Power', 'Elixir of Life'] },
  { tier: 'MITOS', w: 1, gold: 25000, items: ['Mahkota Dewa', 'Pedang Langit', 'Jubah Abadi'] },
]
const PET_STAGES = {
  Cat: ['Cat', 'Cat Knight', 'Cat Emperor'],
  Dragon: ['Dragon', 'Dragon King', 'Dragon God'],
  Eagle: ['Eagle', 'Eagle Commander', 'Eagle Titan'],
  Phoenix: ['Phoenix', 'Phoenix Lord', 'Phoenix Sun God'],
}
const REDEEM_CODES = new Map() // code -> {type, amount, max, claimed:Set, by}

async function handler(m, { text, command, usedPrefix , isOwner: __ctxisOwner, isROwner: __ctxisROwner, isAdmin: __ctxisAdmin, isBotAdmin: __ctxisBotAdmin}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || __ctxisOwner
  m.isROwner = m.isROwner || __ctxisROwner
  m.isAdmin = m.isAdmin || __ctxisAdmin
  m.isBotAdmin = m.isBotAdmin || __ctxisBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'alc': 'alchemist', 'cau': 'cauldron', 'caul': 'cauldronrpg', 'clm': 'claimcode', 'code': 'coderedeem', 'craf': 'crafting2', 'crft': 'craftingv2', 'ev': 'evolvepet', 'exch': 'exchange', 'gac': 'gachaitem', 'gach': 'gachaiteminfo', 'gif': 'giftcode', 'mall': 'malluang', 'pee': 'petevolve', 'ptvl': 'petevolution', 'rede': 'redeemcode', 'rpgs': 'rpgstore', 'shou': 'shouang', 'strg': 'storage', 'strt': 'storeitem', 'tkn': 'tokouang', 'tok': 'tokorpg', 'ware': 'warehouse', 'wit': 'witchcauldron', 'xc': 'exchangerpg' };
  command = _ALIASMAP[command] || command;
  const p = usedPrefix || '.'
  const arg = (text || '').trim()
  const args = arg.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const u = userOf(m)
  const r = rpgOf(u)
  try {
    if (['buat2', 'craft2', 'crafting2', 'craftingv2'].includes(command)) {
      if (sub === 'materials') {
        const mat = Object.entries(r.materials).filter(([, v]) => v > 0)
        return m.reply(['⛏️ *BAHAN KAMU*', ...(mat.length ? mat.map(([k, v]) => `• ${k} x${v}`) : ['Belum ada bahan.']), '', `Dapatkan dari: ${p}treasurehunt (ore/crystal), ${p}gardening (herb), ${p}scavenger (besi)`].join('\n'))
      }
      if (sub === 'craft') {
        const name = args.slice(1).join(' ').toLowerCase()
        const rec = CRAFT_RECIPES[name]
        if (!rec) return m.reply(`Mau craft apa? List recipe: ${p}crafting2`)
        if (!hasMats(r, rec.mats)) return m.reply(`Bahan tidak cukup! Kurang: ${missingMats(r, rec.mats).join(', ')}`)
        if (money(u) < rec.gold) return m.reply(`Gold tidak cukup! Butuh ${fmt(rec.gold)} gold.`)
        if (r.energy < 1) return m.reply('Energi tidak cukup (butuh 1).')
        takeMats(r, rec.mats); addMoney(u, -rec.gold); r.energy -= 1
        r.inventory[rec.name] = (r.inventory[rec.name] || 0) + 1
        r.stats.craft = (r.stats.craft || 0) + 1; addExp(u, 40)
        return m.reply(`⚒️ *CRAFT BERHASIL!*\n📦 ${rec.name} x1 masuk inventory.\n+40 EXP`)
      }
      return m.reply(['⚒️ *CRAFTING v2* — recipe:', ...Object.entries(CRAFT_RECIPES).map(([k, v]) => `• *${v.name}* — ${Object.entries(v.mats).map(([mk, mv]) => `${mk} x${mv}`).join(', ')} + ${fmt(v.gold)} gold`), '', `Craft: ${p}crafting2 craft <nama item>`, `Cek bahan: ${p}crafting2 materials`].join('\n'))
    }
    if (['cauldron', 'cauldronrpg', 'witch', 'witchcauldron'].includes(command)) {
      if (sub === 'brew') {
        const name = args.slice(1).join(' ').toLowerCase()
        const rec = CAULDRON_RECIPES[name]
        if (!rec) return m.reply(`Mau brew apa? List: ${p}witchcauldron`)
        if (!hasMats(r, rec.mats)) return m.reply(`Bahan kurang! ${missingMats(r, rec.mats).join(', ')}`)
        if (money(u) < rec.gold) return m.reply(`Gold kurang! Butuh ${fmt(rec.gold)} gold.`)
        if (r.energy < 3) return m.reply('Energi tidak cukup (butuh 3).')
        takeMats(r, rec.mats); addMoney(u, -rec.gold); r.energy -= 3
        r.inventory[rec.name] = (r.inventory[rec.name] || 0) + 1
        r.stats.craft = (r.stats.craft || 0) + 1; addExp(u, 50)
        return m.reply(`🫕 Cauldron mendidih... mengaduk ramuan...\n✨ *${rec.name}* berhasil dibuat! +50 EXP`)
      }
      return m.reply(['🫕 *WITCH CAULDRON* — recipe:', ...Object.entries(CAULDRON_RECIPES).map(([k, v]) => `• *${v.name}* — ${Object.entries(v.mats).map(([mk, mv]) => `${mk} x${mv}`).join(', ')} + ${fmt(v.gold)} gold`), '', `Brew: ${p}witchcauldron brew <nama recipe>`].join('\n'))
    }
    if (['alchemist', 'racik'].includes(command)) {
      if (sub === 'list') {
        return m.reply(['⚗️ *RESEP ALCHEMIST*', ...Object.entries(POTIONS).map(([k, v]) => `• *${v.name}* (${k}) — ${Object.entries(v.mats).map(([mk, mv]) => `${mk} x${mv}`).join(', ')} + ${fmt(v.gold)} gold`), '', `Racik: ${p}alchemist brew <potion>`].join('\n'))
      }
      if (sub === 'brew') {
        const key = (args[1] || '').toLowerCase()
        const rec = POTIONS[key]
        if (!rec) return m.reply(`Potion tidak ditemukan! Resep tersedia: ${Object.keys(POTIONS).join(', ')}. Gunakan: ${p}alchemist list`)
        if (money(u) < rec.gold) return m.reply(`Gold kamu tidak cukup untuk meracik ${rec.name}! Biaya: ${fmt(rec.gold)} Gold | Punya: ${fmt(money(u))} Gold`)
        if (!hasMats(r, rec.mats)) return m.reply(`Bahan tidak cukup untuk meracik ${rec.name}! Membutuhkan ${Object.entries(rec.mats).map(([k, v]) => `${v} ${k}`).join(', ')}.`)
        takeMats(r, rec.mats); addMoney(u, -rec.gold)
        r.inventory[rec.name] = (r.inventory[rec.name] || 0) + 1
        r.stats.craft = (r.stats.craft || 0) + 1; addExp(u, 30)
        return m.reply(`⚗️ *${rec.name}* berhasil diracik! +30 EXP`)
      }
      if (sub === 'inventory') {
        const pots = Object.entries(r.inventory).filter(([k]) => /potion/i.test(k))
        return m.reply(['⚗️ *POTION KAMU*', ...(pots.length ? pots.map(([k, v]) => `• ${k} x${v}`) : ['Belum ada potion.'])].join('\n'))
      }
      return m.reply([`Gunakan perintah berikut:`, `• ${p}alchemist list — Lihat resep ramuan`, `• ${p}alchemist brew <potion> — Racik ramuan`, `• ${p}alchemist inventory — Lihat potion kamu`].join('\n'))
    }
    if (['exchange', 'exchangerpg', 'tukar'].includes(command)) {
      if (!arg) return m.reply(`Gunakan: ${p}exchangerpg <item>\nContoh: ${p}exchangerpg tulang\nSetiap item ditukar jadi 200 gold.`)
      const key = Object.keys(r.inventory).find((k) => k.toLowerCase() === sub || k.toLowerCase().replace(/[^a-z]/g, '') === sub.replace(/[^a-z]/g, ''))
      if (!key || (r.inventory[key] || 0) < 1) return m.reply(`Kamu tidak punya item *${arg}*.`)
      r.inventory[key] -= 1
      addMoney(u, 200)
      return m.reply(`🪙 Kamu menukar *${key}* jadi 200 gold.`)
    }
    if (['gudang', 'storage', 'storeitem', 'warehouse'].includes(command)) {
      const wh = r.warehouse
      if (sub === 'store') {
        const name = args.slice(1).join(' ')
        if (!name) return m.reply(`Mau simpan apa? Contoh: ${p}warehouse store Iron Sword`)
        if (wh.items.length >= wh.slots) return m.reply(`Gudang penuh! (${wh.items.length}/${wh.slots}). Expand: ${p}warehouse expand`)
        const key = Object.keys(r.inventory).find((k) => k.toLowerCase() === name.toLowerCase() && (r.inventory[k] || 0) > 0)
        if (!key) return m.reply(`Item "${name}" tidak ada di inventory.`)
        r.inventory[key] -= 1; wh.items.push(key)
        return m.reply(`📦 Disimpan: *${key}*\nGudang: ${wh.items.length}/${wh.slots}`)
      }
      if (sub === 'take') {
        const name = args.slice(1).join(' ')
        if (!name) return m.reply(`Mau ambil apa? Contoh: ${p}warehouse take Iron Sword`)
        const idx = wh.items.findIndex((k) => k.toLowerCase() === name.toLowerCase())
        if (idx < 0) return m.reply(`Item "${name}" tidak ada di gudang.`)
        const item = wh.items.splice(idx, 1)[0]
        r.inventory[item] = (r.inventory[item] || 0) + 1
        return m.reply(`📤 Diambil: *${item}*\nGudang: ${wh.items.length}/${wh.slots}`)
      }
      if (sub === 'expand') {
        const cost = 1000
        if (money(u) < cost) return m.reply(`Gold kurang! Expand butuh ${fmt(cost)} gold.`)
        addMoney(u, -cost); wh.slots += 5
        return m.reply(`🏗️ Gudang diperluas! +5 slot\nKapasitas: ${wh.slots} slot | Biaya: ${fmt(cost)} gold`)
      }
      return m.reply([`📦 *WAREHOUSE* (${wh.items.length}/${wh.slots} slot)`, ...(wh.items.length ? wh.items.map((x) => `• ${x}`) : ['Gudang kosong.']), '', `Simpan: ${p}warehouse store <item>`, `Ambil: ${p}warehouse take <item>`, `Perluas (+5 slot, 1000 gold): ${p}warehouse expand`].join('\n'))
    }
    if (['malluang', 'rpgstore', 'shouang', 'tokorp', 'tokorpg', 'tokouang'].includes(command)) {
      if (sub === 'beli') {
        const id = (args[1] || '').toLowerCase()
        const qty = Math.max(1, parseInt(args[2] || '1', 10) || 1)
        const entry = SHOP[id]
        if (!entry) return m.reply(`Item *${id}* gak ada di toko. Lihat katalog: ${p}tokorpg`)
        if (entry.cat === 'alat' && r.tools.includes(entry.name)) return m.reply(`Kamu udah punya *${entry.name}*! Alat profesi cuma bisa dibeli 1x.`)
        const total = entry.price * qty
        if (money(u) < total) return m.reply(`Uang kurang! *${entry.name}* x${qty} = ${fmt(total)}. 💵 Uang kamu: ${fmt(money(u))}`)
        addMoney(u, -total)
        if (entry.cat === 'alat') r.tools.push(entry.name + ' (profesi)')
        else r.inventory[entry.name] = (r.inventory[entry.name] || 0) + qty
        return m.reply(`🛒 PEMBELIAN BERHASIL\n📦 Item: ${entry.name} x${qty}\n💵 Harga: ${fmt(entry.price)}/pcs × ${qty} = ${fmt(total)}\n💼 Sisa uang: ${fmt(money(u))}${entry.cat === 'alat' ? `\n✨ Efek: gajian .payday naik +30% (job ${entry.job})` : ''}`)
      }
      if (sub === 'kotak') {
        if (money(u) < MYSTERY_PRICE) return m.reply(`Uang kurang! Kotak misteri ${fmt(MYSTERY_PRICE)}. 💵 Uang kamu: ${fmt(money(u))}`)
        addMoney(u, -MYSTERY_PRICE)
        const roll = Math.random()
        let rewardText = ''
        if (roll < 0.4) { const g = rnd(3000, 8000); addMoney(u, g); rewardText = `${fmt(g)} gold` }
        else if (roll < 0.7) { const it = pick(['Health Potion', 'Mana Potion', 'Lucky Ring']); r.inventory[it] = (r.inventory[it] || 0) + 1; rewardText = `${it} x1` }
        else if (roll < 0.9) { const mt = pick(['iron', 'crystal', 'herb']); const n = rnd(3, 6); r.materials[mt] = (r.materials[mt] || 0) + n; rewardText = `${mt} x${n}` }
        else { const g = 15000; addMoney(u, g); rewardText = `🎉 JACKPOT ${fmt(g)} gold!` }
        return m.reply(`🎁 KOTAK MISTERI DIBUKA!\nHarga: ${fmt(MYSTERY_PRICE)}\n🎁 Hadiah: ${rewardText}\n💵 Sisa uang: ${fmt(money(u))}\nCoba lagi? ${p}tokorpg kotak`)
      }
      const cat = sub
      const list = Object.entries(SHOP).filter(([, v]) => !cat || v.cat === cat)
      if (cat && !['equip', 'potion', 'alat'].includes(cat)) return m.reply(`Kategori tidak dikenal. Pilih: equip, potion, alat.\nAtau: ${p}tokorpg beli <id> [qty]`)
      const lines = [`🛒 *TOKO RPG* — pakai uang (money)`, '']
      for (const [id, v] of list) lines.push(`• *${v.name}* (\`${id}\`) — ${fmt(v.price)}${v.cat === 'alat' ? ' — alat profesi, gajian +30%' : ''}`)
      lines.push('', `Beli: ${p}tokorpg beli <id> [qty]  (contoh: ${p}tokorpg beli hppotion 5)`, `Kotak misteri (${fmt(MYSTERY_PRICE)}): ${p}tokorpg kotak`, `Kategori: ${p}tokorpg equip / potion / alat`)
      return m.reply(lines.join('\n'))
    }
    if (['gachaitem', 'gachaiteminfo', 'mypity'].includes(command)) {
      if (command === 'gachaiteminfo') {
        return m.reply(['🎰 *GACHA ITEM* — loot table:', ...GACHA_TIERS.map((t) => `• ${t.tier} (${t.w}%) — hadiah gold ${fmt(t.gold)} + item: ${t.items.join(', ')}`), '', `Harga: ${fmt(GACHA_PRICE)} per roll | limit 5x/hari`, `Pity: 50 roll tanpa LEGENDARY+ = jaminan LEGENDARY+.`, `Cek pity: ${p}mypity`].join('\n'))
      }
      if (command === 'mypity') {
        return m.reply(`🎰 *PITY KAMU*\nPity: ${r.pity}/50\nRoll hari ini: ${r.gachaToday}/5\nTotal roll: ${r.stats.gacha || 0}x`)
      }
      const day = new Date().toISOString().slice(0, 10)
      if (r.gachaDay !== day) { r.gachaDay = day; r.gachaToday = 0 }
      if (r.gachaToday >= 5) return m.reply('Limit gacha hari ini habis (5x/hari). Besok lagi!')
      if (money(u) < GACHA_PRICE) return m.reply(`Gold tidak cukup! Roll ${fmt(GACHA_PRICE)} gold. Kamu punya ${fmt(money(u))}.`)
      addMoney(u, -GACHA_PRICE)
      r.gachaToday += 1; r.stats.gacha = (r.stats.gacha || 0) + 1; r.pity += 1
      let tier
      if (r.pity >= 50) { tier = Math.random() < 0.8 ? GACHA_TIERS[3] : GACHA_TIERS[4]; r.pity = 0 }
      else {
        const roll = Math.random() * 100
        let acc = 0
        tier = GACHA_TIERS[0]
        for (const t of GACHA_TIERS) { acc += t.w; if (roll < acc) { tier = t; break } }
        if (tier.tier === 'LEGENDARY' || tier.tier === 'MITOS') r.pity = 0
      }
      const item = pick(tier.items)
      r.inventory[item] = (r.inventory[item] || 0) + 1
      addMoney(u, tier.gold); addExp(u, 20)
      return m.reply(`🎰 *GACHA!* (${fmt(GACHA_PRICE)} gold)\n⭐ Tier: *${tier.tier}*\n🎁 Item: ${item} x1\n💰 Bonus gold: +${fmt(tier.gold)}\nPity: ${r.pity}/50 | Sisa roll hari ini: ${5 - r.gachaToday}`)
    }
    if (['evolvepet', 'petevolution', 'petevolve'].includes(command)) {
      if (sub === 'adopt') {
        const type = args.slice(1).join(' ')
        const key = Object.keys(PET_STAGES).find((k) => k.toLowerCase() === type.toLowerCase())
        if (!key) return m.reply(`Pet tersedia: ${Object.keys(PET_STAGES).join(', ')}.\nContoh: ${p}petevolve adopt Cat`)
        if (r.pet) return m.reply(`Kamu sudah punya pet: ${r.pet.type} Stage ${r.pet.stage}.`)
        r.pet = { type: key, stage: 1, food: 0, crystals: 0 }
        return m.reply(`🐾 Kamu mengadopsi pet *${key}*! Rawat dan evolusikan dengan ${p}petevolve do.`)
      }
      if (!r.pet) return m.reply(`Kamu belum memiliki Pet untuk dievolusi! Adopsi pet terlebih dahulu menggunakan perintah *${p}petevolve adopt <tipe>*\nTipe: ${Object.keys(PET_STAGES).join(', ')}`)
      const pet = r.pet
      const stages = PET_STAGES[pet.type]
      if (sub === 'buyfood') {
        if (money(u) < 500) return m.reply(`Gold tidak cukup! Pet Food 500 gold. Kamu punya ${fmt(money(u))}.`)
        addMoney(u, -500); pet.food = (pet.food || 0) + 1
        return m.reply(`Berhasil membeli 1x Pet Food seharga 500 Gold! Total Pet Food kamu: *${pet.food}* Pcs`)
      }
      if (sub === 'buycrystal') {
        if (money(u) < 2000) return m.reply(`Gold tidak cukup! Evolution Crystal 2000 gold. Kamu punya ${fmt(money(u))}.`)
        addMoney(u, -2000); pet.crystals = (pet.crystals || 0) + 1
        return m.reply(`Berhasil membeli 1x Evolution Crystal seharga 2000 Gold! Total Crystal kamu: *${pet.crystals}* Pcs`)
      }
      if (sub === 'do') {
        if (pet.stage >= stages.length) return m.reply(`🐾 Pet kamu sudah mencapai stage maksimal: *${stages[stages.length - 1]}*!`)
        const needFood = pet.stage
        const needCrystal = pet.stage
        const needGold = 1000 * pet.stage
        const errors = []
        if ((pet.food || 0) < needFood) errors.push(`Pet Food ${needFood}x (punya ${pet.food || 0})`)
        if ((pet.crystals || 0) < needCrystal) errors.push(`Evolution Crystal ${needCrystal}x (punya ${pet.crystals || 0})`)
        if (money(u) < needGold) errors.push(`Gold ${fmt(needGold)} (punya ${fmt(money(u))})`)
        if (errors.length) return m.reply(`Syarat evolusi ke Stage ${pet.stage + 1} (*${stages[pet.stage]}*) belum terpenuhi:\n❌ ${errors.join('\n❌ ')}\n💰 Beli: ${p}petevolve buyfood / ${p}petevolve buycrystal`)
        pet.food -= needFood; pet.crystals -= needCrystal; addMoney(u, -needGold)
        pet.stage += 1
        return m.reply(`🐾✨ *EVOLUSI BERHASIL!*\nPet kamu berevolusi menjadi *${stages[pet.stage - 1]}* (Stage ${pet.stage})!\nStat pet naik +50%!`)
      }
      return m.reply([`🐾 *PET EVOLVE* — ${pet.type} Stage ${pet.stage}: *${stages[pet.stage - 1]}*`, `🍖 Pet Food: ${pet.food || 0} | 💎 Crystal: ${pet.crystals || 0}`, `Stage berikut: ${pet.stage < stages.length ? stages[pet.stage] + ` (butuh ${pet.stage}x Food, ${pet.stage}x Crystal, ${fmt(1000 * pet.stage)} gold)` : 'MAKSIMAL'}`, '', `Evolusi: ${p}petevolve do`, `Beli: ${p}petevolve buyfood (500) / ${p}petevolve buycrystal (2000)`].join('\n'))
    }
    if (['claimcode', 'coderedeem', 'giftcode', 'redeem', 'redeemcode'].includes(command)) {
      const isOwner = !!m.isOwner
      if (sub === 'create') {
        if (!isOwner) return m.reply('Hanya owner yang bisa membuat redeem code.')
        const type = (args[1] || '').toLowerCase()
        const amount = parseInt(args[2] || '0', 10)
        const code = (args[3] || '').toUpperCase() || ('RARA' + Math.random().toString(36).slice(2, 8).toUpperCase())
        if (!['gold', 'money', 'exp', 'diamond', 'energy', 'energi'].includes(type) || !amount) {
          return m.reply(`Buat redeem code: ${p}redeem create <type> <amount> [custom_code]\nType: gold, exp, diamond, energy\nContoh: ${p}redeem create gold 10000`)
        }
        REDEEM_CODES.set(code, { type, amount, max: 100, claimed: new Set() })
        return m.reply(`🎟️ Redeem code dibuat: *${code}*\nHadiah: ${type} x${fmt(amount)} (maks 100 klaim)`)
      }
      if (sub === 'list') {
        if (!isOwner) return m.reply('Hanya owner yang bisa melihat daftar code.')
        if (!REDEEM_CODES.size) return m.reply('Belum ada redeem code aktif.')
        return m.reply(['🎟️ *REDEEM CODE AKTIF*', ...[...REDEEM_CODES.entries()].map(([c, v]) => `• ${c} — ${v.type} x${fmt(v.amount)} (${v.claimed.size}/${v.max} klaim)`)].join('\n'))
      }
      if (!arg) return m.reply(`Masukkan kode redeem. Contoh: ${p}redeem NOVA2026`)
      const code = sub.toUpperCase()
      const entry = REDEEM_CODES.get(code)
      if (!entry) return m.reply(`Code "${code}" tidak valid atau sudah expired.`)
      if (entry.claimed.has(sidOf(m))) return m.reply(`Kamu sudah klaim code "${code}" sebelumnya.`)
      if (entry.claimed.size >= entry.max) return m.reply(`Code "${code}" sudah mencapai batas maksimal klaim.`)
      entry.claimed.add(sidOf(m))
      if (entry.type === 'gold' || entry.type === 'money') addMoney(u, entry.amount)
      else if (entry.type === 'exp') addExp(u, entry.amount)
      else if (entry.type === 'diamond') u.diamond = Number(u.diamond || 0) + entry.amount
      else if (entry.type === 'energy' || entry.type === 'energi') r.energy = Math.min(r.maxEnergy, r.energy + entry.amount)
      return m.reply(`🎉 Code "${code}" berhasil diklaim!\nHadiah: ${entry.type} x${fmt(entry.amount)}`)
    }
    return m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rpgcraft',
  alias: ['buat2', 'craft2', 'crafting2', 'craftingv2', 'cauldron', 'cauldronrpg', 'witch', 'witchcauldron', 'alchemist', 'racik', 'exchangerpg', 'tukar', 'gudang', 'storage', 'storeitem', 'warehouse', 'malluang', 'rpgstore', 'shouang', 'tokorp', 'tokorpg', 'tokouang', 'gachaitem', 'gachaiteminfo', 'mypity', 'evolvepet', 'petevolution', 'petevolve', 'claimcode', 'coderedeem', 'giftcode', 'redeem', 'redeemcode', 'craf', 'crft', 'cau', 'caul', 'wit', 'alc', 'exch', 'xc', 'strg', 'strt', 'ware', 'mall', 'rpgs', 'shou', 'tok', 'tkn', 'gac', 'gach', 'ev', 'ptvl', 'pee', 'clm', 'code', 'gif', 'rede'],
  category: 'rpg',
  description: 'RPG craft & ekonomi: crafting, cauldron, alchemist, exchange, warehouse, toko RPG, gacha, pet evolve, redeem',
  usage: '.crafting2 | .tokorpg | .gachaitem | .petevolve | .redeem <kode>',
}
handler.command = ['buat2', 'craft2', 'crafting2', 'craftingv2', 'cauldron', 'cauldronrpg', 'witch', 'witchcauldron', 'alchemist', 'racik', 'exchange', 'exchangerpg', 'tukar', 'gudang', 'storage', 'storeitem', 'warehouse', 'malluang', 'rpgstore', 'shouang', 'tokorp', 'tokorpg', 'tokouang', 'gachaitem', 'gachaiteminfo', 'mypity', 'evolvepet', 'petevolution', 'petevolve', 'claimcode', 'coderedeem', 'giftcode', 'redeem', 'redeemcode', 'alc', 'cau', 'caul', 'clm', 'code', 'craf', 'crft', 'ev', 'exch', 'gac', 'gach', 'gif', 'mall', 'pee', 'ptvl', 'rede', 'rpgs', 'shou', 'strg', 'strt', 'tkn', 'tok', 'ware', 'wit', 'xc']
handler.help = ['crafting2', 'witchcauldron', 'alchemist', 'exchange', 'warehouse', 'tokorpg', 'gachaitem', 'petevolve', 'redeem']
handler.tags = ['rpg']
module.exports = handler