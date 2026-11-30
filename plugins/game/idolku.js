// Adaptasi Batch D Stage 2 dari xorizn-bot (ISC) untuk wabot-aq v2.7.0 (Baileys 7) - 2026-11-28.
// Sumber: src/engine/aurora/plugins/rpg/idolku.js (841 baris)
// Perubahan: engine aurora (database/levelHelper/contextHelper) tidak ada di target.
//   - koin sumber -> money target; exp -> user.exp; level -> user.level.
//   - stamina + progres idol disimpan di user.idol (field baru di rekor user target, bukan
//     user.rpg); stamina pulih pasif +1 per 3 menit (sumber tidak punya regen mandiri, hanya
//     event fanproject +10 dan .meditation yang tidak ada di target).
//   - Subcommand baru: .idolku istirahat (+30 stamina, cooldown 1 jam) sebagai pengganti
//     .meditation yang dirujuk sumber tapi tidak ada di target.
//   - Grup idol disimpan di global.db.data.idolGroups (bukan db.setting sumber).
//   - contextInfo channel sumber dibuang; pengiriman memakai m.reply target.
//   - Jeda 2 detik "sedang manggung/audisi" sumber dihapus (tidak perlu).
// Lisensi sumber ISC; file ini mengikuti lisensi repo target (GPL-3.0).
const TIERS = [
  { name: 'Trainee', min: 0, emoji: '🌱' },
  { name: 'Rookie Idol', min: 500, emoji: '🎤' },
  { name: 'Rising Star', min: 2000, emoji: '✨' },
  { name: 'Top Idol', min: 10000, emoji: '👑' },
  { name: 'Living Legend', min: 50000, emoji: '🌟' }
]
const STAGES = {
  school: { label: 'School Festival', emoji: '🏫', tierMin: 'Trainee', stamina: 15, fans: [30, 90], koin: [100, 300], exp: [20, 50], rareChance: 0.05 },
  mall: { label: 'Mall Event', emoji: '🏢', tierMin: 'Rookie Idol', stamina: 25, fans: [80, 180], koin: [250, 550], exp: [40, 80], rareChance: 0.08 },
  city: { label: 'City Festival', emoji: '🎪', tierMin: 'Rising Star', stamina: 35, fans: [180, 380], koin: [500, 1000], exp: [70, 130], rareChance: 0.12 },
  dome: { label: 'Dome Concert', emoji: '🏟', tierMin: 'Top Idol', stamina: 50, fans: [400, 800], koin: [1200, 2400], exp: [150, 260], rareChance: 0.16 },
  worldtour: { label: 'World Tour', emoji: '🌍', tierMin: 'Living Legend', stamina: 70, fans: [900, 1800], koin: [2800, 5200], exp: [300, 500], rareChance: 0.22 }
}
const STAGE_ORDER = ['school', 'mall', 'city', 'dome', 'worldtour']
const RANDOM_EVENTS = [
  { id: 'viral', label: '🎉 Viral', weight: 8, text: 'Konsermu viral di internet!', apply: (r) => { r.fansGain = Math.round(r.fansGain * 2.2) + 800 } },
  { id: 'sponsor', label: '💰 Sponsor', weight: 8, text: 'Sebuah perusahaan ingin bekerja sama.', apply: (r) => { r.koinGain += 3000 } },
  { id: 'sakit', label: '😷 Sakit', weight: 10, text: 'Suaramu sedang kurang fit.', apply: (r) => { r.fansGain = Math.round(r.fansGain * 0.8) } },
  { id: 'hujan', label: '🌧 Hujan', weight: 10, text: 'Penonton pulang lebih cepat.', apply: (r) => { r.fansGain = Math.round(r.fansGain * 0.6); r.koinGain = Math.round(r.koinGain * 0.6) } },
  { id: 'fanproject', label: '💖 Fan Project', weight: 8, text: 'Fans membuat project kejutan buat kamu!', apply: (r, user) => { r.fansGain += 500; user.idol.stamina = Math.min(100, user.idol.stamina + 10) } },
  { id: 'none', label: null, weight: 56, text: null, apply: () => {} }
]
const SONGS = {
  starlight: { name: 'Star Light', bonusPerStar: 4 },
  ainomelody: { name: 'Ai no Melody', bonusPerStar: 4 },
  dreamsky: { name: 'Dream Sky', bonusPerStar: 4 }
}
const COSTUMES = {
  school_uniform: { name: '🌸 School Uniform', price: 2000, bonusType: 'fans', bonusPercent: 10 },
  princess_dress: { name: '👑 Princess Dress', price: 8000, bonusType: 'performance', bonusPercent: 15 },
  galaxy_idol: { name: '✨ Galaxy Idol', price: 25000, bonusType: 'all', bonusPercent: 10 }
}
const OSHI_LIST = {
  ai: { name: 'Ai', buff: 'fans', percent: 8 },
  ruby: { name: 'Ruby', buff: 'exp', percent: 8 },
  kana: { name: 'Kana', buff: 'performance', percent: 8 },
  akane: { name: 'Akane', buff: 'showdown', percent: 8 }
}
const GACHA_COST = 5000
const GACHA_POOL = [
  { rarity: 'Common', chance: 45, reward: () => ({ type: 'koin', amount: 800, label: '800 Koin' }) },
  { rarity: 'Rare', chance: 30, reward: () => ({ type: 'costume', id: 'school_uniform', label: COSTUMES.school_uniform.name }) },
  { rarity: 'Epic', chance: 17, reward: () => ({ type: 'costume', id: 'princess_dress', label: COSTUMES.princess_dress.name }) },
  { rarity: 'Legendary', chance: 6, reward: () => ({ type: 'costume', id: 'galaxy_idol', label: COSTUMES.galaxy_idol.name }) },
  { rarity: 'Mythic', chance: 2, reward: () => ({ type: 'title', label: 'Legendary Performer (title)' }) }
]
const ACHIEVEMENTS = [
  { id: 'first_stage', label: '🎖 First Stage', desc: 'Main konser pertama.', cond: (u) => u.idol.totalStages >= 1, fans: 50, koin: 500 },
  { id: 'rising_idol', label: '🎖 Rising Idol', desc: '5.000 Fans.', cond: (u) => u.idol.fans >= 5000, fans: 200, koin: 1000 },
  { id: 'super_idol', label: '🎖 Super Idol', desc: '50.000 Fans.', cond: (u) => u.idol.fans >= 50000, fans: 1000, koin: 5000 },
  { id: 'performer', label: '🎖 Performer', desc: '100 kali konser.', cond: (u) => u.idol.totalStages >= 100, fans: 500, koin: 3000 },
  { id: 'champion', label: '🎖 Champion', desc: 'Menang showdown 50 kali.', cond: (u) => u.idol.showdownWins >= 50, fans: 800, koin: 4000 }
]
const DAILY_MISSION_POOL = [
  { id: 'stage3', label: 'Manggung 3 kali', type: 'stage', target: 3, rewardText: '500 Fans', apply: (u) => { u.idol.fans += 500 } },
  { id: 'showdown_win1', label: 'Menang showdown', type: 'showdown_win', target: 1, rewardText: '3000 Koin', apply: (u) => { u.money += 3000 } },
  { id: 'audition2', label: 'Audisi 2 kali', type: 'audition', target: 2, rewardText: '100 EXP', apply: null }
]
function getTier(fans) {
  let current = TIERS[0]
  for (const t of TIERS) if (fans >= t.min) current = t
  return current
}
function getTierIndex(tierName) { return TIERS.findIndex((t) => t.name === tierName) }
function getNextTier(fans) { return TIERS.find((t) => t.min > fans) || null }
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min }
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }
function ensureUser(jid) {
  const users = global.db.data.users
  if (!users[jid]) {
    users[jid] = { exp: 0, limit: 10, lastclaim: 0, registered: false, name: '', age: -1, regTime: -1, afk: -1, afkReason: '', banned: false, pc: 0, level: 0, role: 'Beginner', autolevelup: false, money: 0, healt: 100, potion: 0, diamond: 0, common: 0, uncommon: 0, mythic: 0, legendary: 0, pet: 0, sampah: 0, armor: 0, kucing: 0, kuda: 0, rubah: 0, anakkucing: 0, anakkuda: 0, anakrubah: 0, makananpet: 0, kucinglastclaim: 0, kudalastclaim: 0, rubahlastclaim: 0, lastadventure: 0, lastweekly: 0, lastmonthly: 0, warn: 0 }
  }
  return users[jid]
}
function ensureIdol(user) {
  if (!user.idol) user.idol = {}
  const idol = user.idol
  if (idol.fans === undefined) idol.fans = 0
  if (idol.loyalty === undefined) idol.loyalty = 50
  if (idol.stamina === undefined) idol.stamina = 100
  if (idol.staminaAt === undefined) idol.staminaAt = Date.now()
  if (!idol.songsOwned) idol.songsOwned = {}
  if (!idol.costumesOwned) idol.costumesOwned = []
  if (idol.costumeWorn === undefined) idol.costumeWorn = null
  if (idol.oshi === undefined) idol.oshi = null
  if (!idol.stats) idol.stats = { vocal: 0, dance: 0, performance: 0, charm: 0 }
  if (!idol.achievements) idol.achievements = []
  if (idol.totalStages === undefined) idol.totalStages = 0
  if (idol.showdownWins === undefined) idol.showdownWins = 0
  if (idol.showdownLosses === undefined) idol.showdownLosses = 0
  if (!idol.dailyMission) idol.dailyMission = null
  if (idol.groupName === undefined) idol.groupName = null
  if (idol.restAt === undefined) idol.restAt = 0
  // Regen pasif: +1 stamina per 3 menit sejak terakhir dihitung
  const gained = Math.floor((Date.now() - idol.staminaAt) / 180000)
  if (gained > 0) {
    idol.stamina = Math.min(100, idol.stamina + gained)
    idol.staminaAt = Date.now()
  }
  return user
}
function songBonusPercent(idol) {
  let best = 0
  for (const id in idol.songsOwned) {
    const stars = idol.songsOwned[id].stars || 1
    const bonus = stars * (SONGS[id] ? SONGS[id].bonusPerStar : 0)
    if (bonus > best) best = bonus
  }
  return best
}
function costumeBonus(idol, type) {
  if (!idol.costumeWorn) return 0
  const c = COSTUMES[idol.costumeWorn]
  if (!c) return 0
  if (c.bonusType === 'all' || c.bonusType === type) return c.bonusPercent
  return 0
}
function oshiBonus(idol, type) {
  if (!idol.oshi) return 0
  const o = OSHI_LIST[idol.oshi]
  if (!o) return 0
  return o.buff === type ? o.percent : 0
}
function applyLoyaltyMultiplier(value, loyalty) {
  const diff = (loyalty - 50) / 10
  return Math.round(value * (1 + diff * 0.02))
}
function rollRandomEvent() {
  const total = RANDOM_EVENTS.reduce((s, e) => s + e.weight, 0)
  let r = Math.random() * total
  for (const ev of RANDOM_EVENTS) {
    if (r < ev.weight) return ev
    r -= ev.weight
  }
  return RANDOM_EVENTS[RANDOM_EVENTS.length - 1]
}
function finalizeReward(user, rawFans, rawKoin, rawExp, activityType) {
  const idol = user.idol
  let fansGain = rawFans
  let koinGain = rawKoin
  let expGain = rawExp
  const bonusPct = songBonusPercent(idol) + costumeBonus(idol, 'fans') + oshiBonus(idol, 'fans')
  fansGain = Math.round(fansGain * (1 + bonusPct / 100))
  const expBonusPct = oshiBonus(idol, 'exp')
  expGain = Math.round(expGain * (1 + expBonusPct / 100))
  fansGain = applyLoyaltyMultiplier(fansGain, idol.loyalty)
  koinGain = applyLoyaltyMultiplier(koinGain, idol.loyalty)
  const result = { fansGain, koinGain, expGain, eventText: null }
  const ev = rollRandomEvent()
  if (ev.id !== 'none') {
    ev.apply(result, user)
    result.eventText = `${ev.label}\n${ev.text}`
  }
  if (activityType === 'stage') idol.stats.performance += 1
  if (activityType === 'audition') idol.stats.vocal += 1
  if (activityType === 'tv') idol.stats.charm += 1
  if (activityType === 'photo') idol.stats.dance += 1
  return result
}
function checkAchievements(user) {
  const idol = user.idol
  const unlocked = []
  for (const ach of ACHIEVEMENTS) {
    if (!idol.achievements.includes(ach.id) && ach.cond(user)) {
      idol.achievements.push(ach.id)
      idol.fans += ach.fans
      user.money += ach.koin
      unlocked.push(ach)
    }
  }
  return unlocked
}
function adjustLoyalty(idol, delta) { idol.loyalty = Math.max(0, Math.min(100, idol.loyalty + delta)) }
function ensureDailyMission(user) {
  const idol = user.idol
  const today = todayStr()
  if (!idol.dailyMission || idol.dailyMission.date !== today) {
    const pick = DAILY_MISSION_POOL[rand(0, DAILY_MISSION_POOL.length - 1)]
    idol.dailyMission = { date: today, id: pick.id, progress: 0, claimed: false }
  }
  return idol.dailyMission
}
function bumpMissionProgress(user, type) {
  const idol = user.idol
  const dm = ensureDailyMission(user)
  const def = DAILY_MISSION_POOL.find((m) => m.id === dm.id)
  if (def && def.type === type && !dm.claimed) dm.progress += 1
}
function achievementText(list) {
  if (!list.length) return ''
  return `\n\n🏅 *ACHIEVEMENT UNLOCK!*\n` + list.map((a) => `${a.label} — ${a.desc} (+${a.fans} fans, +${a.koin} koin)`).join('\n')
}
function getGroupStore() {
  if (!global.db.data.idolGroups) global.db.data.idolGroups = {}
  return global.db.data.idolGroups
}

let handler = async (m, { args, usedPrefix }) => {
  const user = ensureIdol(global.db.data.users[m.sender])
  const idol = user.idol
  const sub = ((args[0] || 'profile').toLowerCase())
  const prefix = usedPrefix || '.'
  switch (sub) {
    case 'profile':
    case 'p': {
      const tier = getTier(idol.fans)
      const next = getNextTier(idol.fans)
      let txt = `🎙️ *IDOL PROFILE*\n\n`
      txt += `╭┈┈⬡「 ${tier.emoji} *${tier.name.toUpperCase()}* 」\n`
      txt += `┃ 👤 ${user.name || m.pushName || 'Unknown'}\n`
      txt += `┃ 💫 Fans: *${idol.fans.toLocaleString()}*\n`
      txt += `┃ 💖 Loyalty: *${idol.loyalty}%*\n`
      txt += `┃ 📈 Level: *${user.level || 0}*\n`
      txt += `┃ ⚡ Stamina: *${idol.stamina}/100*\n`
      txt += `┃ 💰 Money: *Rp${(user.money || 0).toLocaleString('id-ID')}*\n`
      txt += `┃ 👗 Costume: *${idol.costumeWorn ? COSTUMES[idol.costumeWorn].name : '-'}*\n`
      txt += `┃ ⭐ Oshi: *${idol.oshi ? OSHI_LIST[idol.oshi].name : '-'}*\n`
      txt += `┃ 👥 Grup: *${idol.groupName || '-'}*\n`
      txt += `┃ 🎤 Vocal ${idol.stats.vocal} 💃 Dance ${idol.stats.dance} ✨ Perf ${idol.stats.performance} 😊 Charm ${idol.stats.charm}\n`
      if (next) txt += `┃ 🎯 Menuju ${next.emoji} ${next.name}: *${(next.min - idol.fans).toLocaleString()}* fans lagi\n`
      else txt += `┃ 🏆 Tier tertinggi tercapai!\n`
      txt += `╰┈┈┈┈┈┈┈┈⬡\n\n`
      txt += `> Ketik \`${prefix}idolku help\` buat lihat semua command!`
      return m.reply(txt)
    }
    case 'stage':
    case 'manggung': {
      const stageKey = (args[1] || 'school').toLowerCase()
      const stage = STAGES[stageKey]
      if (!stage) return m.reply(`❌ Lokasi gak ketemu. Pilihan: ${STAGE_ORDER.join(', ')}\n> Contoh: ${prefix}idolku stage mall`)
      const myTierIdx = getTierIndex(getTier(idol.fans).name)
      const reqTierIdx = getTierIndex(stage.tierMin)
      if (myTierIdx < reqTierIdx) return m.reply(`🔒 *TIER BELUM CUKUP*\n\n> ${stage.emoji} ${stage.label} butuh tier minimal *${stage.tierMin}*.\n> Tier kamu sekarang: *${getTier(idol.fans).name}*`)
      if (idol.stamina < stage.stamina) return m.reply(`⚡ *STAMINA HABIS*\n\n> Butuh ${stage.stamina} stamina buat manggung di ${stage.label}.\n> Stamina kamu: ${idol.stamina}\n> Istirahat dulu ya~ (\`${prefix}idolku istirahat\`)`)
      idol.stamina -= stage.stamina
      idol.staminaAt = Date.now()
      const result = finalizeReward(user, rand(...stage.fans), rand(...stage.koin), rand(...stage.exp), 'stage')
      idol.fans += result.fansGain
      idol.totalStages += 1
      if (result.fansGain > 0) adjustLoyalty(idol, 1)
      if (result.koinGain > 0) user.money += result.koinGain
      user.exp += result.expGain
      bumpMissionProgress(user, 'stage')
      const unlocked = checkAchievements(user)
      const lines = [
        'Wah, penonton hari ini rame banget! Terima kasih udah semangat~ ✨',
        'Panggung hari ini terasa spesial. Kalian yang bikin ini semua berarti!',
        'Fyuh, capek tapi puas! Ini semua berkat dukungan kalian~',
        'Sedikit demi sedikit, kita naik panggung yang lebih besar ya!'
      ]
      const quote = lines[rand(0, lines.length - 1)]
      let txt = `${stage.emoji} *${stage.label.toUpperCase()} SELESAI*\n\n`
      txt += `╭┈┈⬡「 💫 *HASIL* 」\n`
      txt += `┃ 💫 Fans: *+${result.fansGain}*\n`
      txt += `┃ 💰 Money: *+${result.koinGain}*\n`
      txt += `┃ 🚄 Exp: *+${result.expGain}*\n`
      txt += `┃ ⚡ Stamina: *-${stage.stamina}*\n`
      txt += `╰┈┈┈┈┈┈┈┈⬡`
      if (result.eventText) txt += `\n\n📰 *IDOL NEWS*\n${result.eventText}`
      txt += `\n\n💬 _"${quote}"_`
      txt += achievementText(unlocked)
      return m.reply(txt)
    }
    case 'audition':
    case 'audisi': {
      const staminaCost = 40
      if (idol.stamina < staminaCost) return m.reply(`⚡ *STAMINA HABIS*\n\n> Butuh ${staminaCost} stamina buat audisi.\n> Stamina kamu: ${idol.stamina}\n> Istirahat dulu ya~ (\`${prefix}idolku istirahat\`)`)
      idol.stamina -= staminaCost
      idol.staminaAt = Date.now()
      const roll = Math.random() * 100
      let tag, rawFans, rawKoin, rawExp
      if (roll <= 10) { tag = 'jackpot'; rawFans = rand(300, 700); rawKoin = rand(1000, 2500); rawExp = rand(100, 250) }
      else if (roll <= 60) { tag = 'pass'; rawFans = rand(100, 250); rawKoin = rand(300, 900); rawExp = rand(50, 130) }
      else { tag = 'fail'; rawFans = rand(0, 20); rawKoin = 0; rawExp = rand(10, 30) }
      const result = finalizeReward(user, rawFans, rawKoin, rawExp, 'audition')
      idol.fans += result.fansGain
      if (result.koinGain > 0) user.money += result.koinGain
      user.exp += result.expGain
      bumpMissionProgress(user, 'audition')
      const unlocked = checkAchievements(user)
      const messages = {
        jackpot: '🌟 *TALENT SCOUT TERKESAN!* Ini kesempatan besar buat kamu!',
        pass: '✅ *LOLOS AUDISI!* Kerja bagus, terus berkembang ya~',
        fail: '😢 Belum rezeki kali ini... tapi jangan menyerah, coba lagi lain waktu!'
      }
      let txt = `🎬 *AUDISI SELESAI*\n\n${messages[tag]}\n\n`
      txt += `╭┈┈⬡「 💫 *HASIL* 」\n`
      txt += `┃ 💫 Fans: *+${result.fansGain}*\n`
      txt += `┃ 💰 Koin: *+${result.koinGain}*\n`
      txt += `┃ 🚄 Exp: *+${result.expGain}*\n`
      txt += `┃ ⚡ Stamina: *-${staminaCost}*\n`
      txt += `╰┈┈┈┈┈┈┈┈⬡`
      if (result.eventText) txt += `\n\n📰 *IDOL NEWS*\n${result.eventText}`
      txt += achievementText(unlocked)
      return m.reply(txt)
    }
    case 'tv': {
      const staminaCost = 20
      if (idol.stamina < staminaCost) return m.reply(`⚡ Butuh ${staminaCost} stamina buat syuting TV. Stamina kamu: ${idol.stamina}`)
      idol.stamina -= staminaCost
      idol.staminaAt = Date.now()
      const shows = ['Talk Show', 'Variety Show', 'Music Show', 'Radio']
      const show = shows[rand(0, shows.length - 1)]
      const result = finalizeReward(user, rand(60, 250), rand(150, 500), rand(30, 70), 'tv')
      idol.fans += result.fansGain
      if (result.koinGain > 0) user.money += result.koinGain
      user.exp += result.expGain
      const unlocked = checkAchievements(user)
      let txt = `📺 *TAMPIL DI ${show.toUpperCase()}*\n\n`
      txt += `┃ 💫 Fans: *+${result.fansGain}*\n┃ 💰 Money: *+${result.koinGain}*\n┃ 🚄 Exp: *+${result.expGain}*\n┃ ⚡ Stamina: *-${staminaCost}*`
      if (result.eventText) txt += `\n\n📰 *IDOL NEWS*\n${result.eventText}`
      txt += achievementText(unlocked)
      return m.reply(txt)
    }
    case 'photo':
    case 'photoshoot': {
      const staminaCost = 15
      if (idol.stamina < staminaCost) return m.reply(`⚡ Butuh ${staminaCost} stamina buat photoshoot. Stamina kamu: ${idol.stamina}`)
      idol.stamina -= staminaCost
      idol.staminaAt = Date.now()
      const roll = Math.random() * 100
      let rawFans, tag
      if (roll <= 15) { tag = 'trending'; rawFans = rand(300, 500) }
      else if (roll <= 75) { tag = 'normal'; rawFans = rand(50, 110) }
      else { tag = 'gagal'; rawFans = 0 }
      const result = finalizeReward(user, rawFans, 0, 0, 'photo')
      idol.fans += result.fansGain
      const unlocked = checkAchievements(user)
      const msgs = {
        trending: '📸 *TRENDING!* Foto kamu rame dibagikan!',
        normal: '😊 Hasil fotonya bagus, fans suka~',
        gagal: '😅 Hasilnya kurang oke kali ini... tenang, gapapa!'
      }
      let txt = `📷 *PHOTOSHOOT*\n\n${msgs[tag]}\n\n┃ 💫 Fans: *+${result.fansGain}*\n┃ ⚡ Stamina: *-${staminaCost}*`
      if (result.eventText) txt += `\n\n📰 *IDOL NEWS*\n${result.eventText}`
      txt += achievementText(unlocked)
      return m.reply(txt)
    }
    case 'istirahat':
    case 'rest': {
      const left = (idol.restAt || 0) + 3600e3 - Date.now()
      if (left > 0) {
        const mm = Math.ceil(left / 60000)
        return m.reply(`😴 Kamu baru saja istirahat. Coba lagi dalam ${mm} menit.\n(Stamina juga pulih sendiri +1 per 3 menit.)`)
      }
      idol.restAt = Date.now()
      idol.stamina = Math.min(100, idol.stamina + 30)
      idol.staminaAt = Date.now()
      return m.reply(`😴 *ISTIRAHAT SELESAI*\n\n⚡ Stamina: *${idol.stamina}/100* (+30)`)
    }
    case 'rank':
    case 'tier': {
      let txt = `🏆 *TIER IDOL*\n\n`
      const myFans = idol.fans
      for (const t of TIERS) {
        const mark = getTier(myFans).name === t.name ? '👉' : '  '
        txt += `${mark} ${t.emoji} *${t.name}* — min ${t.min.toLocaleString()} fans\n`
      }
      txt += `\n🎪 *LOKASI CONCERT*\n`
      for (const key of STAGE_ORDER) {
        const s = STAGES[key]
        txt += `${s.emoji} ${s.label} — min tier ${s.tierMin}, ${s.stamina} stamina (\`${prefix}idolku stage ${key}\`)\n`
      }
      return m.reply(txt)
    }
    case 'showdown':
    case 'battle': {
      const target = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender)
      if (!target) return m.reply(`❌ Tag/reply idol lain buat showdown!\n> Contoh: ${prefix}idolku showdown @user`)
      if (target === m.sender) return m.reply('❌ Gak bisa showdown lawan diri sendiri~')
      const rival = ensureIdol(ensureUser(target))
      const rIdol = rival.idol
      const myScore = idol.fans + (user.level || 0) * 50 +
        (idol.stats.vocal + idol.stats.dance + idol.stats.performance + idol.stats.charm) * 15 +
        idol.fans * (oshiBonus(idol, 'showdown') / 100) + Math.random() * 200
      const rivalScore = rIdol.fans + (rival.level || 0) * 50 +
        (rIdol.stats.vocal + rIdol.stats.dance + rIdol.stats.performance + rIdol.stats.charm) * 15 +
        rIdol.fans * (oshiBonus(rIdol, 'showdown') / 100) + Math.random() * 200
      const won = myScore > rivalScore
      const bonusFans = won ? rand(30, 90) : rand(0, 15)
      idol.fans += bonusFans
      if (won) { idol.showdownWins += 1; adjustLoyalty(idol, 2) } else { idol.showdownLosses += 1; adjustLoyalty(idol, -3) }
      bumpMissionProgress(user, won ? 'showdown_win' : 'showdown_loss')
      const unlocked = checkAchievements(user)
      let txt = `🎭 *IDOL SHOWDOWN*\n\n`
      txt += `${user.name || 'Kamu'} 🎤 ${idol.stats.vocal}/💃${idol.stats.dance}/✨${idol.stats.performance}/😊${idol.stats.charm}\n`
      txt += `vs\n`
      txt += `${rival.name || 'Rival'} 🎤 ${rIdol.stats.vocal}/💃${rIdol.stats.dance}/✨${rIdol.stats.performance}/😊${rIdol.stats.charm}\n\n`
      txt += won
        ? `🎉 *KAMU MENANG!* Penonton lebih memilih kamu malam ini.\n💫 Fans: *+${bonusFans}*\n💖 Loyalty +2`
        : `😢 Rival lebih memukau kali ini.\n💫 Fans: *+${bonusFans}* (partisipasi)\n💔 Loyalty -3`
      txt += achievementText(unlocked)
      return m.reply(txt)
    }

    case 'song': {
      const action = (args[1] || 'list').toLowerCase()
      if (action === 'list') {
        let txt = `🎵 *KOLEKSI LAGU*\n\n`
        for (const id in SONGS) {
          const owned = idol.songsOwned[id]
          const stars = owned ? '★'.repeat(owned.stars) + '☆'.repeat(5 - owned.stars) : 'belum dimiliki'
          txt += `• *${SONGS[id].name}* — ${owned ? `${stars} (bonus +${owned.stars * SONGS[id].bonusPerStar}% fans)` : stars}\n`
        }
        txt += `\n> ${prefix}idolku song learn <nama> — pelajari lagu baru (gratis, 1x)\n> ${prefix}idolku song practice <nama> — naikkan popularitas (butuh 10 stamina)`
        return m.reply(txt)
      }
      if (action === 'learn' || action === 'practice') {
        const nameArg = (args.slice(2).join(' ') || '').toLowerCase().replace(/\s+/g, '')
        const songId = Object.keys(SONGS).find((id) => id === nameArg || SONGS[id].name.toLowerCase().replace(/\s+/g, '') === nameArg)
        if (!songId) return m.reply(`❌ Lagu gak ketemu. Pilihan: ${Object.values(SONGS).map((s) => s.name).join(', ')}`)
        if (action === 'learn') {
          if (idol.songsOwned[songId]) return m.reply('❌ Lagu ini udah kamu pelajari~')
          idol.songsOwned[songId] = { stars: 1 }
          return m.reply(`✅ Kamu mempelajari *${SONGS[songId].name}*! (★☆☆☆☆)~ ✨`)
        }
        if (!idol.songsOwned[songId]) return m.reply('❌ Kamu belum mempelajari lagu ini. Pakai `song learn` dulu~')
        if (idol.stamina < 10) return m.reply('⚡ Stamina gak cukup buat latihan (butuh 10).')
        if (idol.songsOwned[songId].stars >= 5) return m.reply('✨ Popularitas lagu ini udah maksimal!')
        idol.stamina -= 10
        idol.staminaAt = Date.now()
        idol.songsOwned[songId].stars += 1
        return m.reply(`🎶 Popularitas *${SONGS[songId].name}* naik jadi ★${idol.songsOwned[songId].stars}☆${5 - idol.songsOwned[songId].stars}!`)
      }
      return m.reply(`> ${prefix}idolku song list/learn/practice`)
    }
    case 'shop':
    case 'idolshop': {
      let txt = `🛍 *IDOL SHOP*\n\n`
      for (const id in COSTUMES) {
        const c = COSTUMES[id]
        const owned = idol.costumesOwned.includes(id) ? ' ✅ dimiliki' : ''
        txt += `${c.name} — ${c.price.toLocaleString()} koin (bonus ${c.bonusType} +${c.bonusPercent}%)${owned}\n`
      }
      txt += `\n> ${prefix}idolku buy <nama> — beli kostum\n> ${prefix}idolku wear <nama> — pakai kostum`
      return m.reply(txt)
    }
    case 'buy': {
      const nameArg = (args.slice(1).join(' ') || '').toLowerCase().replace(/\s+/g, '')
      const costumeId = Object.keys(COSTUMES).find((id) => id === nameArg || COSTUMES[id].name.toLowerCase().replace(/[^a-z]/g, '').includes(nameArg.replace(/[^a-z]/g, '')))
      if (!costumeId) return m.reply(`❌ Kostum gak ketemu. Cek \`${prefix}idolku shop\``)
      if (idol.costumesOwned.includes(costumeId)) return m.reply('❌ Kostum ini udah kamu punya~')
      const c = COSTUMES[costumeId]
      if ((user.money || 0) < c.price) return m.reply(`❌ Money kurang. Butuh ${c.price.toLocaleString()}, kamu punya ${(user.money || 0).toLocaleString()}~`)
      user.money -= c.price
      idol.costumesOwned.push(costumeId)
      return m.reply(`✅ Berhasil beli *${c.name}*! Pakai dengan \`${prefix}idolku wear ${costumeId}\``)
    }
    case 'wear': {
      const nameArg = (args.slice(1).join(' ') || '').toLowerCase().replace(/\s+/g, '')
      if (!nameArg) return m.reply(`> ${prefix}idolku wear <nama kostum>`)
      const costumeId = Object.keys(COSTUMES).find((id) => id === nameArg || COSTUMES[id].name.toLowerCase().replace(/[^a-z]/g, '').includes(nameArg.replace(/[^a-z]/g, '')))
      if (!costumeId || !idol.costumesOwned.includes(costumeId)) return m.reply('❌ Kamu belum punya kostum itu~')
      idol.costumeWorn = costumeId
      return m.reply(`👗 Sekarang kamu memakai *${COSTUMES[costumeId].name}*!`)
    }
    case 'oshi': {
      const nameArg = (args[1] || '').toLowerCase()
      if (!nameArg) {
        let txt = `⭐ *OSHI SYSTEM*\n\n`
        for (const id in OSHI_LIST) {
          const o = OSHI_LIST[id]
          txt += `${idol.oshi === id ? '👉' : '  '} *${o.name}* — bonus ${o.buff} +${o.percent}%\n`
        }
        txt += `\n> ${prefix}idolku oshi <nama> — pilih oshi`
        return m.reply(txt)
      }
      if (!OSHI_LIST[nameArg]) return m.reply(`❌ Oshi gak ketemu. Pilihan: ${Object.keys(OSHI_LIST).join(', ')}`)
      idol.oshi = nameArg
      return m.reply(`⭐ Oshi kamu sekarang: *${OSHI_LIST[nameArg].name}* (bonus ${OSHI_LIST[nameArg].buff} +${OSHI_LIST[nameArg].percent}%)`)
    }
    case 'gacha': {
      if ((user.money || 0) < GACHA_COST) return m.reply(`❌ Money kurang. Gacha butuh ${GACHA_COST.toLocaleString()} money~`)
      user.money -= GACHA_COST
      const roll = Math.random() * 100
      let acc = 0, picked = GACHA_POOL[0]
      for (const p of GACHA_POOL) { acc += p.chance; if (roll <= acc) { picked = p; break } }
      const reward = picked.reward()
      let rewardText = ''
      if (reward.type === 'koin') { user.money += reward.amount; rewardText = `+${reward.amount} money` }
      else if (reward.type === 'costume') {
        if (!idol.costumesOwned.includes(reward.id)) idol.costumesOwned.push(reward.id)
        rewardText = reward.label
      } else { rewardText = reward.label }
      const stars = { Common: '⭐', Rare: '⭐⭐', Epic: '⭐⭐⭐', Legendary: '⭐⭐⭐⭐', Mythic: '⭐⭐⭐⭐⭐' }[picked.rarity]
      return m.reply(`🎰 *IDOL GACHA*\n\n${stars} *${picked.rarity}*\n🎁 ${rewardText}`)
    }
    case 'mission': {
      const dm = ensureDailyMission(user)
      const def = DAILY_MISSION_POOL.find((m2) => m2.id === dm.id)
      if (args[1] === 'claim') {
        if (dm.claimed) return m.reply('❌ Misi hari ini udah diklaim~')
        if (dm.progress < def.target) return m.reply(`❌ Belum selesai (${dm.progress}/${def.target})~`)
        if (def.apply) def.apply(user)
        if (def.id === 'audition2') user.exp += 100
        dm.claimed = true
        return m.reply(`🎉 Misi selesai! Reward: ${def.rewardText}`)
      }
      let txt = `📅 *DAILY MISSION*\n\n🎯 ${def.label}\n📊 Progress: ${dm.progress}/${def.target}\n🎁 Reward: ${def.rewardText}\n`
      txt += dm.claimed ? '\n✅ Sudah diklaim.' : `\n> Ketik \`${prefix}idolku mission claim\` kalau udah selesai.`
      return m.reply(txt)
    }
    case 'achievement':
    case 'achv': {
      let txt = `🏅 *ACHIEVEMENT*\n\n`
      for (const a of ACHIEVEMENTS) {
        const done = idol.achievements.includes(a.id)
        txt += `${done ? '✅' : '⬜'} *${a.label}* — ${a.desc}\n`
      }
      return m.reply(txt)
    }
    case 'group': {
      const groupAction = (args[1] || '').toLowerCase()
      const store = getGroupStore()
      if (groupAction === 'create') {
        const groupName = args.slice(2).join(' ')
        if (!groupName) return m.reply(`> ${prefix}idolku group create <nama grup>`)
        if (idol.groupName) return m.reply('❌ Kamu udah tergabung di grup lain. Keluar dulu~')
        if (store[groupName]) return m.reply('❌ Nama grup udah dipakai~')
        store[groupName] = { leader: m.sender, members: [m.sender], createdAt: Date.now() }
        idol.groupName = groupName
        return m.reply(`✅ Grup *${groupName}* berhasil dibuat! Kamu jadi leader~ ✨`)
      }
      if (groupAction === 'invite') {
        const target = m.mentionedJid && m.mentionedJid[0]
        if (!target) return m.reply(`> ${prefix}idolku group invite @user`)
        if (!idol.groupName || !store[idol.groupName]) return m.reply('❌ Kamu belum punya grup~')
        const g = store[idol.groupName]
        if (g.leader !== m.sender) return m.reply('❌ Cuma leader yang bisa invite~')
        if (g.members.length >= 4) return m.reply('❌ Grup udah penuh (maks 4 orang)~')
        if (g.members.includes(target)) return m.reply('❌ Orang ini udah jadi member~')
        const targetUser = ensureIdol(ensureUser(target))
        if (targetUser.idol.groupName) return m.reply('❌ Orang ini udah punya grup lain~')
        g.members.push(target)
        targetUser.idol.groupName = idol.groupName
        return m.reply(`✅ Berhasil invite ke grup *${idol.groupName}*~ ✨`)
      }
      if (groupAction === 'leave') {
        if (!idol.groupName || !store[idol.groupName]) return m.reply('❌ Kamu gak tergabung di grup manapun~')
        const g = store[idol.groupName]
        g.members = g.members.filter((id) => id !== m.sender)
        if (g.leader === m.sender) {
          if (g.members.length > 0) g.leader = g.members[0]
          else delete store[idol.groupName]
        }
        idol.groupName = null
        return m.reply('✅ Kamu keluar dari grup~ ✨')
      }
      if (!idol.groupName || !store[idol.groupName]) {
        return m.reply(`👥 Kamu belum punya grup.\n\n> ${prefix}idolku group create <nama>\n> ${prefix}idolku group invite @user\n> ${prefix}idolku group leave`)
      }
      const g = store[idol.groupName]
      let totalFans = 0
      for (const memberId of g.members) {
        const mu = ensureIdol(ensureUser(memberId))
        totalFans += mu.idol.fans
      }
      let txt = `👥 *GRUP: ${idol.groupName}*\n\n`
      txt += `👑 Leader: @${g.leader.split('@')[0]}\n`
      txt += `👤 Member (${g.members.length}/4): ${g.members.map((id) => '@' + id.split('@')[0]).join(', ')}\n`
      txt += `💫 Total Fans Grup: *${totalFans.toLocaleString()}*`
      return m.reply(txt, m.chat, { mentions: [g.leader, ...g.members] })
    }
    case 'top':
    case 'idoltop': {
      const ranked = Object.entries(global.db.data.users || {})
        .map(([jid, u]) => ({ jid, u }))
        .filter((e) => e.u.idol && e.u.idol.fans)
        .sort((a, b) => b.u.idol.fans - a.u.idol.fans)
        .slice(0, 10)
      if (!ranked.length) return m.reply('Belum ada data ranking.')
      let txt = `🏆 *TOP IDOL*\n\n`
      ranked.forEach((e, i) => {
        txt += `${i + 1}. ${e.u.name || e.jid.split('@')[0]} — ${e.u.idol.fans.toLocaleString()} fans\n`
      })
      return m.reply(txt)
    }
    case 'help':
    default: {
      let txt = `🎤 *IDOLKU — KARIR IDOL*\n\n`
      txt += `╭┈┈⬡「 📋 *COMMAND* 」\n`
      txt += `┃ ${prefix}idolku profile — cek profil idol\n`
      txt += `┃ ${prefix}idolku stage <lokasi> — manggung (school/mall/city/dome/worldtour)\n`
      txt += `┃ ${prefix}idolku audition — audisi high risk high reward\n`
      txt += `┃ ${prefix}idolku tv — syuting acara TV\n`
      txt += `┃ ${prefix}idolku photo — photoshoot\n`
      txt += `┃ ${prefix}idolku istirahat — pulihkan 30 stamina (1 jam sekali)\n`
      txt += `┃ ${prefix}idolku rank — lihat tier & lokasi concert\n`
      txt += `┃ ${prefix}idolku showdown @user — battle rival idol\n`
      txt += `┃ ${prefix}idolku song list/learn/practice — koleksi lagu\n`
      txt += `┃ ${prefix}idolku shop — lihat toko kostum\n`
      txt += `┃ ${prefix}idolku buy/wear <kostum> — beli/pakai kostum\n`
      txt += `┃ ${prefix}idolku oshi <nama> — pilih oshi favorit\n`
      txt += `┃ ${prefix}idolku gacha — gacha item (5000 money)\n`
      txt += `┃ ${prefix}idolku mission — daily mission\n`
      txt += `┃ ${prefix}idolku achievement — daftar achievement\n`
      txt += `┃ ${prefix}idolku group create/invite/leave — idol group\n`
      txt += `┃ ${prefix}idolku top — ranking global\n`
      txt += `╰┈┈┈┈┈┈┈┈⬡\n\n`
      txt += `> Stamina pulih sendiri +1 per 3 menit.`
      return m.reply(txt)
    }
  }
}
handler.help = ['idolku']
handler.tags = ['game']
handler.command = /^(idolku|karirai|oshi|panggung|ka|pan)$/i
module.exports = handler
