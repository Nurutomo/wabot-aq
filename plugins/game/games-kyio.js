// Migrated from plugins-foreign/rara-rewrite/rara-gameA-games.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameA-games.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameA-games.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (Rara-AI-Multi-Device, PROPRIETARY — referensi saja):
//  klaster 686 kyiogames, 809 snakesandladders, 892 slidingpuzzle, 895 guessnumber,
//  902 rockpaperscissors, 915 fourinarow, 917 dailywordgame, 794 questboard,
//  798 legendaryquest.
// Ditulis ulang dari nol untuk wabot-aq. Kyio: GET langsung ke api.kyio.web.id
// (free tier tanpa key — diverifikasi hidup dari VPS 2026-11-29; param benar:
// bluearchive q, mlbb-counter hero, genshin/hsr/zzz uid).
// Game papan/angka memakai sesi in-memory + command eksplisit untuk tiap langkah
// (mis. .guessnumber 50, .slidingpuzzle 7) — TANPA hook global before/answerHandler.
// Alias bentrok dgn target-commands.txt di-DROP: ulartangga, angka, tebakangka,
// connect4, wordle, quest, rpgquest.
const axios = require('axios')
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
  if (!r.stats) r.stats = {}
  if (!r.quests) r.quests = {}
  if (!r.legendary) r.legendary = { stage: 0, claimed: [] }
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
const sleep = (ms) => new Promise((res) => setTimeout(res, ms))
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const SESS = new Map() // chat:game -> state

// --- snakes & ladders ---
const SNAKES = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 }
const LADDERS = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 }
// --- wordle ---
const WORDS5 = ['kucing', 'meja', 'buku', 'kopi', 'roti', 'apel', 'mangga', 'pisang', 'gunung', 'pantai', 'bulan', 'bintang', 'kereta', 'pesawat', 'sekolah', 'jembatan', 'pelangi', 'durian', 'harimau', 'gajah', 'sungai', 'hutan', 'pasar', 'kursi', 'komputer', 'sepeda', 'rambut', 'matahari', 'cokelat', 'keju', 'teh', 'susu', 'telur', 'ayam', 'bebek', 'ikan', 'udang', 'kepiting', 'cumi', 'kerang']
const WORDS5_5 = WORDS5.filter((w) => w.length === 5)
function dailyWord() {
  const day = new Date().toISOString().slice(0, 10)
  let h = 0
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return WORDS5_5[h % WORDS5_5.length]
}
function wordleFeedback(guess, target) {
  const res = []
  const used = {}
  for (let i = 0; i < 5; i++) if (guess[i] !== target[i]) used[target[i]] = (used[target[i]] || 0) + 1
  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) res.push('🟩')
    else if (used[guess[i]] > 0) { res.push('🟨'); used[guess[i]] -= 1 }
    else res.push('⬜')
  }
  return res.join('')
}
// --- questboard ---
const QUESTS = [
  { id: 'hunt5', name: 'Berburu 5x', desc: 'Berburu harta 5x (.treasurehunt)', target: 5, stat: 'hunt', reward: { gold: 800, exp: 100 } },
  { id: 'mine10', name: 'Tambang 10x', desc: 'Kumpulkan sampah 10x (.sampah)', target: 10, stat: 'mine', reward: { gold: 1000, exp: 120 } },
  { id: 'fish5', name: 'Mancing 5x', desc: 'Mancing 5x (via .rangerpost task / .sampah)', target: 5, stat: 'fish', reward: { gold: 700, exp: 100 } },
  { id: 'nebang5', name: 'Tebang 5x', desc: 'Berkebun/panen 5x (.gardening panen)', target: 5, stat: 'harvest', reward: { gold: 700, exp: 100 } },
  { id: 'craft2', name: 'Craft 2x', desc: 'Craft 2x (.crafting2 craft)', target: 2, stat: 'craft', reward: { gold: 600, exp: 80 } },
  { id: 'gacha1', name: 'Gacha 1x', desc: 'Gacha 1x (.gachaitem)', target: 1, stat: 'gacha', reward: { gold: 500, exp: 80 } },
  { id: 'arena3', name: 'Arena 3x', desc: 'Menang arena 3x (.arenapvp)', target: 3, stat: 'arenaWin', reward: { gold: 1200, exp: 150 } },
  { id: 'pet_battle3', name: 'Pet Battle 3x', desc: 'Evolusi/aktivitas pet 3x (.petevolve)', target: 3, stat: 'petAct', reward: { gold: 900, exp: 120 } },
]
// --- legendary quest ---
const LEG_STAGES = [
  { name: 'Pembunuh Monster', desc: 'Menang arena 3x', check: (u, r) => (r.stats.arenaWin || 0) >= 3, reward: { gold: 1000, exp: 150 } },
  { name: 'Master Fisher', desc: 'Mancing 5x', check: (u, r) => (r.stats.fish || 0) >= 5, reward: { gold: 1200, exp: 200 } },
  { name: 'Kolektor Crystal', desc: 'Punya 5 crystal (material)', check: (u, r) => (r.materials?.crystal || 0) >= 5, reward: { gold: 1500, exp: 250 } },
  { name: 'Craftsman', desc: 'Craft 5x', check: (u, r) => (r.stats.craft || 0) >= 5, reward: { gold: 1800, exp: 300 } },
  { name: 'Juara Arena', desc: 'Raih 500 pts arena', check: (u, r) => (r.arenaPts || 0) >= 500, reward: { gold: 2500, exp: 400 } },
  { name: 'Dungeon Conqueror', desc: 'Kalahkan boss 1x', check: (u, r) => (r.stats.bossKill || 0) >= 1, reward: { gold: 4000, exp: 600 } },
  { name: 'Final Boss', desc: 'Kalahkan Final Boss (klaim untuk bertarung)', check: () => true, reward: { gold: 10000, exp: 1000 } },
]
function board15(b) {
  const rows = []
  for (let i = 0; i < 4; i++) rows.push(b.slice(i * 4, i * 4 + 4).map((v) => v === 0 ? '⬜' : String(v).padStart(2, ' ')).join(' '))
  return rows.join('\n')
}
function newBoard15() {
  const b = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0]
  for (let i = 0; i < 60; i++) {
    const z = b.indexOf(0)
    const opts = []
    if (z % 4 > 0) opts.push(z - 1)
    if (z % 4 < 3) opts.push(z + 1)
    if (z >= 4) opts.push(z - 4)
    if (z < 12) opts.push(z + 4)
    const t = pick(opts)
    ;[b[z], b[t]] = [b[t], b[z]]
  }
  return b
}
function board4() {
  return Array.from({ length: 6 }, () => Array(7).fill(null))
}
function show4(b) {
  const head = '  1 2 3 4 5 6 7'
  const rows = b.map((row) => row.map((v) => v === null ? '·' : v).join(' ')).join('\n')
  return head + '\n' + rows
}
function check4(b) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]]
  for (let r0 = 0; r0 < 6; r0++) {
    for (let c0 = 0; c0 < 7; c0++) {
      const v = b[r0][c0]
      if (!v) continue
      for (const [dr, dc] of dirs) {
        let ok = true
        for (let k = 1; k < 4; k++) {
          const rr = r0 + dr * k, cc = c0 + dc * k
          if (rr < 0 || rr >= 6 || cc < 0 || cc >= 7 || b[rr][cc] !== v) { ok = false; break }
        }
        if (ok) return v
      }
    }
  }
  return b.every((row) => row.every((v) => v !== null)) ? 'seri' : null
}

async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { '15': '15puzzle', 'bat': 'batuguntingkertas', 'conn': 'connectfour', 'dlyq': 'dailyquest', 'dlyw': 'dailywordgame', 'ep': 'epicquest', 'fou': 'fourinarow', 'gur': 'guessnumber', 'kes': 'kyiogames', 'kybl': 'kyiobluearchive', 'kygn': 'kyiogenshin', 'kyhs': 'kyiohsr', 'kyml': 'kyiomlbbcounter', 'kyzz': 'kyiozzz', 'leg': 'legendaryquest', 'legq': 'legquest', 'puzz': 'puzzleangka', 'que': 'questboard', 'ques': 'questlegend', 'roc': 'rockpaperscissors', 'slid': 'slidingpuzzle', 'sna': 'snakesandladders' };
  command = _ALIASMAP[command] || command;
  const p = usedPrefix || '.'
  const arg = (text || '').trim()
  const args = arg.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const u = userOf(m)
  const r = rpgOf(u)
  try {
    if (['kyiobluearchive', 'kyiogames', 'kyiogenshin', 'kyiohsr', 'kyiomlbbcounter', 'kyiozzz'].includes(command)) {
      if (command === 'kyiogames') {
        return m.reply(['🎮 *KYIO GAMES* (api.kyio.web.id, free tanpa key)', '', `• ${p}kyiobluearchive <nama karakter> — info siswa Blue Archive`, `• ${p}kyiomlbbcounter <nama hero> — counter hero MLBB`, `• ${p}kyiogenshin <uid> — profil Genshin`, `• ${p}kyiohsr <uid> — profil Honkai Star Rail`, `• ${p}kyiozzz <uid> — profil Zenless Zone Zero`].join('\n'))
      }
      const q = arg
      if (!q) return m.reply(`Masukkan parameter. Contoh: ${p}${command} ${command.includes('kyiozzz') || command.includes('kyiohsr') || command.includes('kyiogenshin') ? '<uid>' : '<nama>'}`)
      const EP = {
        kyiobluearchive: { path: '/api/v2/bluearchive', params: { q } },
        kyiomlbbcounter: { path: '/api/v2/games/mlbb-counter', params: { hero: q } },
        kyiogenshin: { path: '/api/v2/stalk/genshin', params: { uid: q } },
        kyiohsr: { path: '/api/v2/stalk/hsr', params: { uid: q } },
        kyiozzz: { path: '/api/v2/stalk/zzz', params: { uid: q } },
      }[command]
      let lastErr = null
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await axios.get('https://api.kyio.web.id' + EP.path, { params: EP.params, timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
          if (res.status === 429 || res.status === 402) { lastErr = new Error('Kyio rate limit (HTTP ' + res.status + ')'); await sleep(3000 * (attempt + 1)); continue }
          const d = res.data
          const result = d?.result || d
          if (res.status !== 200 || !result || typeof result !== 'object') throw new Error('Kyio HTTP ' + res.status)
          if (result.error || result.message && /tidak ditemukan|not found/i.test(String(result.message)) && !result.profile) {
            return m.reply(`❌ ${result.message || result.error?.message || 'Data tidak ditemukan. Pastikan parameter benar.'}`)
          }
          const lines = [`🎮 *KYIO — ${command}*`, '']
          const flat = (o, prefix = '') => {
            for (const [k, v] of Object.entries(o)) {
              if (v == null || typeof v === 'object') continue
              if (['photo', 'profile_picture', 'namecard', 'icon', 'portrait'].includes(k)) continue
              lines.push(`${prefix}${k}: ${v}`)
              if (lines.length > 22) break
            }
          }
          if (command === 'kyiobluearchive') {
            lines.push(`Nama: ${result.name || result.devName || '-'}`)
            lines.push(`Sekolah: ${result.school || '-'} | Klub: ${result.club || '-'}`)
            lines.push(`Bintang: ${result.starGrade || '-'}⭐ | Role: ${result.tacticRole || '-'}`)
            lines.push(`Senjata: ${result.weaponType || '-'} | Peluru: ${result.bulletType || '-'} | Armor: ${result.armorType || '-'}`)
          } else if (command === 'kyiomlbbcounter') {
            flat(result)
            if (lines.length <= 3) lines.push(JSON.stringify(result).slice(0, 800))
          } else {
            const prof = result.profile || result
            lines.push(`Nickname: ${prof.nickname || '-'}`)
            lines.push(`Level: ${prof.level || '-'}${prof.world_level ? ' | World Lv: ' + prof.world_level : ''}`)
            if (prof.signature) lines.push(`Signature: ${prof.signature}`)
            if (prof.achievements != null) lines.push(`Achievement: ${prof.achievements}`)
            if (result.characters && Object.keys(result.characters).length) lines.push(`Karakter showcase: ${Object.keys(result.characters).length}`)
            if (result.agents && Object.keys(result.agents).length) lines.push(`Agent: ${Object.keys(result.agents).length}`)
          }
          return m.reply(lines.join('\n'))
        } catch (e) {
          lastErr = e
          await sleep(1500)
        }
      }
      return m.reply('❌ Kyio API tidak bisa dihubungi (' + String(lastErr?.message || 'error').slice(0, 120) + ')')
    }
    if (['snakesandladders', 'snl', 'ular'].includes(command)) {
      const key = m.chat + ':snl'
      let s = SESS.get(key)
      if (sub === 'start') {
        s = { players: [sidOf(m)], pos: { [sidOf(m)]: 0 }, turn: 0 }
        SESS.set(key, s)
        return m.reply(`🐍 *ULAR TANGGA* dimulai!\nPemain: kamu\nGabung: ${p}snakesandladders join\nLempar dadu: ${p}snakesandladders roll\n(Solo = lawan Bot otomatis)`)
      }
      if (sub === 'join') {
        if (!s) return m.reply(`Belum ada game. Mulai: ${p}snakesandladders start`)
        if (s.players.includes(sidOf(m))) return m.reply('Kamu sudah bergabung.')
        s.players.push(sidOf(m)); s.pos[sidOf(m)] = 0
        return m.reply(`✅ Kamu bergabung! Pemain: ${s.players.length}\nGiliran: pemain 1. Lempar: ${p}snakesandladders roll`)
      }
      if (sub === 'end') { SESS.delete(key); return m.reply('Game ular tangga dihentikan.') }
      if (sub === 'roll' || !arg) {
        if (!s) return m.reply(`Belum ada game. Mulai: ${p}snakesandladders start`)
        if (s.players.length === 1 && !s.botAdded) { s.players.push('Bot 🤖'); s.pos['Bot 🤖'] = 0; s.botAdded = true }
        const cur = s.players[s.turn % s.players.length]
        if (cur !== sidOf(m) && cur !== 'Bot 🤖') return m.reply(`Bukan giliranmu. Giliran: ${cur === sidOf(m) ? 'kamu' : 'pemain ' + (s.turn % s.players.length + 1)}`)
        const d = rnd(1, 6)
        let pos = (s.pos[cur] || 0) + d
        if (pos > 100) pos = 100 - (pos - 100)
        let note = ''
        if (SNAKES[pos]) { note = ` 🐍 Ular! Turun ke ${SNAKES[pos]}`; pos = SNAKES[pos] }
        else if (LADDERS[pos]) { note = ` 🪜 Tangga! Naik ke ${LADDERS[pos]}`; pos = LADDERS[pos] }
        s.pos[cur] = pos
        const board = s.players.map((pl, i) => `${i === s.turn % s.players.length ? '👉' : '·'} ${pl === 'Bot 🤖' ? 'Bot 🤖' : (pl === sidOf(m) ? 'Kamu' : 'Pemain ' + (i + 1))}: ${s.pos[pl]}`).join('\n')
        if (pos >= 100) {
          SESS.delete(key)
          return m.reply(`🎲 Dadu: ${d}\n\n${board}\n\n🎉 *${cur === 'Bot 🤖' ? 'Bot' : 'Kamu'} MENANG!* Mencapai 100!`)
        }
        s.turn += 1
        let msg = `🎲 Dadu: ${d}${note}\n\n${board}\n\nGiliran berikutnya: ${p}snakesandladders roll`
        if (s.players[s.turn % s.players.length] === 'Bot 🤖') {
          const bd = rnd(1, 6)
          let bpos = (s.pos['Bot 🤖'] || 0) + bd
          if (bpos > 100) bpos = 100 - (bpos - 100)
          if (SNAKES[bpos]) bpos = SNAKES[bpos]
          else if (LADDERS[bpos]) bpos = LADDERS[bpos]
          s.pos['Bot 🤖'] = bpos
          msg += `\n\n🤖 Bot melempar: ${bd} → posisi ${bpos}`
          if (bpos >= 100) { SESS.delete(key); return m.reply(msg + '\n\n💀 *Bot MENANG!*') }
          s.turn += 1
        }
        return m.reply(msg)
      }
      return m.reply(`Gunakan: ${p}snakesandladders [start/join/roll/end]`)
    }
    if (['15puzzle', 'puzzleangka', 'slidingpuzzle'].includes(command)) {
      const key = m.chat + ':puzzle'
      let s = SESS.get(key)
      if (!s || sub === 'baru') {
        const size = parseInt(arg || '4', 10) === 3 ? 3 : 4
        if (size === 3) {
          const b = [1, 2, 3, 4, 5, 6, 7, 8, 0]
          for (let i = 0; i < 30; i++) { const z = b.indexOf(0); const opts = []; if (z % 3 > 0) opts.push(z - 1); if (z % 3 < 2) opts.push(z + 1); if (z >= 3) opts.push(z - 3); if (z < 6) opts.push(z + 3); const t = pick(opts); [b[z], b[t]] = [b[t], b[z]] }
          s = { board: b, size: 3, moves: 0 }
        } else {
          s = { board: newBoard15(), size: 4, moves: 0 }
        }
        SESS.set(key, s)
        if (!arg) return m.reply(`🧩 *SLIDING PUZZLE* — urutkan 1..${s.size * s.size - 1}!\n\n${board15(s.board)}\n\nGeser angka: ${p}slidingpuzzle <angka>\nUkuran 3: ${p}slidingpuzzle 3`)
      }
      const n = parseInt(sub || arg, 10)
      if (!n) return m.reply(`🧩 *SLIDING PUZZLE*\n\n${s.size === 3 ? s.board.map((v, i) => (v === 0 ? '⬜' : v)).join(' ') : board15(s.board)}\n\nGeser angka: ${p}slidingpuzzle <angka>`)
      const b = s.board
      const zi = b.indexOf(0)
      const ni = b.indexOf(n)
      if (ni < 0) return m.reply('Angka itu tidak ada di papan.')
      const adj = Math.abs(zi - ni) === 1 && Math.floor(zi / s.size) === Math.floor(ni / s.size) || Math.abs(zi - ni) === s.size
      if (!adj) return m.reply('Angka itu tidak bisa digeser (harus bersebelahan dengan kotak kosong).')
      ;[b[zi], b[ni]] = [b[ni], b[zi]]
      s.moves += 1
      const solved = b.slice(0, -1).every((v, i) => v === i + 1)
      if (solved) {
        SESS.delete(key)
        addMoney(u, 500); addExp(u, 50)
        return m.reply(`🎉 *PUZZLE SELESAI* dalam ${s.moves} langkah!\n+500 gold, +50 EXP`)
      }
      return m.reply(`🧩 Langkah ${s.moves}:\n\n${s.size === 3 ? b.map((v) => v === 0 ? '⬜' : v).join(' ') : board15(b)}\n\nGeser angka: ${p}slidingpuzzle <angka>`)
    }
    if (['guessnumber'].includes(command)) {
      const key = m.chat + ':guess'
      let s = SESS.get(key)
      if (sub === 'mulai' || !s) {
        s = { target: rnd(1, 100), tries: 0, max: 7 }
        SESS.set(key, s)
        return m.reply(`🔢 *TEBAK ANGKA* 1-100!\nKamu punya ${s.max} kesempatan.\nTebak: ${p}guessnumber <angka>`)
      }
      const guess = parseInt(sub, 10)
      if (!guess || guess < 1 || guess > 100) return m.reply(`Tebak angka 1-100. Contoh: ${p}guessnumber 50`)
      s.tries += 1
      if (guess === s.target) {
        SESS.delete(key)
        addMoney(u, 300); addExp(u, 30)
        return m.reply(`🎉 Benar! Angkanya ${s.target} (tebakan ke-${s.tries}).\n+300 gold, +30 EXP`)
      }
      if (s.tries >= s.max) {
        SESS.delete(key)
        return m.reply(`😭 Kesempatan habis! Angkanya ${s.target}.\nMulai lagi: ${p}guessnumber mulai`)
      }
      const hint = guess < s.target ? 'lebih BESAR' : 'lebih KECIL'
      return m.reply(`📊 Tebakan: ${guess} — angkanya ${hint}.\nSisa: ${s.max - s.tries} kesempatan.`)
    }
    if (['batuguntingkertas', 'rockpaperscissors', 'suitor'].includes(command)) {
      const choice = sub
      if (!['batu', 'gunting', 'kertas'].includes(choice)) return m.reply(`Pilih: batu / gunting / kertas.\nContoh: ${p}rockpaperscissors batu`)
      if (r.energy < 1) return m.reply('Energi tidak cukup (butuh 1).')
      r.energy -= 1
      const bot = pick(['batu', 'gunting', 'kertas'])
      const win = (choice === 'batu' && bot === 'gunting') || (choice === 'gunting' && bot === 'kertas') || (choice === 'kertas' && bot === 'batu')
      const emoji = { batu: '🪨', gunting: '✂️', kertas: '📄' }
      if (choice === bot) return m.reply(`Kamu: ${emoji[choice]} ${choice} vs Bot: ${emoji[bot]} ${bot}\n\n🤝 SERI!`)
      if (win) { addMoney(u, 100); addExp(u, 10); return m.reply(`Kamu: ${emoji[choice]} ${choice} vs Bot: ${emoji[bot]} ${bot}\n\n🏆 MENANG! +100 gold, +10 EXP`) }
      return m.reply(`Kamu: ${emoji[choice]} ${choice} vs Bot: ${emoji[bot]} ${bot}\n\n💀 KALAH!`)
    }
    if (['connectfour', 'fourinarow'].includes(command)) {
      const key = m.chat + ':c4'
      let s = SESS.get(key)
      if (!s || sub === 'baru') {
        s = { board: board4(), turn: 'X' }
        SESS.set(key, s)
        return m.reply(`🔴 *CONNECT FOUR* — susun 4 sejajar!\nKamu: ❌ | Bot: ⭕\n\n${show4(s.board)}\n\nMain: ${p}fourinarow <kolom 1-7>`)
      }
      const pos = parseInt(sub, 10)
      if (!pos || pos < 1 || pos > 7) return m.reply(`Pilih kolom 1-7.\n\n${show4(s.board)}`)
      const col = pos - 1
      let row = -1
      for (let rr = 5; rr >= 0; rr--) if (s.board[rr][col] === null) { row = rr; break }
      if (row < 0) return m.reply('Kolom itu sudah penuh.')
      s.board[row][col] = '❌'
      let res = check4(s.board)
      if (res === '❌') { SESS.delete(key); addMoney(u, 300); addExp(u, 30); return m.reply(`🎉 Kamu MENANG Connect Four!\n+300 gold, +30 EXP`) }
      if (res === 'seri') { SESS.delete(key); return m.reply('🤝 Seri!') }
      const cols = [0, 1, 2, 3, 4, 5, 6].filter((c) => s.board[0][c] === null)
      const bc = pick(cols)
      let brow = -1
      for (let rr = 5; rr >= 0; rr--) if (s.board[rr][bc] === null) { brow = rr; break }
      s.board[brow][bc] = '⭕'
      res = check4(s.board)
      if (res === '⭕') { SESS.delete(key); return m.reply(`Bot main di kolom ${bc + 1}:\n\n${show4(s.board)}\n\n💀 Bot MENANG!`) }
      if (res === 'seri') { SESS.delete(key); return m.reply('🤝 Seri!') }
      return m.reply(`Bot main di kolom ${bc + 1}:\n\n${show4(s.board)}\n\nGiliranmu: ${p}fourinarow <kolom 1-7>`)
    }
    if (['dailywordgame'].includes(command)) {
      const key = m.chat + ':wordle'
      const target = dailyWord()
      let s = SESS.get(key)
      if (sub === 'acak') {
        const w = pick(WORDS5_5)
        s = { target: w, tries: 0, custom: true }
        SESS.set(key, s)
        return m.reply(`🔤 *TEBAK KATA* — 5 huruf, 6 kesempatan!\nKata acak dipilih.\nTebak: ${p}dailywordgame <kata>`)
      }
      if (!s || s.target !== target && !s.custom) {
        s = { target, tries: 0, day: new Date().toISOString().slice(0, 10) }
        SESS.set(key, s)
      }
      if (!arg || arg.length !== 5) {
        return m.reply(`🔤 *TEBAK KATA LIMA HURUF* (Wordle)\nKata hari ini: 5 huruf, 6 kesempatan.\nTebak: ${p}dailywordgame <kata>\nKata acak: ${p}dailywordgame acak`)
      }
      const guess = arg.toLowerCase()
      if (!/^[a-z]{5}$/.test(guess)) return m.reply('Kata harus 5 huruf.')
      s.tries += 1
      const fb = wordleFeedback(guess, s.target)
      if (guess === s.target) {
        SESS.delete(key)
        addMoney(u, 400); addExp(u, 40)
        return m.reply(`${fb}\n\n🎉 Benar! Katanya *${s.target}* (tebakan ke-${s.tries}).\n+400 gold, +40 EXP`)
      }
      if (s.tries >= 6) {
        SESS.delete(key)
        return m.reply(`${fb}\n\n😭 Kesempatan habis! Katanya *${s.target}*.`)
      }
      return m.reply(`${fb}\nTebakan ${s.tries}/6 — coba lagi: ${p}dailywordgame <kata>`)
    }
    if (['dailyquest', 'questboard'].includes(command)) {
      const day = new Date().toISOString().slice(0, 10)
      if (r.questDay !== day) { r.questDay = day; r.quests = {} }
      if (sub === 'claim') {
        const id = (args[1] || '').toLowerCase()
        const q = QUESTS.find((x) => x.id === id)
        if (!q) return m.reply(`Mau klaim quest mana? Contoh: ${p}questboard claim hunt5`)
        if (r.quests[id]) return m.reply(`Quest "${q.name}" sudah diklaim.`)
        const prog = r.stats[q.stat] || 0
        if (prog < q.target) return m.reply(`Belum selesai! Progress: ${prog}/${q.target}`)
        r.quests[id] = true
        addMoney(u, q.reward.gold); addExp(u, q.reward.exp)
        return m.reply(`🎉 Quest selesai: *${q.name}*!\nHadiah: +${fmt(q.reward.gold)} gold, +${q.reward.exp} EXP`)
      }
      const lines = ['📋 *QUEST BOARD* — quest harian (reset tiap hari)', '']
      for (const q of QUESTS) {
        const prog = Math.min(q.target, r.stats[q.stat] || 0)
        const done = prog >= q.target
        const claimed = !!r.quests[q.id]
        lines.push(`${claimed ? '✅' : done ? '🎯' : '🔲'} *${q.name}* — ${prog}/${q.target} — ${q.desc}${done && !claimed ? ` — klaim: ${p}questboard claim ${q.id}` : ''}`)
      }
      return m.reply(lines.join('\n'))
    }
    if (['epicquest', 'legendaryquest', 'legquest', 'questlegend'].includes(command)) {
      const L = r.legendary
      if (sub === 'claim') {
        const stageId = parseInt(args[1] || String(L.stage + 1), 10)
        const idx = stageId - 1
        if (idx < 0 || idx >= LEG_STAGES.length) return m.reply('Stage tidak ditemukan.')
        if (idx > L.stage) return m.reply(`Selesaikan stage ${L.stage + 1} dulu.`)
        if (L.claimed.includes(idx)) return m.reply(`Stage ${stageId} sudah diklaim.`)
        const st = LEG_STAGES[idx]
        if (!st.check(u, r)) return m.reply(`Belum memenuhi syarat! ${st.name}: ${st.desc}`)
        if (idx === LEG_STAGES.length - 1) {
          const pow = 10 + lvl(u) * 2 + (r.skills?.length || 0) * 2
          if (pow + rnd(0, 20) < 45) return m.reply('🐉 Final Boss muncul... Memulai pertempuran...\n\n💀 Kamu kalah dari Final Boss! Latih lagi dan coba lagi.')
        }
        L.claimed.push(idx)
        L.stage = Math.max(L.stage, idx + 1)
        if (idx === LEG_STAGES.length - 1) r.stats.bossKill = (r.stats.bossKill || 0) + 1
        addMoney(u, st.reward.gold); addExp(u, st.reward.exp)
        if (L.stage >= LEG_STAGES.length) return m.reply(`🐉 *LEGENDARY QUEST SELESAI!*\nFinal Boss dikalahkan!\nHadiah: +${fmt(st.reward.gold)} gold, +${st.reward.exp} EXP\n\n🎖️ Kamu adalah legenda!`)
        return m.reply(`✅ Stage ${stageId} selesai: *${st.name}*!\nHadiah: +${fmt(st.reward.gold)} gold, +${st.reward.exp} EXP\nStage berikut: ${LEG_STAGES[L.stage].name} — ${LEG_STAGES[L.stage].desc}`)
      }
      if (L.stage >= LEG_STAGES.length) return m.reply('Semua stage sudah selesai! Kamu adalah legenda! 🎖️')
      const lines = ['🐉 *LEGENDARY QUEST* — 7 stage epic', '']
      LEG_STAGES.forEach((st, i) => {
        const claimed = L.claimed.includes(i)
        const cur = i === L.stage
        lines.push(`${claimed ? '✅' : cur ? '🎯' : '🔒'} Stage ${i + 1}. *${st.name}* — ${st.desc}`)
      })
      lines.push('', `Klaim stage: ${p}legendaryquest claim <nomor>`)
      return m.reply(lines.join('\n'))
    }
    return m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'rpggames',
  alias: ['kyiobluearchive', 'kyiogames', 'kyiogenshin', 'kyiohsr', 'kyiomlbbcounter', 'kyiozzz', 'snakesandladders', 'snl', 'ular', '15puzzle', 'puzzleangka', 'slidingpuzzle', 'guessnumber', 'batuguntingkertas', 'rockpaperscissors', 'suitor', 'connectfour', 'fourinarow', 'dailywordgame', 'dailyquest', 'questboard', 'epicquest', 'legendaryquest', 'legquest', 'questlegend', 'kybl', 'kes', 'kygn', 'kyhs', 'kyml', 'kyzz', 'sna', '15', 'puzz', 'slid', 'gur', 'bat', 'roc', 'conn', 'fou', 'dlyw', 'dlyq', 'que', 'ep', 'leg', 'legq', 'ques'],
  category: 'game',
  description: 'Game & quest: Kyio games API, ular tangga, sliding puzzle, tebak angka, suit, connect four, tebak kata, quest board, legendary quest',
  usage: '.kyiogames | .snakesandladders start | .guessnumber mulai | .dailywordgame <kata> | .questboard',
}
handler.command = ['kyiobluearchive', 'kyiogames', 'kyiogenshin', 'kyiohsr', 'kyiomlbbcounter', 'kyiozzz', 'snakesandladders', 'snl', 'ular', '15puzzle', 'puzzleangka', 'slidingpuzzle', 'guessnumber', 'batuguntingkertas', 'rockpaperscissors', 'suitor', 'connectfour', 'fourinarow', 'dailywordgame', 'dailyquest', 'questboard', 'epicquest', 'legendaryquest', 'legquest', 'questlegend', '15', 'bat', 'conn', 'dlyq', 'dlyw', 'ep', 'fou', 'gur', 'kes', 'kybl', 'kygn', 'kyhs', 'kyml', 'kyzz', 'leg', 'legq', 'puzz', 'que', 'ques', 'roc', 'slid', 'sna']
handler.help = ['kyiogames', 'snakesandladders', 'slidingpuzzle', 'guessnumber', 'rockpaperscissors', 'fourinarow', 'dailywordgame', 'questboard', 'legendaryquest']
handler.tags = ['game']
module.exports = handler