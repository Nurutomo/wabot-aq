// Migrated from plugins-foreign/rara-rewrite/rara-gameA-core.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameA-core.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameA-core.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI-Multi-Device, PROPRIETARY — referensi saja):
//  klaster 805 panduan, 914 class, 935 job, 903 learnskill, 904 bless, 797 stamina,
//  786 inventory, 784 achievement, 912 dailyreward, 927 payday, 937 workrank, 898 atmall.
// Ditulis ulang dari nol untuk wabot-aq: state RPG disimpan di global.db user
// (u.money = gold, u.rpg = {energy,hp,mana,class,job,skills,inventory,materials,...}).
// Alias bentrok dgn target-commands.txt di-DROP: achievement, stamina, gajian, atmall.
// Tanpa hook global; semua aksi lewat command eksplisit.
const fmt = (n) => Number(n || 0).toLocaleString('id-ID')
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const today = () => new Date().toISOString().slice(0, 10)
const sidOf = (m) => m.sender || m.chat
function userOf(m) {
  const users = (global.db && global.db.data && global.db.data.users) || {}
  const u = users[sidOf(m)] || (users[sidOf(m)] = {})
  return u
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
  if (!r.achClaimed) r.achClaimed = []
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
const bar = (cur, max, len = 10) => { const f = Math.max(0, Math.min(len, Math.round((cur / max) * len))); return '█'.repeat(f) + '░'.repeat(len - f) }
const CDS = new Map()
function cdLeft(key, ms) {
  const t = CDS.get(key) || 0
  if (Date.now() < t) return Math.ceil((t - Date.now()) / 1000)
  CDS.set(key, Date.now() + ms)
  return 0
}
const fmtDur = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return h ? `${h}j ${m}m` : m ? `${m}m ${ss}d` : `${ss}d` }

const CLASSES = {
  knight: { name: 'Knight', emoji: '⚔️', desc: 'Petarung jarak dekat, HP & DEF tinggi', atk: 15, def: 12, spd: 5, hp: 120 },
  mage: { name: 'Mage', emoji: '🔮', desc: 'Penyihir, serangan sihir besar, HP tipis', atk: 20, def: 5, spd: 8, hp: 80 },
  archer: { name: 'Archer', emoji: '🏹', desc: 'Pemanah cepat, kritikal tinggi', atk: 17, def: 7, spd: 12, hp: 90 },
}
const JOBS = {
  petani: { name: 'Petani', salary: 3000, minLvl: 0 }, penambang: { name: 'Penambang', salary: 4500, minLvl: 2 },
  nelayan: { name: 'Nelayan', salary: 4000, minLvl: 2 }, pemburu: { name: 'Pemburu', salary: 5000, minLvl: 3 },
  koki: { name: 'Koki', salary: 5500, minLvl: 3 }, pedagang: { name: 'Pedagang', salary: 6000, minLvl: 4 },
  guru: { name: 'Guru', salary: 7000, minLvl: 5 }, tentara: { name: 'Tentara', salary: 8000, minLvl: 5 },
  dokter: { name: 'Dokter', salary: 12000, minLvl: 8 }, programmer: { name: 'Programmer', salary: 10000, minLvl: 6 },
}
const JOB_SKILLS = {
  petani: ['panen cepat', 'tanah subur'], penambang: ['tangan besi', 'mata elang'],
  nelayan: ['umpan jitu', 'arus tenang'], pemburu: ['jejak senyap', 'tembakan jitu'],
  koki: ['resep rahasia', 'tangan cepat'], pedagang: ['tawar ulung', 'lidah manis'],
  guru: ['ceramah sakti', 'sabar baja'], tentara: ['disiplin baja', 'tahan banting'],
  dokter: ['tangan penyembuh', 'diagnosa cepat'], programmer: ['debug kilat', 'kopi tanpa henti'],
}
const LEARN_SKILLS = ['fireball', 'heal', 'shield', 'dash', 'poison', 'frost', 'thunder', 'berserk']
const BLESSINGS = [
  { name: '+10 ATK', desc: 'Serangan +10 hari ini' }, { name: '+10% Crit', desc: 'Peluang kritikal +10%' },
  { name: '+15 HP', desc: 'HP maks +15 hari ini' }, { name: '+20 DEF', desc: 'Pertahanan +20 hari ini' },
  { name: '+5 SPD', desc: 'Kecepatan +5 hari ini' },
]
const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'First Blood', desc: 'Menang arena 1x', check: (u, r) => (r.stats.arenaWin || 0) >= 1, reward: { gold: 500, exp: 100 } },
  { id: 'rich_man', name: 'Rich Man', desc: 'Punya 50.000 gold', check: (u) => money(u) >= 50000, reward: { gold: 2000, exp: 200 } },
  { id: 'miner', name: 'Deep Miner', desc: 'Menambang 10x (via quest progress)', check: (u, r) => (r.stats.mine || 0) >= 10, reward: { gold: 800, exp: 150 } },
  { id: 'fisherman', name: 'Fisherman', desc: 'Mancing 5x', check: (u, r) => (r.stats.fish || 0) >= 5, reward: { gold: 600, exp: 150 } },
  { id: 'crafter', name: 'Crafter', desc: 'Craft 2x', check: (u, r) => (r.stats.craft || 0) >= 2, reward: { gold: 700, exp: 150 } },
  { id: 'gacha_lucky', name: 'Lucky Gacha', desc: 'Gacha 1x', check: (u, r) => (r.stats.gacha || 0) >= 1, reward: { gold: 400, exp: 100 } },
  { id: 'pet_lover', name: 'Pet Lover', desc: 'Punya pet', check: (u, r) => !!r.pet, reward: { gold: 500, exp: 100 } },
  { id: 'arena_master', name: 'Arena Master', desc: 'Menang arena 10x', check: (u, r) => (r.stats.arenaWin || 0) >= 10, reward: { gold: 3000, exp: 500 } },
  { id: 'dedicated', name: 'Dedicated Player', desc: 'Login 7 hari beruntun', check: (u, r) => (r.dailyStreak || 0) >= 7, reward: { gold: 2500, exp: 400 } },
  { id: 'dungeon_master', name: 'Dungeon Master', desc: 'Kalahkan boss 1x', check: (u, r) => (r.stats.bossKill || 0) >= 1, reward: { gold: 5000, exp: 800 } },
]

async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'achi': 'achievementrpg', 'atma': 'atmallrpg', 'atml': 'atmleaderboard', 'bac': 'backpackrpg', 'ble': 'blessrpg', 'blj': 'belajarskill', 'chv': 'achievements', 'clai': 'claimdaily', 'clas': 'classrpg', 'dlyr': 'dailyreward', 'ene': 'energibar', 'ldr': 'leaderboardgold', 'lear': 'learnskill', 'lg': 'loginreward', 'lrn': 'learnskillrpg', 'nvn': 'inventoryrpg', 'pand': 'panduan', 'pnd': 'panduanrpg', 'rnkk': 'rankkerja', 'rpgt': 'rpgtutor', 'spg': 'staminarpg', 'stam': 'staminabar', 'stcl': 'setclass', 'tro': 'trophies', 'ttr': 'tutorrpg', 'wrk': 'workrank' };
  command = _ALIASMAP[command] || command;
  const p = usedPrefix || '.'
  const arg = (text || '').trim()
  const args = arg.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const rest = args.slice(1).join(' ')
  const u = userOf(m)
  const r = rpgOf(u)
  try {
    if (['panduan', 'panduanrpg', 'rpgtutor', 'tutorrpg'].includes(command)) {
      return m.reply(['📖 *PANDUAN RPG*', '',
        '💰 *Ekonomi:* .dailyreward, .payday, .questboard, .treasurehunt, .farmrpg, .gardening, .scavenger, .ojekrpg, .rangerpost',
        '⚔️ *Combat:* .arenapvp, .bossraid, .dicebattle, .sabungayam, .horserace, .hilorpg, .casinorpg',
        '🛠️ *Craft:* .crafting2, .witchcauldron, .alchemist, .tokorpg, .gachaitem, .petevolve',
        '🎮 *Game:* .guessnumber, .snakesandladders, .slidingpuzzle, .fourinarow, .dailywordgame, .rockpaperscissors',
        '👤 *Profil:* .classrpg, .jobrpg, .learnskill, .bless, .staminabar, .inventoryrpg, .achievementrpg',
        '🏰 *Guild:* .clanrpg, .guildgrup — .redeem <kode> untuk klaim gift code',
        '', 'Mata uang RPG = money bot (.money). Energi pulih 1 per 5 menit, maks 100.'].join('\n'))
    }
    if (['class', 'classrpg', 'kelas'].includes(command)) {
      if (!arg) {
        if (r.class) return m.reply(`Kamu sudah memilih kelas: *${CLASSES[r.class]?.name || r.class}* ${CLASSES[r.class]?.emoji || ''}`)
        return m.reply(['Pilih kelas RPG:', ...Object.entries(CLASSES).map(([k, c]) => `${c.emoji} *${k}* — ${c.desc} (ATK ${c.atk} / DEF ${c.def} / SPD ${c.spd} / HP ${c.hp})`), `Contoh: ${p}classrpg mage`].join('\n'))
      }
      const key = sub
      if (!CLASSES[key]) return m.reply('Kelas tidak dikenal. Pilih: knight, mage, archer.')
      if (r.class) return m.reply(`Kamu sudah memilih kelas: *${CLASSES[r.class].name}*. Kelas tidak bisa diganti.`)
      r.class = key
      const c = CLASSES[key]
      r.maxHp = c.hp; r.hp = c.hp
      return m.reply(`✅ Kamu kini seorang *${c.name}* ${c.emoji}!\n⚔️ ATK: ${c.atk} | 🛡️ DEF: ${c.def} | ⚡ SPD: ${c.spd} | ❤️ HP: ${c.hp}`)
    }
    if (['jobrpg', 'setclass'].includes(command)) {
      if (!arg || sub === 'list') {
        return m.reply(['💼 *DAFTAR JOB* (gaji harian via .payday):', ...Object.entries(JOBS).map(([k, j]) => `• *${k}* — ${j.name} | gaji ${fmt(j.salary)} | min Lv.${j.minLvl}`), '', `Ganti job: ${p}jobrpg change <job>`, `Skill job: ${p}jobrpg skill list`, `Job kamu: ${r.job ? JOBS[r.job]?.name || r.job : 'belum pilih (Pemula)'}`].join('\n'))
      }
      if (sub === 'change' || sub === 'ganti') {
        const jk = (rest || '').toLowerCase()
        if (!JOBS[jk]) return m.reply(`Job *${jk}* tidak dikenal. Ketik ${p}jobrpg list.`)
        if (lvl(u) < JOBS[jk].minLvl) return m.reply(`Job ${JOBS[jk].name} butuh minimal Lv.${JOBS[jk].minLvl}. Level kamu: Lv.${lvl(u)}.`)
        r.job = jk
        return m.reply(`✅ Job kamu sekarang: *${JOBS[jk].name}* — gaji harian ${fmt(JOBS[jk].salary)} gold (.payday)`)
      }
      if (sub === 'skill') {
        const a2 = (args[1] || '').toLowerCase()
        if (a2 === 'list') {
          const js = r.job ? JOB_SKILLS[r.job] || [] : []
          return m.reply([`🎓 *Skill job ${r.job ? JOBS[r.job].name : 'Pemula'}:*`, ...(js.length ? js.map((s) => `• ${s}${(r.jobSkills || []).includes(s) ? ' ✅' : ''}`) : ['Belum ada job. Pilih dulu: ' + p + 'jobrpg list']), '', `Buka skill: ${p}jobrpg skill unlock <nama> (500 gold)`, `Upgrade: ${p}jobrpg skill upgrade <nama> (300 gold)`].join('\n'))
        }
        if (a2 === 'unlock') {
          const name = args.slice(2).join(' ').toLowerCase()
          const js = r.job ? JOB_SKILLS[r.job] || [] : []
          if (!js.includes(name)) return m.reply(`Skill *${name}* bukan skill job ${r.job || 'Pemula'}. Lihat: ${p}jobrpg skill list`)
          if ((r.jobSkills || []).includes(name)) return m.reply('Skill itu sudah kamu kuasai.')
          if (money(u) < 500) return m.reply(`Butuh 500 gold. Kamu punya ${fmt(money(u))}.`)
          addMoney(u, -500); r.jobSkills = [...(r.jobSkills || []), name]
          return m.reply(`🎓 Skill *${name}* terbuka!`)
        }
        if (a2 === 'upgrade') {
          const name = args.slice(2).join(' ').toLowerCase()
          if (!(r.jobSkills || []).includes(name)) return m.reply(`Kamu belum membuka skill *${name}*.`)
          if (money(u) < 300) return m.reply(`Butuh 300 gold. Kamu punya ${fmt(money(u))}.`)
          addMoney(u, -300); r.jobSkillLvl = r.jobSkillLvl || {}; r.jobSkillLvl[name] = (r.jobSkillLvl[name] || 1) + 1
          return m.reply(`⬆️ Skill *${name}* naik ke Lv.${r.jobSkillLvl[name]}!`)
        }
        return m.reply(`Gunakan: ${p}jobrpg skill <list|unlock|upgrade>`)
      }
      if (sub === 'info') {
        return m.reply(`💼 Job: *${r.job ? JOBS[r.job].name : 'Pemula'}*\n💰 Gaji: ${r.job ? fmt(JOBS[r.job].salary) : '500'} gold/hari\n🎓 Skill job: ${(r.jobSkills || []).join(', ') || '-'}\n🎓 Skill umum: ${r.skills.join(', ') || '-'}`)
      }
      return m.reply(`Aksi tidak dikenal. Ketik ${p}jobrpg untuk info, ${p}jobrpg list untuk lihat job.`)
    }
    if (['belajarskill', 'learnskill', 'learnskillrpg'].includes(command)) {
      if (!arg) return m.reply(`Skill tersedia: ${LEARN_SKILLS.join(', ')}\nContoh: ${p}learnskillrpg fireball\nBiaya: 200 gold + 10 energi.`)
      const sk = sub
      if (!LEARN_SKILLS.includes(sk)) return m.reply(`Skill tidak dikenal. Pilih: ${LEARN_SKILLS.join(', ')}`)
      if (r.skills.includes(sk)) return m.reply('Kamu sudah punya skill ini.')
      if (money(u) < 200) return m.reply(`💰 Butuh 200 gold. Kamu punya ${fmt(money(u))}.`)
      if (r.energy < 10) return m.reply(`Energi tidak cukup (butuh 10, punya ${r.energy}).`)
      addMoney(u, -200); r.energy -= 10; r.skills.push(sk)
      return m.reply(`🎓 Kamu mempelajari skill *${sk}*!`)
    }
    if (['berkat', 'bless', 'blessrpg'].includes(command)) {
      if (r.blessDate === today()) return m.reply(`Kamu sudah menerima bless hari ini: *${r.blessName}*. Besok lagi!`)
      const b = pick(BLESSINGS)
      r.blessDate = today(); r.blessName = b.name
      return m.reply(`💠 Kamu diberkati hari ini!\nEffect: *${b.name}* — ${b.desc}`)
    }
    if (['energibar', 'staminabar', 'staminarpg'].includes(command)) {
      if (sub === 'rest') {
        const left = cdLeft('rest:' + sidOf(m), 30 * 60 * 1000)
        if (left) return m.reply(`Baru saja istirahat! Tunggu ${fmtDur(left)} lagi.`)
        const restored = Math.min(30, r.maxEnergy - r.energy)
        r.energy += restored
        return m.reply(`🛌 Istirahat berhasil! +${restored} stamina [${bar(r.energy, r.maxEnergy)}] ${r.energy}/${r.maxEnergy}`)
      }
      if (sub === 'buy') {
        const qty = Math.max(1, Math.min(50, parseInt(args[1] || '10', 10) || 10))
        const cost = qty * 5
        if (money(u) < cost) return m.reply(`Gold kurang! ${qty} stamina = ${fmt(cost)} gold. Kamu punya ${fmt(money(u))}.`)
        addMoney(u, -cost); r.energy = Math.min(r.maxEnergy, r.energy + qty)
        return m.reply(`⚡ Beli ${qty} stamina (${fmt(cost)} gold) [${bar(r.energy, r.maxEnergy)}] ${r.energy}/${r.maxEnergy}`)
      }
      return m.reply(`⚡ *STAMINA*\n[${bar(r.energy, r.maxEnergy)}] ${r.energy}/${r.maxEnergy}\n❤️ HP: ${r.hp}/${r.maxHp} | 🔮 Mana: ${r.mana}/${r.maxMana}\n\n• ${p}staminabar rest — istirahat +30 (30 mnt sekali)\n• ${p}staminabar buy <jumlah> — 5 gold per stamina`)
    }
    if (['backpackrpg', 'inventoryrpg', 'invrpg', 'tasrpg'].includes(command)) {
      const inv = Object.entries(r.inventory).filter(([, v]) => v > 0)
      const mat = Object.entries(r.materials).filter(([, v]) => v > 0)
      const eq = Object.entries(r.equipped).filter(([, v]) => v)
      const lines = ['🎒 *INVENTORY RPG*', `💰 Gold: ${fmt(money(u))} | ✨ EXP: ${fmt(u.exp || 0)} | Lv.${lvl(u)}`, `❤️ HP ${r.hp}/${r.maxHp} | ⚡ Energi ${r.energy}/${r.maxEnergy} | 🔮 Mana ${r.mana}/${r.maxMana}`, '']
      lines.push('📦 *Item:* ' + (inv.length ? inv.map(([k, v]) => `${k} x${v}`).join(', ') : 'kosong'))
      lines.push('⛏️ *Material:* ' + (mat.length ? mat.map(([k, v]) => `${k} x${v}`).join(', ') : 'kosong'))
      lines.push('🛡️ *Equipped:* ' + (eq.length ? eq.map(([k, v]) => `${k}: ${v}`).join(', ') : 'belum ada'))
      if (r.pet) lines.push(`🐾 *Pet:* ${r.pet.type} Stage ${r.pet.stage}`)
      if (r.class) lines.push(`🎭 *Kelas:* ${CLASSES[r.class]?.name || r.class}${r.job ? ` | 💼 Job: ${JOBS[r.job]?.name || r.job}` : ''}`)
      if (!inv.length && !mat.length) lines.push('', 'Tas RPG kamu kosong! Mulai berburu (.treasurehunt), berkebun (.gardening), atau menambang lewat quest untuk mendapatkan item.')
      return m.reply(lines.join('\n'))
    }
    if (['achievementrpg', 'achievements', 'trophies'].includes(command)) {
      if (sub === 'claim') {
        const id = (args[1] || '').toLowerCase()
        const ach = ACHIEVEMENTS.find((a) => a.id === id)
        if (!ach) return m.reply(`Mau klaim achievement mana? Contoh: ${p}achievementrpg claim first_blood`)
        if (r.achClaimed.includes(id)) return m.reply(`Achievement "${ach.name}" sudah diklaim.`)
        if (!ach.check(u, r)) return m.reply(`Belum tercapai: *${ach.name}* — ${ach.desc}`)
        r.achClaimed.push(id); addMoney(u, ach.reward.gold); addExp(u, ach.reward.exp)
        return m.reply(`🏆 Achievement diklaim: *${ach.name}*!\nHadiah: +${fmt(ach.reward.gold)} gold, +${ach.reward.exp} EXP`)
      }
      const lines = ['🏆 *ACHIEVEMENT*', '']
      for (const a of ACHIEVEMENTS) {
        const done = a.check(u, r)
        const claimed = r.achClaimed.includes(a.id)
        lines.push(`${claimed ? '✅' : done ? '🎯' : '🔒'} *${a.name}* — ${a.desc}${claimed ? ' (diklaim)' : done ? ` — klaim: ${p}achievementrpg claim ${a.id}` : ''}`)
      }
      return m.reply(lines.join('\n'))
    }
    if (['claimdaily', 'dailyreward', 'loginreward'].includes(command)) {
      if (r.lastDaily === today()) {
        const until = new Date(); until.setHours(24, 0, 0, 0)
        const ms = until - Date.now()
        return m.reply(`Sudah claim hari ini! Tunggu ${fmtDur(Math.floor(ms / 1000))} lagi untuk claim besok.`)
      }
      const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
      r.dailyStreak = r.lastDaily === y ? (r.dailyStreak || 0) + 1 : 1
      r.lastDaily = today()
      const gold = 500 + r.dailyStreak * 100
      const exp = 50 + r.dailyStreak * 10
      addMoney(u, gold); addExp(u, exp)
      return m.reply(`🎁 *DAILY REWARD* (streak ${r.dailyStreak} hari)\n+${fmt(gold)} gold\n+${exp} EXP\nBesok lagi ya!`)
    }
    if (['payday', 'salary'].includes(command)) {
      if (!r.job) return m.reply(`Kamu belum punya job. Pilih dulu: ${p}jobrpg list`)
      if (r.lastPayday === today()) return m.reply('Gajian sudah diambil hari ini. Besok lagi!')
      let sal = JOBS[r.job].salary
      const toolBonus = r.tools.some((t) => String(t).includes('profesi')) || r.tools.length > 0
      if (toolBonus) sal = Math.round(sal * 1.3)
      r.lastPayday = today(); addMoney(u, sal); addExp(u, 50)
      return m.reply(`💰 *GAJIAN* — ${JOBS[r.job].name}\n+${fmt(sal)} gold${toolBonus ? ' (termasuk bonus alat profesi +30%)' : ''}\n+50 EXP`)
    }
    if (['leaderboardgold', 'rankkerja', 'workrank'].includes(command)) {
      const users = (global.db && global.db.data && global.db.data.users) || {}
      const rows = Object.entries(users).filter(([, x]) => x && !x.banned)
        .map(([jid, x]) => ({ name: x.name || jid.split('@')[0], val: Number(x.money || 0) }))
        .sort((a, b) => b.val - a.val).slice(0, 10)
      if (!rows.length) return m.reply('Belum ada pemain RPG yang terdaftar.')
      const medal = ['🥇', '🥈', '🥉']
      return m.reply(['🏆 *RANK KERJA — TOP GOLD*', '', ...rows.map((x, i) => `${medal[i] || (i + 1) + '.'} ${x.name} — ${fmt(x.val)} gold`)].join('\n'))
    }
    if (['atmallrpg', 'atmleaderboard'].includes(command)) {
      const users = (global.db && global.db.data && global.db.data.users) || {}
      const rows = Object.entries(users).filter(([, x]) => x && !x.banned)
        .map(([jid, x]) => ({ name: x.name || jid.split('@')[0], val: Number(x.money || 0) + Number(x.bank || 0) }))
        .sort((a, b) => b.val - a.val).slice(0, 10)
      if (!rows.length) return m.reply('Belum ada data bank pemain.')
      const medal = ['🥇', '🥈', '🥉']
      return m.reply(['🏦 *ATMALL LEADERBOARD* — bank terkaya (money + bank)', '', ...rows.map((x, i) => `${medal[i] || (i + 1) + '.'} ${x.name} — ${fmt(x.val)}`)].join('\n'))
    }
    return m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rpgcore',
  alias: ['panduanrpg', 'rpgtutor', 'tutorrpg', 'classrpg', 'kelas', 'jobrpg', 'setclass', 'belajarskill', 'learnskill', 'learnskillrpg', 'berkat', 'bless', 'blessrpg', 'energibar', 'staminabar', 'staminarpg', 'backpackrpg', 'inventoryrpg', 'invrpg', 'tasrpg', 'achievementrpg', 'achievements', 'trophies', 'claimdaily', 'dailyreward', 'loginreward', 'payday', 'salary', 'leaderboardgold', 'rankkerja', 'workrank', 'atmallrpg', 'atmleaderboard', 'pand', 'pnd', 'rpgt', 'ttr', 'clas', 'stcl', 'blj', 'lear', 'lrn', 'ble', 'ene', 'stam', 'spg', 'bac', 'nvn', 'achi', 'chv', 'tro', 'clai', 'dlyr', 'lg', 'ldr', 'rnkk', 'wrk', 'atma', 'atml'],
  category: 'rpg',
  description: 'RPG core: panduan, kelas, job, skill, bless, stamina, inventory, achievement, daily, payday, ranking',
  usage: '.panduan | .classrpg <knight/mage/archer> | .jobrpg list | .dailyreward',
}
handler.command = ['panduan', 'panduanrpg', 'rpgtutor', 'tutorrpg', 'class', 'classrpg', 'kelas', 'jobrpg', 'setclass', 'belajarskill', 'learnskill', 'learnskillrpg', 'berkat', 'bless', 'blessrpg', 'energibar', 'staminabar', 'staminarpg', 'backpackrpg', 'inventoryrpg', 'invrpg', 'tasrpg', 'achievementrpg', 'achievements', 'trophies', 'claimdaily', 'dailyreward', 'loginreward', 'payday', 'salary', 'leaderboardgold', 'rankkerja', 'workrank', 'atmallrpg', 'atmleaderboard', 'achi', 'atma', 'atml', 'bac', 'ble', 'blj', 'chv', 'clai', 'clas', 'dlyr', 'ene', 'ldr', 'lear', 'lg', 'lrn', 'nvn', 'pand', 'pnd', 'rnkk', 'rpgt', 'spg', 'stam', 'stcl', 'tro', 'ttr', 'wrk']
handler.help = ['panduan', 'classrpg', 'jobrpg', 'learnskill', 'bless', 'staminabar', 'inventoryrpg', 'achievementrpg', 'dailyreward', 'payday', 'workrank', 'atmallrpg']
handler.tags = ['rpg']
module.exports = handler