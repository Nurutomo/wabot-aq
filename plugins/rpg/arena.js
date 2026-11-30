// Migrated from plugins-foreign/rara-rewrite/rara-gameA-arena.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameA-arena.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameA-arena.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI-Multi-Device, PROPRIETARY — referensi saja):
//  klaster 896 arenapvp, 897 quizarena, 905 bossraid, 788 weeklyboss, 808 tournament,
//  803 guildwar, 913 guildrpg, 793 dicebattle, 785 cockfight, 900 horserace.
// Ditulis ulang dari nol untuk wabot-aq; state di u.rpg + Map in-memory per proses.
// Alias bentrok dgn target-commands.txt di-DROP: arena, boss, raid, turnamen, guild,
// guildwar, cockfight, sabung. Kuis/duel dijawab lewat command eksplisit
// (.kuisarena jawab <x>) — TANPA hook global before/answerHandler.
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
  if (!r.stats) r.stats = {}
  if (r.arenaPts == null) r.arenaPts = 0
  if (r.tourneyPts == null) r.tourneyPts = 0
  if (r.dead == null) r.dead = false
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
const lvl = (u) => Number(u.level || 0)
const CDS = new Map()
function cdLeft(key, ms) {
  const t = CDS.get(key) || 0
  if (Date.now() < t) return Math.ceil((t - Date.now()) / 1000)
  CDS.set(key, Date.now() + ms)
  return 0
}
const fmtDur = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return h ? `${h}j ${m}m` : m ? `${m}m ${ss}d` : `${ss}d` }
const powerOf = (u, r) => 10 + lvl(u) * 2 + (r.upg?.weapon || 0) * 3 + (r.skills?.length || 0) * 2
const ARENA_RANKS = [[0, 'Bronze'], [500, 'Silver'], [1000, 'Gold'], [2500, 'Platinum'], [5000, 'Diamond'], [10000, 'Master']]
const rankOf = (pts) => { let name = 'Bronze'; for (const [t, n] of ARENA_RANKS) if (pts >= t) name = n; return name }
const AI_FIGHTERS = ['Ksatria Bayangan', 'Penyihir Kelam', 'Pemburu Liar', 'Golem Batu', 'Duelist Misterius', 'Samurai Tanpa Nama']
const QUIZ = [
  { q: 'Ibukota Indonesia?', a: 'jakarta', opts: ['Jakarta', 'Bandung', 'Surabaya', 'Medan'] },
  { q: '2 + 3 x 4 = ?', a: '14', opts: ['14', '20', '12', '24'] },
  { q: 'Planet terdekat dari Matahari?', a: 'merkurius', opts: ['Merkurius', 'Venus', 'Mars', 'Bumi'] },
  { q: 'Bahasa resmi Brasil?', a: 'portugis', opts: ['Portugis', 'Spanyol', 'Prancis', 'Inggris'] },
  { q: 'Hewan tercepat di darat?', a: 'cheetah', opts: ['Cheetah', 'Kuda', 'Singa', 'Rusa'] },
  { q: 'Berapa sisi segitiga?', a: '3', opts: ['3', '4', '5', '6'] },
  { q: 'Sungai terpanjang di dunia?', a: 'nil', opts: ['Nil', 'Amazon', 'Kapuas', 'Musi'] },
  { q: 'Lambang kimia emas?', a: 'au', opts: ['Au', 'Ag', 'Fe', 'Em'] },
  { q: 'Siapa penulis Harry Potter?', a: 'j.k. rowling', opts: ['J.K. Rowling', 'Tolkien', 'Roald Dahl', 'Enid Blyton'] },
  { q: 'Gunung tertinggi di Indonesia?', a: 'jaya wijaya', opts: ['Jaya Wijaya', 'Semeru', 'Rinjani', 'Kerinci'] },
  { q: '1 kg = berapa gram?', a: '1000', opts: ['1000', '100', '10', '500'] },
  { q: 'Warna hasil campur biru + kuning?', a: 'hijau', opts: ['Hijau', 'Ungu', 'Oranye', 'Cokelat'] },
  { q: 'Benua terbesar di dunia?', a: 'asia', opts: ['Asia', 'Afrika', 'Eropa', 'Amerika'] },
  { q: 'Alat musik tradisional Jawa Barat?', a: 'angklung', opts: ['Angklung', 'Gamelan', 'Sasando', 'Kolintang'] },
  { q: 'Berapa jam dalam 2 hari?', a: '48', opts: ['48', '24', '72', '36'] },
  { q: 'Ibukota Jepang?', a: 'tokyo', opts: ['Tokyo', 'Osaka', 'Kyoto', 'Nagoya'] },
]
const QUIZ_SESS = new Map() // chat -> {q, wave, score, mode, players}
const GUILDS = new Map() // id -> {id,name,members:[],treasury,createdBy}
const GROUP_GUILDS = new Map() // chat -> {name,members:[],treasury,war:null|{enemy,score,enemyScore,until}}
let GUILD_SEQ = 1
const WEEKLY_BOSSES = [
  { name: 'Demon Lord', emoji: '😈', hp: 10000 }, { name: 'Ancient Dragon', emoji: '🐉', hp: 12000 },
  { name: 'Kraken King', emoji: '🦑', hp: 9000 }, { name: 'Phoenix Overlord', emoji: '🔥', hp: 11000 },
  { name: 'Death Emperor', emoji: '💀', hp: 13000 },
]
let WBOSS = null
function weekNo() { const d = new Date(); const onejan = new Date(d.getFullYear(), 0, 1); return Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7) }
function getWBoss() {
  const w = weekNo()
  if (!WBOSS || WBOSS.week !== w) {
    const b = pick(WEEKLY_BOSSES)
    WBOSS = { week: w, name: b.name, emoji: b.emoji, hp: b.hp, maxHp: b.hp, dead: false }
  }
  return WBOSS
}
const HORSES = [
  { no: 1, name: 'Thunder Bolt', odds: 2.2 }, { no: 2, name: 'Shadow Runner', odds: 3.1 },
  { no: 3, name: 'Golden Blade', odds: 2.8 }, { no: 4, name: 'Red Comet', odds: 4.0 },
  { no: 5, name: 'Phantom Wind', odds: 3.5 },
]
function quizText(q, wave) {
  return [`🧠 *KUIS ARENA* — Wave ${wave}`, '', `❓ ${q.q}`, ...q.opts.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`), '', `Jawab: .kuisarena jawab <huruf/jawaban>`].join('\n')
}

async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'are': 'arenapvp', 'aren': 'arenakuis', 'blp': 'balapkuda', 'bos': 'bossraid', 'bs': 'bossraidweekly', 'clnr': 'clanrpg', 'dcb': 'dicebattle', 'dcd': 'diceduel', 'dcf': 'dicefight', 'ddb': 'dadubattle', 'gui': 'guildgrup', 'guil': 'guildrpg', 'hors': 'horserace', 'kui': 'kuisarena', 'pera': 'peranggrup', 'pv': 'pvparena', 'qui': 'quizarena', 'rai': 'raidboss2', 'rpg': 'rpgtournament', 'sab': 'sabungayam', 'tou': 'tournament', 'wee': 'weeklyboss', 'week': 'weeklytourn' };
  command = _ALIASMAP[command] || command;
  const p = usedPrefix || '.'
  const arg = (text || '').trim()
  const args = arg.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const u = userOf(m)
  const r = rpgOf(u)
  try {
    if (['arenapvp', 'pvparena'].includes(command)) {
      if (sub === 'rank') {
        const users = (global.db && global.db.data && global.db.data.users) || {}
        const rows = Object.entries(users).filter(([, x]) => x && x.rpg && (x.rpg.arenaPts || 0) > 0)
          .map(([jid, x]) => ({ name: x.name || jid.split('@')[0], pts: x.rpg.arenaPts }))
          .sort((a, b) => b.pts - a.pts).slice(0, 10)
        const lines = [`⚔️ *RANK ARENA* — kamu: ${rankOf(r.arenaPts)} (${r.arenaPts} pts)`, '']
        if (!rows.length) lines.push('Belum ada yang bertarung. Jadilah yang pertama!')
        else rows.forEach((x, i) => lines.push(`${i + 1}. ${x.name} — ${x.pts} pts (${rankOf(x.pts)})`))
        return m.reply(lines.join('\n'))
      }
      if (r.energy < 5) return m.reply(`Energi kurang! Butuh 5 energi. Energy: ${r.energy}/${r.maxEnergy}`)
      const left = cdLeft('arena:' + sidOf(m), 30 * 1000)
      if (left) return m.reply(`Cooldown arena tersisa ${fmtDur(left)}.`)
      r.energy -= 5
      const foe = pick(AI_FIGHTERS)
      const myPow = powerOf(u, r) + rnd(0, 10)
      const foePow = rnd(8, 10 + lvl(u) * 2 + 12)
      const win = myPow >= foePow
      if (win) {
        const gold = rnd(200, 600)
        r.arenaPts += 25; r.tourneyPts += 25; r.stats.arenaWin = (r.stats.arenaWin || 0) + 1
        addMoney(u, gold); addExp(u, 60)
        return m.reply(`⚔️ *ARENA PvP*\nKamu (${myPow}) vs ${foe} (${foePow})\n\n🏆 MENANG! +25 pts arena, +${fmt(gold)} gold, +60 EXP\nRank: ${rankOf(r.arenaPts)} (${r.arenaPts} pts)`)
      }
      r.arenaPts = Math.max(0, r.arenaPts - 10)
      return m.reply(`⚔️ *ARENA PvP*\nKamu (${myPow}) vs ${foe} (${foePow})\n\n💀 KALAH! -10 pts arena. Latih lagi dan coba lagi.`)
    }
    if (['arenakuis', 'kuisarena', 'quizarena'].includes(command)) {
      if (sub === 'stop') { QUIZ_SESS.delete(m.chat); return m.reply('Kuis arena dihentikan.') }
      if (sub === 'rank' || sub === 'top') {
        const users = (global.db && global.db.data && global.db.data.users) || {}
        const rows = Object.entries(users).filter(([, x]) => x && x.rpg && (x.rpg.quizPts || 0) > 0)
          .map(([jid, x]) => ({ name: x.name || jid.split('@')[0], pts: x.rpg.quizPts }))
          .sort((a, b) => b.pts - a.pts).slice(0, 10)
        return m.reply(['🧠 *RANK KUIS ARENA*', '', ...(rows.length ? rows.map((x, i) => `${i + 1}. ${x.name} — ${x.pts} pts`) : ['Belum ada skor.'])].join('\n'))
      }
      if (sub === 'stat' || sub === 'status') {
        const s = QUIZ_SESS.get(m.chat)
        return m.reply(`🧠 *STAT KUIS*\nSkor total: ${r.quizPts || 0} pts\nWave terbaik: ${r.quizBest || 0}\nSesi aktif di chat ini: ${s ? 'Wave ' + s.wave + ' (skor ' + s.score + ')' : 'tidak ada'}`)
      }
      if (sub === 'pvp' || sub === 'duel') {
        const tj = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender)
        if (!tj) return m.reply(`Tantang siapa? Contoh: ${p}kuisarena pvp @user`)
        const q = pick(QUIZ)
        QUIZ_SESS.set(m.chat, { q, wave: 1, score: 0, mode: 'pvp', players: [sidOf(m), tj], turn: sidOf(m) })
        return m.reply(quizText(q, 1) + `\n\n⚔️ *DUEL PvP* — giliran <@${sidOf(m).split('@')[0]}> dulu. Jawab dengan ${p}kuisarena jawab <jawaban>`)
      }
      if (sub === 'jawab') {
        const s = QUIZ_SESS.get(m.chat)
        if (!s) return m.reply(`Belum ada soal. Mulai dulu: ${p}kuisarena`)
        const ans = args.slice(1).join(' ').toLowerCase().trim()
        if (!ans) return m.reply('Jawab apa? Contoh: ' + p + 'kuisarena jawab B')
        if (s.mode === 'pvp' && s.turn && s.turn !== sidOf(m)) return m.reply('Bukan giliranmu. Tunggu lawan menjawab.')
        const letter = ans.length === 1 ? s.q.opts[ans.toUpperCase().charCodeAt(0) - 65] : null
        const ok = ans === s.q.a || (letter && letter.toLowerCase() === s.q.a)
        if (ok) {
          s.score += 10; r.quizPts = (r.quizPts || 0) + 10
          if (s.mode === 'pvp') {
            QUIZ_SESS.delete(m.chat)
            const gold = 300
            addMoney(u, gold); addExp(u, 50)
            return m.reply(`✅ Benar! Jawabannya *${s.q.a}*.\n🏆 Kamu memenangkan duel kuis! +${fmt(gold)} gold, +10 pts.`)
          }
          s.wave += 1
          r.quizBest = Math.max(r.quizBest || 0, s.wave)
          const isBoss = (s.wave - 1) % 10 === 0
          const q = pick(QUIZ)
          s.q = q
          if (isBoss) { addMoney(u, 200); return m.reply(`✅ Benar! +10 pts (skor ${s.score}).\n👹 *BOSS WAVE ${s.wave - 1} dikalahkan!* Bonus +200 gold!\n\n` + quizText(q, s.wave)) }
          return m.reply(`✅ Benar! +10 pts (skor ${s.score}).\n\n` + quizText(q, s.wave))
        }
        if (s.mode === 'pvp') {
          s.turn = s.players.find((x) => x !== sidOf(m))
          const q = s.q
          return m.reply(`❌ Salah! Jawabannya *${s.q.a}*.\nGiliran lawan sekarang.\n\n` + quizText(q, s.wave))
        }
        const sc = s.score
        QUIZ_SESS.delete(m.chat)
        if (sc > 0) { const gold = sc * 10; addMoney(u, gold); addExp(u, sc) }
        return m.reply(`❌ Salah! Jawabannya *${s.q.a}*.\n\n💀 Kuis selesai — skor ${sc}, wave ${s.wave}.${sc > 0 ? ` Hadiah: +${fmt(sc * 10)} gold, +${sc} EXP.` : ''}\nMain lagi: ${p}kuisarena`)
      }
      const q = pick(QUIZ)
      QUIZ_SESS.set(m.chat, { q, wave: 1, score: 0, mode: 'solo' })
      return m.reply(quizText(q, 1) + `\n\nSolo wave — boss tiap 10 wave. Duel: ${p}kuisarena pvp @user`)
    }
    if (['bossraid'].includes(command)) {
      // Adaptasi: sumber Rara mensyaratkan Lv.40; skala level wabot berbeda, dipakai Lv.15.
      if (lvl(u) < 15) return m.reply(`Butuh minimal *Level 15* untuk raid boss. Level kamu: *${lvl(u)}*.`)
      if (r.energy < 20) return m.reply(`Energi kurang! Butuh *20 energy*. Energy: ${r.energy}/${r.maxEnergy}`)
      const left = cdLeft('bossraid:' + sidOf(m), 60 * 60 * 1000)
      if (left) return m.reply(`Cooldown boss raid tersisa *${fmtDur(left)}*`)
      r.energy -= 20
      const boss = pick([{ name: 'Fire Drake', emoji: '🐉' }, { name: 'Naga Kuno', emoji: '🐲' }])
      const pow = powerOf(u, r) + rnd(0, 15)
      const bossPow = rnd(20, 55)
      if (pow >= bossPow) {
        const gold = rnd(1000, 3000)
        r.stats.bossKill = (r.stats.bossKill || 0) + 1
        addMoney(u, gold); addExp(u, 300)
        return m.reply(`🐉 *BOSS RAID*\n${boss.emoji} *${boss.name}* muncul! Power kamu ${pow} vs boss ${bossPow}.\n\n🏆 BOSS DIKALAHKAN! +${fmt(gold)} gold, +300 EXP`)
      }
      r.hp = Math.max(1, r.hp - 30)
      return m.reply(`🐉 *BOSS RAID*\n${boss.emoji} *${boss.name}* muncul! Power kamu ${pow} vs boss ${bossPow}.\n\n💀 Kamu kalah dari boss! HP -30. Latih lagi dan coba lagi.`)
    }
    if (['bossraidweekly', 'raidboss2', 'wboss', 'weeklyboss'].includes(command)) {
      const b = getWBoss()
      if (sub === 'attack') {
        if (b.dead) return m.reply(`🏆 Boss minggu ini sudah dikalahkan! Boss: ${b.emoji} *${b.name}*\nTunggu minggu depan untuk boss baru!`)
        if (r.energy < 20) return m.reply('Energi kurang! Butuh 20 energi untuk serang.')
        const left = cdLeft('wboss:' + sidOf(m), 60 * 1000)
        if (left) return m.reply(`Tunggu ${fmtDur(left)} sebelum menyerang lagi.`)
        r.energy -= 20
        const dmg = rnd(50, 150) + lvl(u) * 5
        b.hp -= dmg
        const gold = rnd(100, 300)
        addMoney(u, gold); addExp(u, 40)
        if (b.hp <= 0) {
          b.hp = 0; b.dead = true
          const bonus = 2000
          addMoney(u, bonus); addExp(u, 500); r.stats.bossKill = (r.stats.bossKill || 0) + 1
          return m.reply(`⚔️ Kamu menyerang ${b.emoji} *${b.name}* (-${dmg} HP)!\n\n🏆 *BOSS MINGGUAN DIKALAHKAN!* Kamu memberi pukulan terakhir: +${fmt(bonus)} gold bonus, +500 EXP!`)
        }
        return m.reply(`⚔️ Kamu menyerang ${b.emoji} *${b.name}* (-${dmg} HP)! +${fmt(gold)} gold, +40 EXP\n❤️ HP boss: ${fmt(b.hp)}/${fmt(b.maxHp)}`)
      }
      return m.reply([`👹 *WEEKLY BOSS*`, `${b.emoji} *${b.name}*`, `❤️ HP: ${fmt(b.hp)}/${fmt(b.maxHp)}${b.dead ? ' — SUDAH DIKALAHKAN' : ''}`, '', `Serang: ${p}weeklyboss attack (20 energi, 1 menit sekali)`, `Hadiah per serangan: 100-300 gold + 40 EXP`].join('\n'))
    }
    if (['rpgtournament', 'tournament', 'weeklytourn'].includes(command)) {
      if (sub === 'join') {
        if (r.tourneyJoined) return m.reply('Kamu sudah ikut turnamen minggu ini!')
        if (money(u) < 500) return m.reply('Entry fee 500 gold. Gold tidak cukup!')
        addMoney(u, -500); r.tourneyJoined = true
        return m.reply(`✅ Berhasil ikut turnamen minggu ini! Entry fee: 500 gold\nMain arena (${p}arenapvp) untuk naikin poin!`)
      }
      if (sub === 'info') {
        return m.reply([`🏆 *TURNAMEN MINGGUAN*`, 'Entry fee: 500 gold', 'Poin dari kemenangan arena (.arenapvp, +25/menang)', `Poin kamu: ${r.tourneyPts}`, '', `Ikut: ${p}tournament join`].join('\n'))
      }
      const users = (global.db && global.db.data && global.db.data.users) || {}
      const rows = Object.entries(users).filter(([, x]) => x && x.rpg && (x.rpg.tourneyPts || 0) > 0)
        .map(([jid, x]) => ({ name: x.name || jid.split('@')[0], pts: x.rpg.tourneyPts }))
        .sort((a, b) => b.pts - a.pts).slice(0, 10)
      return m.reply(['🏆 *LEADERBOARD TURNAMEN*', '', ...(rows.length ? rows.map((x, i) => `${i + 1}. ${x.name} — ${x.pts} pts`) : ['Belum ada peserta. Ikut sekarang: ' + p + 'tournament join'])].join('\n'))
    }
    if (['guildgrup', 'peranggrup'].includes(command)) {
      if (!m.chat.endsWith('@g.us')) return m.reply('Guild cuma bisa di grup — di sinilah guildmu dibangun.')
      const g = GROUP_GUILDS.get(m.chat)
      const acts = ['create', 'bikin', 'join', 'gabung', 'war', 'perang', 'attack', 'score', 'top', 'donate', 'info', 'leave', 'keluar', 'disband', 'bubar']
      if (!arg || !acts.includes(sub)) {
        return m.reply([`⚔️ *GUILD WAR* — ${g ? g.name : 'grup ini belum punya guild'}`, '', `• ${p}guildgrup create <nama> — bikin guild`, `• ${p}guildgrup join — gabung (Lv.3+)`, `• ${p}guildgrup war <nama guild> — tantang guild lain`, `• ${p}guildgrup attack — serang saat perang live`, `• ${p}guildgrup score — skor perang`, `• ${p}guildgrup top — peringkat guild`, `• ${p}guildgrup donate <gold> — sumbang treasury`].join('\n'))
      }
      if (sub === 'create' || sub === 'bikin') {
        if (g) return m.reply(`Grup ini sudah punya guild: *${g.name}*`)
        const name = args.slice(1).join(' ').trim()
        if (!name) return m.reply(`Nama guild apa? Contoh: ${p}guildgrup create Naga Hitam`)
        GROUP_GUILDS.set(m.chat, { name, members: [sidOf(m)], treasury: 0, war: null })
        return m.reply(`⚔️ Guild *${name}* didirikan di grup ini! Kamu jadi anggota pertama.`)
      }
      if (!g) return m.reply(`Grup ini belum punya guild. Bikin dulu: ${p}guildgrup create <nama>`)
      if (sub === 'join' || sub === 'gabung') {
        if (lvl(u) < 3) return m.reply(`Level RPG kamu belum cukup (butuh Lv.3, kamu Lv.${lvl(u)}).`)
        if (g.members.includes(sidOf(m))) return m.reply('Kamu sudah anggota guild ini.')
        g.members.push(sidOf(m))
        return m.reply(`✅ Kamu bergabung dengan guild *${g.name}*!`)
      }
      if (sub === 'leave' || sub === 'keluar') {
        g.members = g.members.filter((x) => x !== sidOf(m))
        return m.reply('Kamu keluar dari guild.')
      }
      if (sub === 'disband' || sub === 'bubar') {
        GROUP_GUILDS.delete(m.chat)
        return m.reply(`Guild *${g.name}* dibubarkan.`)
      }
      if (sub === 'info') {
        return m.reply(`⚔️ *GUILD ${g.name}*\n👥 Anggota: ${g.members.length}\n💰 Treasury: ${fmt(g.treasury)} gold\n⚔️ Perang: ${g.war ? 'vs ' + g.war.enemy + ' (' + g.war.score + '-' + g.war.enemyScore + ')' : 'tidak ada'}`)
      }
      if (sub === 'donate') {
        const amt = parseInt(args[1] || '0', 10)
        if (!amt || amt <= 0) return m.reply(`Donasi berapa? Contoh: ${p}guildgrup donate 1000`)
        if (money(u) < amt) return m.reply(`Gold kamu kurang — punya ${fmt(money(u))}.`)
        addMoney(u, -amt); g.treasury += amt
        return m.reply(`💰 +${fmt(amt)} gold disumbang ke treasury *${g.name}*. Total: ${fmt(g.treasury)}`)
      }
      if (sub === 'war' || sub === 'perang') {
        if (!g.members.includes(sidOf(m))) return m.reply(`Kamu bukan anggota guild grup ini. Gabung: ${p}guildgrup join`)
        const enemyName = args.slice(1).join(' ').trim()
        if (!enemyName) return m.reply(`Tantang guild mana? Contoh: ${p}guildgrup war <nama guild>`)
        const enemy = [...GROUP_GUILDS.values()].find((x) => x.name.toLowerCase() === enemyName.toLowerCase() && x !== g)
        if (!enemy) return m.reply(`Guild *${enemyName}* tidak ditemukan di grup lain (guild lawan harus dari grup berbeda).`)
        if (g.name === enemy.name) return m.reply('Itu guild grup sendiri! Cari musuh dari grup lain.')
        g.war = { enemy: enemy.name, score: 0, enemyScore: 0, until: Date.now() + 10 * 60 * 1000 }
        enemy.war = { enemy: g.name, score: 0, enemyScore: 0, until: Date.now() + 10 * 60 * 1000 }
        return m.reply(`⚔️ *PERANG DIMULAI!* ${g.name} vs ${enemy.name} (10 menit)\nSerang: ${p}guildgrup attack`)
      }
      if (sub === 'attack') {
        if (!g.members.includes(sidOf(m))) return m.reply('Kamu bukan anggota guild grup ini.')
        if (!g.war || Date.now() > g.war.until) return m.reply('Tidak ada perang live saat ini.')
        if (r.energy < 1) return m.reply('Energi kurang! Butuh 1 energi.')
        r.energy -= 1
        const dmg = rnd(5, 20) + Math.floor(powerOf(u, r) / 5)
        g.war.score += dmg
        const enemy = [...GROUP_GUILDS.values()].find((x) => x.name === g.war.enemy)
        if (enemy && enemy.war) enemy.war.enemyScore = g.war.score
        if (Date.now() > g.war.until) { /* perang berakhir saat skor dicek */ }
        return m.reply(`⚔️ Serangan guild! +${dmg} poin perang.\nSkor: ${g.name} ${g.war.score} — ${g.war.enemyScore} ${g.war.enemy}`)
      }
      if (sub === 'score') {
        if (!g.war) return m.reply('Tidak ada perang live.')
        return m.reply(`⚔️ *SKOR PERANG*\n${g.name} ${g.war.score} — ${g.war.enemyScore} ${g.war.enemy}\nSisa: ${fmtDur(Math.floor((g.war.until - Date.now()) / 1000))}`)
      }
      if (sub === 'top') {
        const rows = [...GROUP_GUILDS.values()].sort((a, b) => b.treasury - a.treasury).slice(0, 10)
        return m.reply(['🏆 *PERINGKAT GUILD*', '', ...(rows.length ? rows.map((x, i) => `${i + 1}. ${x.name} — treasury ${fmt(x.treasury)} | ${x.members.length} anggota`) : ['Belum ada guild.'])].join('\n'))
      }
      return m.reply('Perintah tidak dikenal.')
    }
    if (['clanrpg', 'guildrpg'].includes(command)) {
      if (!arg || sub === 'list') {
        const rows = [...GUILDS.values()]
        if (!rows.length) return m.reply(`Belum ada guild yang dibuat. Jadilah yang pertama! Ketik ${p}guildrpg create <nama>`)
        return m.reply(['🏰 *DAFTAR GUILD*', ...rows.map((x) => `• [${x.id}] *${x.name}* — ${x.members.length} anggota | treasury ${fmt(x.treasury)}`), '', `Join: ${p}guildrpg join <id>`, `Info: ${p}guildrpg info <id>`].join('\n'))
      }
      if (sub === 'create' || sub === 'buat') {
        const name = args.slice(1).join(' ').trim()
        if (!name) return m.reply(`Nama guild apa? Contoh: ${p}guildrpg create Rara Hunters`)
        const id = 'G' + (GUILD_SEQ++)
        GUILDS.set(id, { id, name, members: [sidOf(m)], treasury: 0, createdBy: sidOf(m) })
        r.guildId = id
        return m.reply(`🏰 Guild *${name}* dibuat! ID: ${id}\nKamu jadi ketua guild.`)
      }
      if (sub === 'join' || sub === 'gabung') {
        const id = (args[1] || '').toUpperCase()
        const x = GUILDS.get(id)
        if (!x) return m.reply('Guild tidak ditemukan (mungkin sudah dihapus).')
        if (x.members.includes(sidOf(m))) return m.reply('Kamu sudah anggota guild ini.')
        x.members.push(sidOf(m)); r.guildId = id
        return m.reply(`✅ Kamu bergabung dengan guild *${x.name}*!`)
      }
      if (sub === 'leave' || sub === 'keluar') {
        if (!r.guildId) return m.reply('Kamu belum bergabung guild mana pun.')
        const x = GUILDS.get(r.guildId)
        if (x) x.members = x.members.filter((y) => y !== sidOf(m))
        r.guildId = null
        return m.reply('Kamu keluar dari guild.')
      }
      if (sub === 'info') {
        const id = (args[1] || '').toUpperCase() || r.guildId
        const x = GUILDS.get(id)
        if (!x) return m.reply('Guild tidak ditemukan (mungkin sudah dihapus).')
        return m.reply(`🏰 *GUILD ${x.name}* [${x.id}]\n👥 Anggota: ${x.members.length}\n💰 Treasury: ${fmt(x.treasury)} gold`)
      }
      return m.reply(`Aksi tidak dikenal. Gunakan: create, join, leave, list, info`)
    }
    if (['dadubattle', 'dicebattle', 'diceduel', 'dicefight'].includes(command)) {
      const bet = parseInt(arg || '0', 10)
      if (!bet || bet < 50) return m.reply(`Masukkan bet minimal 50 gold. Contoh: ${p}dicebattle 500`)
      if (bet > 5000) return m.reply('Bet maksimal 5000 gold.')
      if (money(u) < bet) return m.reply(`Gold tidak cukup! Kamu punya ${fmt(money(u))}, butuh ${fmt(bet)}.`)
      if (r.energy < 1) return m.reply('Energi tidak cukup (butuh 1).')
      r.energy -= 1
      const my = [rnd(1, 6), rnd(1, 6)]
      const ai = [rnd(1, 6), rnd(1, 6)]
      const myT = my[0] + my[1], aiT = ai[0] + ai[1]
      if (myT > aiT) { addMoney(u, bet); addExp(u, 20); return m.reply(`🎲 *DICE BATTLE* (2d6)\nKamu: ${my.join('+')}=${myT} | Bot: ${ai.join('+')}=${aiT}\n\n🏆 MENANG! +${fmt(bet)} gold`) }
      if (myT < aiT) { addMoney(u, -bet); return m.reply(`🎲 *DICE BATTLE* (2d6)\nKamu: ${my.join('+')}=${myT} | Bot: ${ai.join('+')}=${aiT}\n\n💀 KALAH! -${fmt(bet)} gold`) }
      return m.reply(`🎲 *DICE BATTLE* (2d6)\nKamu: ${my.join('+')}=${myT} | Bot: ${ai.join('+')}=${aiT}\n\n🤝 SERI! Bet kembali.`)
    }
    if (['ayam', 'sabungayam'].includes(command)) {
      const bet = parseInt(arg || '0', 10)
      if (!bet || bet < 100) return m.reply(`Minimal bet *100 gold*. Contoh: ${p}sabungayam 500`)
      if (bet > 5000) return m.reply('Maksimal bet *5000 gold*.')
      if (money(u) < bet) return m.reply(`Gold tidak cukup! Kamu punya *${fmt(money(u))}*, butuh *${fmt(bet)}*.`)
      const left = cdLeft('sabung:' + sidOf(m), 10 * 1000)
      if (left) return m.reply(`Cooldown tersisa *${fmtDur(left)}*`)
      const myPow = rnd(40, 100) + lvl(u)
      const aiPow = rnd(40, 100)
      if (myPow > aiPow) { addMoney(u, bet); addExp(u, 30); return m.reply(`🐓 *SABUNG AYAM*\nAyam Kamu (${myPow}) vs Ayam Lawan (${aiPow})\n\n🏆 MENANG! +${fmt(bet)} gold`) }
      if (myPow < aiPow) { addMoney(u, -bet); return m.reply(`🐓 *SABUNG AYAM*\nAyam Kamu (${myPow}) vs Ayam Lawan (${aiPow})\n\n💀 KALAH! -${fmt(bet)} gold`) }
      return m.reply(`🐓 *SABUNG AYAM*\nAyam Kamu (${myPow}) vs Ayam Lawan (${aiPow})\n\n🤝 SERI! Bet kembali.`)
    }
    if (['balapkuda', 'horserace', 'kuda'].includes(command)) {
      if (sub === 'list' || !arg) {
        return m.reply(['🏇 *BALAP KUDA*', ...HORSES.map((h) => `${h.no}. *${h.name}* — odds x${h.odds}`), '', `Taruhan: ${p}horserace bet <nomor> <gold>`, `Contoh: ${p}horserace bet 1 500`].join('\n'))
      }
      if (sub === 'bet') {
        const no = parseInt(args[1] || '0', 10)
        const amt = parseInt(args[2] || '0', 10)
        const horse = HORSES.find((h) => h.no === no)
        if (!horse) return m.reply(`Nomor kuda tidak valid! Pilih nomor 1 sampai 5. Cek list: ${p}horserace list`)
        if (!amt || amt < 50) return m.reply(`Format taruhan tidak valid! Contoh: ${p}horserace bet 1 500`)
        if (money(u) < amt) return m.reply(`Gold kamu tidak cukup untuk bertaruh ${fmt(amt)} Gold! Gold Kamu: ${fmt(money(u))} Gold`)
        const winner = pick(HORSES)
        let line = '🏇 *HASIL BALAP KUDA*\n'
        for (const h of HORSES) line += `${h.no}. ${h.name}${h.no === winner.no ? ' 🏆' : ''}\n`
        if (winner.no === no) {
          const win = Math.round(amt * horse.odds)
          addMoney(u, win - amt); addExp(u, 30)
          return m.reply(line + `\n🎉 Kuda #${no} *${horse.name}* MENANG!\nKamu menang +${fmt(win - amt)} gold (total kembali ${fmt(win)})!`)
        }
        addMoney(u, -amt)
        return m.reply(line + `\n💀 Kuda #${no} *${horse.name}* kalah. Pemenang: #${winner.no} ${winner.name}.\n-${fmt(amt)} gold.`)
      }
      return m.reply(`Perintah tidak valid! Gunakan:\n• ${p}horserace list\n• ${p}horserace bet <nomor_kuda> <jumlah_gold>`)
    }
    return m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rpgarena',
  alias: ['pvparena', 'arenakuis', 'kuisarena', 'quizarena', 'bossraidweekly', 'raidboss2', 'wboss', 'weeklyboss', 'rpgtournament', 'tournament', 'weeklytourn', 'peranggrup', 'clanrpg', 'guildrpg', 'dadubattle', 'dicebattle', 'diceduel', 'dicefight', 'ayam', 'sabungayam', 'balapkuda', 'horserace', 'kuda', 'are', 'pv', 'aren', 'kui', 'qui', 'bos', 'bs', 'rai', 'wee', 'rpg', 'tou', 'week', 'gui', 'pera', 'clnr', 'guil', 'ddb', 'dcb', 'dcd', 'dcf', 'sab', 'blp', 'hors'],
  category: 'rpg',
  description: 'RPG arena: PvP, kuis arena, boss raid, weekly boss, turnamen, guild war, guild, dadu, sabung ayam, balap kuda',
  usage: '.arenapvp | .kuisarena | .bossraid | .weeklyboss attack | .tournament join | .guildrpg create <nama>',
}
handler.command = ['arenapvp', 'pvparena', 'arenakuis', 'kuisarena', 'quizarena', 'bossraid', 'bossraidweekly', 'raidboss2', 'wboss', 'weeklyboss', 'rpgtournament', 'tournament', 'weeklytourn', 'guildgrup', 'peranggrup', 'clanrpg', 'guildrpg', 'dadubattle', 'dicebattle', 'diceduel', 'dicefight', 'ayam', 'sabungayam', 'balapkuda', 'horserace', 'kuda', 'are', 'aren', 'blp', 'bos', 'bs', 'clnr', 'dcb', 'dcd', 'dcf', 'ddb', 'gui', 'guil', 'hors', 'kui', 'pera', 'pv', 'qui', 'rai', 'rpg', 'sab', 'tou', 'wee', 'week']
handler.help = ['arenapvp', 'kuisarena', 'bossraid', 'weeklyboss', 'tournament', 'guildgrup', 'guildrpg', 'dicebattle', 'sabungayam', 'horserace']
handler.tags = ['rpg']
module.exports = handler