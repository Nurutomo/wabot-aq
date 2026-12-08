// Migrated from plugins-foreign/rara-rewrite/rara-gameA-combat.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameA-combat.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameA-combat.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI-Multi-Device, PROPRIETARY — referensi saja):
//  klaster 893 aim, 916 curse, 918 death, 901 revive, 919 defend, 908 build,
//  930 spy, 939 loot, 932 trap, 933 trapwild, 799 equip, 800 upgrade2, 921 enchant.
// Ditulis ulang dari nol untuk wabot-aq; state di u.rpg user global.db.
// Alias bentrok dgn target-commands.txt di-DROP: equip, enchant.
// Tanpa hook global; target diambil dari reply (m.quoted) atau tag @user.
const fmt = (n) => Number(n || 0).toLocaleString('id-ID')
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const sidOf = (m) => m.sender || m.chat
function userOf(m) {
  const users = (global.db && global.db.data && global.db.data.users) || {}
  return users[sidOf(m)] || (users[sidOf(m)] = {})
}
function userByJid(jid) {
  const users = (global.db && global.db.data && global.db.data.users) || {}
  return users[jid] || (users[jid] = {})
}
function rpgOf(u) {
  if (!u.rpg) u.rpg = {}
  const r = u.rpg
  if (r.energy == null) r.energy = 100
  if (r.maxEnergy == null) r.maxEnergy = 100
  if (r.hp == null) r.hp = 100
  if (r.maxHp == null) r.maxHp = 100
  if (r.mana == null) r.mana = 100
  if (r.maxMana == null) r.maxMana = 100
  if (!r.inventory) r.inventory = {}
  if (!r.materials) r.materials = {}
  if (!r.skills) r.skills = []
  if (!r.equipped) r.equipped = {}
  if (!r.stats) r.stats = {}
  if (!r.upg) r.upg = { weapon: 0, armor: 0, accessory: 0 }
  if (!r.ench) r.ench = { weapon: 0, armor: 0, accessory: 0 }
  if (r.def == null) r.def = 0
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
const nameOf = (jid, u) => (u && u.name) || String(jid || '').split('@')[0]
function targetJid(m, text) {
  if (m.quoted && m.quoted.sender) return m.quoted.sender
  if (m.mentionedJid && m.mentionedJid[0]) return m.mentionedJid[0]
  const mm = String(text || '').match(/@?(\d{8,16})/)
  if (mm) return mm[1] + '@s.whatsapp.net'
  return null
}
const CDS = new Map()
function cdLeft(key, ms) {
  const t = CDS.get(key) || 0
  if (Date.now() < t) return Math.ceil((t - Date.now()) / 1000)
  CDS.set(key, Date.now() + ms)
  return 0
}
const fmtDur = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return h ? `${h}j ${m}m` : m ? `${m}m ${ss}d` : `${ss}d` }
const EQUIPABLE = {
  ironsword: { name: 'Iron Sword', slot: 'weapon' }, steelsword: { name: 'Steel Sword', slot: 'weapon' },
  dragonsword: { name: 'Dragon Sword', slot: 'weapon' }, bow: { name: 'Bow', slot: 'weapon' },
  steelarmor: { name: 'Steel Armor', slot: 'armor' }, dragonarmor: { name: 'Dragon Armor', slot: 'armor' },
  phoenixcloak: { name: 'Phoenix Cloak', slot: 'armor' }, luckyring: { name: 'Lucky Ring', slot: 'accessory' },
  ringofpower: { name: 'Ring of Power', slot: 'accessory' },
}
const SLOT_LABEL = { weapon: 'Weapon', armor: 'Armor', accessory: 'Accessory' }
const UPG_NAMES = { weapon: 'Weapon (Senjata)', armor: 'Armor (Zirah)', accessory: 'Accessory (Aksesoris)' }

async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'bn': 'bangkit', 'bui': 'buildrpg', 'curs': 'curserpg', 'dea': 'deathrpg', 'defe': 'defendrpg', 'ench': 'enchantrpg', 'eq': 'equiprpg', 'equ': 'equipupgrade2', 'jeb': 'jebakanwild', 'lt': 'lootrpg', 'pert': 'pertahanan', 'revi': 'reviverpg', 'trag': 'trapwildrpg', 'trp': 'traprpg', 'trpw': 'trapwild', 'une': 'unequiprpg', 'upg': 'upgrade2', 'upgr': 'upgradeitem' };
  command = _ALIASMAP[command] || command;
  const p = usedPrefix || '.'
  const arg = (text || '').trim()
  const args = arg.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const u = userOf(m)
  const r = rpgOf(u)
  try {
    if (['aim', 'aimrpg', 'bidik'].includes(command)) {
      const tj = targetJid(m, arg)
      if (!tj) return m.reply('Reply target musuh. Contoh: reply pesan musuh lalu ketik ' + p + 'aim')
      if (tj === sidOf(m)) return m.reply('Tidak bisa menyerang diri sendiri.')
      if (r.energy < 10) return m.reply(`Energy tidak cukup (butuh 10, punya ${r.energy}).`)
      const tu = userByJid(tj)
      const tr = rpgOf(tu)
      r.energy -= 10
      tr.hp = Math.max(0, tr.hp - 50)
      if (tr.hp <= 0) tr.dead = true
      return m.reply(`🎯 Kamu membidik dan menyerang ${nameOf(tj, tu)}, -50 HP! (HP target: ${tr.hp}/${tr.maxHp})${tr.dead ? '\n💀 Target tewas! Bisa di-loot dengan ' + p + 'loot (reply pesannya).' : ''}`)
    }
    if (['curse', 'curserpg', 'kutuk'].includes(command)) {
      const tj = targetJid(m, arg)
      if (!tj) return m.reply('Reply target untuk dikutuk.')
      if (tj === sidOf(m)) return m.reply('Tidak bisa mengutuk diri sendiri.')
      if (r.mana < 20) return m.reply('Mana tidak cukup. Butuh 20 mana.')
      const tu = userByJid(tj)
      const tr = rpgOf(tu)
      r.mana -= 20
      tr.cursedUntil = Date.now() + 3600000
      return m.reply(`👻 Target ${nameOf(tj, tu)} telah dikutuk! Efek negatif aktif selama 1 jam.`)
    }
    if (['death', 'deathrpg', 'mati'].includes(command)) {
      if (r.dead) return m.reply(`☠️ Kamu tewas! Gunakan ${p}reviverpg untuk hidup kembali (biaya 200 gold).`)
      return m.reply(`❤️ Kamu masih hidup. HP: ${r.hp}/${r.maxHp}`)
    }
    if (['bangkit', 'reviverpg'].includes(command)) {
      if (!r.dead) return m.reply('❤️ Kamu masih hidup.')
      if (money(u) < 200) return m.reply(`💰 Butuh 200 gold untuk hidup kembali. Kamu punya ${fmt(money(u))}.`)
      addMoney(u, -200)
      r.dead = false; r.hp = r.maxHp; r.mana = r.maxMana; r.energy = r.maxEnergy
      return m.reply('✨ Kamu bangkit kembali! HP, Mana, dan Energy pulih penuh.')
    }
    if (['defend', 'defendrpg', 'pertahanan'].includes(command)) {
      if (!r.build) return m.reply(`🧱 Kamu belum punya markas. Ketik ${p}buildrpg dulu.`)
      if (r.energy < 20) return m.reply(`Energi tidak cukup (butuh 20, punya ${r.energy}).`)
      const left = cdLeft('defend:' + sidOf(m), 30 * 60 * 1000)
      if (left) return m.reply(`Baru saja memperkuat markas. Tunggu ${fmtDur(left)} lagi.`)
      r.energy -= 20; r.def = (r.def || 0) + 50
      return m.reply(`🛡️ Kamu memperkuat markas. DEF bertambah +50. (DEF total: ${r.def})`)
    }
    if (['build', 'buildrpg', 'markas'].includes(command)) {
      if (r.build) return m.reply(`🏠 Kamu sudah punya markas: *${r.build}* (DEF +${r.def || 0})`)
      if (money(u) < 500) return m.reply(`💰 Butuh 500 gold. Kamu punya ${fmt(money(u))}.`)
      addMoney(u, -500); r.build = 'markas kayu'; r.def = (r.def || 0) + 10
      return m.reply('🧱 Kamu membangun *markas kayu*. DEF +10. Markas adalah safezone aman dari serangan.')
    }
    if (['intai', 'spy', 'spyrpg'].includes(command)) {
      const tj = targetJid(m, arg)
      if (!tj) return m.reply('Reply target yang ingin diintai.')
      if (r.energy < 5) return m.reply(`Energi tidak cukup (butuh 5, punya ${r.energy}).`)
      const tu = userByJid(tj)
      if (!tu.rpg) return m.reply('Target belum terdaftar RPG.')
      const tr = rpgOf(tu)
      r.energy -= 5
      return m.reply(`🕵️ Intel Target: ${nameOf(tj, tu)}\n📍 Lokasi: *${tr.location}*\n🎚️ Level: ${Number(tu.level || 0)}\n❤️ HP: ${tr.hp}/${tr.maxHp}\n💰 Gold: ${fmt(money(tu))}\n🎭 Kelas: ${tr.class || '-'}`)
    }
    if (['lokasi', 'whereami', 'whereamirpg'].includes(command)) {
      return m.reply(`📍 Kamu berada di: *${r.location}*`)
    }
    if (['loot', 'lootrpg', 'ramtas'].includes(command)) {
      const tj = targetJid(m, arg)
      if (!tj) return m.reply('Reply ke pesan musuh yang mati.')
      const tu = userByJid(tj)
      const tr = rpgOf(tu)
      if (!tu.rpg || !tr.dead) return m.reply('🎯 Target masih hidup!')
      const items = Object.entries(tr.inventory).filter(([, v]) => v > 0)
      const takeGold = Math.min(money(tu), rnd(50, 200))
      let lootText = ''
      if (items.length && Math.random() < 0.6) {
        const [item, qty] = pick(items)
        tr.inventory[item] -= 1
        r.inventory[item] = (r.inventory[item] || 0) + 1
        lootText = `${item} x1`
      } else if (takeGold > 0) {
        addMoney(tu, -takeGold); addMoney(u, takeGold)
        lootText = `${fmt(takeGold)} gold`
      } else {
        return m.reply('📭 Tidak ada barang untuk di-loot.')
      }
      return m.reply(`💰 Kamu berhasil mengambil *${lootText}* dari musuh ${nameOf(tj, tu)}.`)
    }
    if (['jebak', 'trap', 'traprpg'].includes(command)) {
      if (r.energy < 10) return m.reply(`Energi tidak cukup (butuh 10, punya ${r.energy}).`)
      const left = cdLeft('trap:' + sidOf(m), 20 * 60 * 1000)
      if (left) return m.reply(`Jebakan masih cooldown. Tunggu ${fmtDur(left)} lagi.`)
      r.energy -= 10
      r.trap = { type: 'jebakan', until: Date.now() + 30 * 60 * 1000, loc: r.location }
      return m.reply(`🕳️ Kamu memasang jebakan di lokasi saat ini (${r.location}). Aktif 30 menit.`)
    }
    if (['jebakanwild', 'trapwild', 'trapwildrpg'].includes(command)) {
      if (r.energy < 10) return m.reply(`Energi tidak cukup (butuh 10, punya ${r.energy}).`)
      const left = cdLeft('trapwild:' + sidOf(m), 20 * 60 * 1000)
      if (left) return m.reply(`Jebakan masih cooldown. Tunggu ${fmtDur(left)} lagi.`)
      r.energy -= 10
      r.trap = { type: 'jebakan hewan liar', until: Date.now() + 30 * 60 * 1000, loc: r.location }
      return m.reply('🪤 Jebakan hewan liar telah dipasang. Aktif 30 menit.')
    }
    if (['equiprpg', 'pakai', 'unequiprpg'].includes(command)) {
      if (command === 'unequiprpg') {
        const slot = sub
        if (!SLOT_LABEL[slot]) return m.reply(`Slot tidak valid. Pilih: *${Object.keys(SLOT_LABEL).join(', ')}*`)
        if (!r.equipped[slot]) return m.reply(`Slot ${SLOT_LABEL[slot]} sudah kosong.`)
        const item = r.equipped[slot]
        r.inventory[item] = (r.inventory[item] || 0) + 1
        delete r.equipped[slot]
        return m.reply(`✅ ${item} dilepas dari slot ${SLOT_LABEL[slot]}.`)
      }
      if (!arg) {
        const eq = Object.entries(r.equipped)
        return m.reply(['🛡️ *EQUIPMENT*', ...(eq.length ? eq.map(([k, v]) => `• ${SLOT_LABEL[k]}: ${v}`) : ['Belum ada yang di-equip.']), '', `Equip: ${p}equiprpg <item>`, `Lepas: ${p}unequiprpg <slot>`, `Item yang bisa di-equip: ${Object.values(EQUIPABLE).map((x) => x.name).join(', ')}`].join('\n'))
      }
      const key = sub.replace(/[^a-z]/g, '')
      const info = EQUIPABLE[key]
      if (!info) return m.reply(`Item *${sub}* tidak dikenal.`)
      if ((r.inventory[info.name] || 0) < 1 && r.inventory[key] < 1) {
        const has = Object.keys(r.inventory).find((k) => k.toLowerCase().replace(/[^a-z]/g, '') === key && r.inventory[k] > 0)
        if (!has) return m.reply(`Kamu tidak punya *${info.name}* di inventory.`)
      }
      const invKey = Object.keys(r.inventory).find((k) => (k.toLowerCase().replace(/[^a-z]/g, '') === key || k === info.name) && r.inventory[k] > 0) || info.name
      r.inventory[invKey] -= 1
      if (r.equipped[info.slot]) r.inventory[r.equipped[info.slot]] = (r.inventory[r.equipped[info.slot]] || 0) + 1
      r.equipped[info.slot] = info.name
      return m.reply(`✅ *${info.name}* di-equip ke slot ${SLOT_LABEL[info.slot]}!`)
    }
    if (['equipupgrade2', 'tempa2', 'up2', 'upgrade2'].includes(command)) {
      if (!arg || sub === 'list' || sub === 'status') {
        return m.reply(['⚒️ *TEMPA EQUIPMENT v2* — maks Lv.10 (⚡ LEGENDARY)', ...Object.entries(UPG_NAMES).map(([k, n]) => `• *${k}* (${n}): Lv.${r.upg[k]} — tempa ke Lv.${r.upg[k] + 1} = ${fmt(200 * (r.upg[k] + 1))} gold`), '', `Contoh: ${p}upgrade2 weapon`].join('\n'))
      }
      const type = sub
      if (!UPG_NAMES[type]) return m.reply(`Pilihan equipment "${sub}" tidak valid. Pilih salah satu: *weapon*, *armor*, atau *accessory*. Ketik *${p}upgrade2 list* untuk melihat level.`)
      if (r.upg[type] >= 10) return m.reply(`*${UPG_NAMES[type]}* kamu sudah mencapai *Level Maksimal 10 (⚡ LEGENDARY STATUS ⚡)*!`)
      const cost = 200 * (r.upg[type] + 1)
      if (money(u) < cost) return m.reply(`Gold tidak cukup! Membutuhkan *${fmt(cost)} Gold* untuk tempa ke Level ${r.upg[type] + 1}, kamu hanya memiliki *${fmt(money(u))}*.`)
      const chance = Math.max(30, 95 - r.upg[type] * 6)
      addMoney(u, -cost)
      if (Math.random() * 100 > chance) return m.reply(`💥 Tempa gagal! ${UPG_NAMES[type]} tetap Lv.${r.upg[type]}. (Peluang sukses ${chance}%)`)
      r.upg[type] += 1
      return m.reply(`⚒️ *${UPG_NAMES[type]}* berhasil ditempa ke *Lv.${r.upg[type]}*!${r.upg[type] === 10 ? ' ⚡ LEGENDARY STATUS ⚡' : ''}`)
    }
    if (['enchantrpg', 'upgradeitem'].includes(command)) {
      if (!arg) return m.reply(`Enchant equipment untuk tambah stats (butuh mithril ore).\nContoh: ${p}enchantrpg weapon\nSlot: weapon, armor, accessory.`)
      const slot = sub
      if (!SLOT_LABEL[slot]) return m.reply(`Slot tidak valid. Pilih: weapon, armor, accessory.`)
      if (!r.equipped[slot]) return m.reply(`Slot *${SLOT_LABEL[slot]}* kosong. Equip item dulu dengan ${p}equiprpg.`)
      if ((r.materials.mithril || 0) < 1) return m.reply(`Material *mithril* tidak cukup! Kamu butuh minimal 1. Cari lewat .treasurehunt (lokasi gunung/gua).`)
      r.materials.mithril -= 1
      r.ench[slot] += 1
      return m.reply(`✨ *${r.equipped[slot]}* ter-enchant ke +${r.ench[slot]}! (ATK/DEF naik)`)
    }
    return m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rpgcombat',
  alias: ['aimrpg', 'bidik', 'curserpg', 'kutuk', 'deathrpg', 'mati', 'bangkit', 'reviverpg', 'defendrpg', 'pertahanan', 'buildrpg', 'markas', 'intai', 'spy', 'spyrpg', 'lootrpg', 'ramtas', 'jebak', 'trap', 'traprpg', 'jebakanwild', 'trapwild', 'trapwildrpg', 'equiprpg', 'pakai', 'unequiprpg', 'equipupgrade2', 'tempa2', 'up2', 'upgrade2', 'enchantrpg', 'upgradeitem', 'curs', 'dea', 'bn', 'revi', 'defe', 'pert', 'bui', 'lt', 'trp', 'jeb', 'trpw', 'trag', 'eq', 'une', 'equ', 'upg', 'ench', 'upgr'],
  category: 'rpg',
  description: 'RPG combat: aim, curse, death/revive, defend/build markas, spy, loot, trap, equip, tempa, enchant',
  usage: '.aim (reply target) | .reviverpg | .buildrpg | .equiprpg <item> | .upgrade2 <weapon|armor|accessory>',
}
handler.command = ['aim', 'aimrpg', 'bidik', 'curse', 'curserpg', 'kutuk', 'death', 'deathrpg', 'mati', 'bangkit', 'reviverpg', 'defend', 'defendrpg', 'pertahanan', 'build', 'buildrpg', 'markas', 'intai', 'spy', 'spyrpg', 'loot', 'lootrpg', 'ramtas', 'jebak', 'trap', 'traprpg', 'jebakanwild', 'trapwild', 'trapwildrpg', 'equiprpg', 'pakai', 'unequiprpg', 'equipupgrade2', 'tempa2', 'up2', 'upgrade2', 'enchantrpg', 'upgradeitem', 'bn', 'bui', 'curs', 'dea', 'defe', 'ench', 'eq', 'equ', 'jeb', 'lt', 'pert', 'revi', 'trag', 'trp', 'trpw', 'une', 'upg', 'upgr']
handler.help = ['aim', 'curse', 'death', 'reviverpg', 'defend', 'build', 'spy', 'loot', 'trap', 'trapwild', 'equiprpg', 'upgrade2', 'enchantrpg']
handler.tags = ['rpg']
module.exports = handler