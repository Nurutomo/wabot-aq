// Migrated from plugins-foreign/rara-rewrite/rara-gameB-typingrace.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-typingrace.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-typingrace.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/group/typingrace.js — Balap mengetik per-chat, fase start/join/go/done/stop (trigger-based, tanpa hook). Kalimat ditulis baru (20 kalimat generik). Hadiah pemenang ditulis baru.

// ── Store profil RPG bersama (dipakai semua file rara-gameB-*) ──
// Profil dibuat otomatis saat pertama dipakai (perilaku ensureRpg referensi:
// auto-create, bukan "daftar dulu"). Disimpan di global.db bila bot menyediakannya,
// fallback Map proses di globalThis.__raraGameB (dipakai smoke test).
const __mem = globalThis.__raraGameB || (globalThis.__raraGameB = new Map())
function freshRpg(name) {
  return { name: name || 'Petualang', level: 1, exp: 0, expNext: 100, gold: 100, gems: 0, tokens: 0, cash: 5000,
    hp: 100, maxHp: 100, mp: 50, maxMp: 50, energy: 100, maxEnergy: 100, atk: 10, def: 5, spd: 10,
    critRate: 5, job: 'novice', jobLevel: 1, jobExp: 0, skill: null, skills: [], location: 'desa',
    inventory: {}, storage: {}, achievements: [], party: [], guild: null, couple: null,
    buffs: [], debuffs: [], permBonus: 0, rebirthCount: 0, reincarnation: 0,
    pvpRating: 1000, pvpWins: 0, pvpLosses: 0, darkMode: false, build: null,
    lastWork: 0, lastBlackinvest: 0, lastArena: 0, lastBless: 0, lastKencan: 0, lastCook: 0, tools: {} }
}
function getRpg(m) { return getRpgBy(m.sender || m.chat, m.pushName) }
function getRpgBy(jid, name) {
  const id = String(jid || '')
  try {
    const u = globalThis.db?.data?.users?.[id]
    if (u) { if (!u.raraRpgB || typeof u.raraRpgB !== 'object') u.raraRpgB = freshRpg(name); return u.raraRpgB }
  } catch {}
  if (!__mem.has(id)) __mem.set(id, freshRpg(name))
  return __mem.get(id)
}
function hasRpg(jid) {
  const id = String(jid || '')
  try { const u = globalThis.db?.data?.users?.[id]; if (u) return !!u.raraRpgB } catch {}
  return __mem.has(id)
}
function addExp(p, n) {
  p.exp = (p.exp || 0) + n
  let ups = 0
  while (p.exp >= (p.expNext || 100)) { p.exp -= p.expNext; p.level = (p.level || 1) + 1; p.expNext = 100 + (p.level - 1) * 50; p.maxHp = (p.maxHp || 100) + 10; p.hp = p.maxHp; p.atk = (p.atk || 10) + 2; p.def = (p.def || 5) + 1; ups++ }
  return ups
}
function addGold(p, n) { p.gold = Math.max(0, (p.gold || 0) + n); return p.gold }
function addItem(p, id, n = 1) { p.inventory[id] = (p.inventory[id] || 0) + n; if (p.inventory[id] <= 0) delete p.inventory[id] }
function itemCount(p, id) { return p.inventory?.[id] || 0 }
function bar(cur, max, n = 10) { const f = Math.max(0, Math.min(n, Math.round((cur / Math.max(max, 1)) * n))); return '▰'.repeat(f) + '▱'.repeat(n - f) }
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID')
const fmtDur = (ms) => { ms = Math.max(0, ms); const h = Math.floor(ms / 3600000); const m = Math.floor((ms % 3600000) / 60000); const s = Math.floor((ms % 60000) / 1000); return h ? `${h}j ${m}m` : m ? `${m}m ${s}d` : `${s}d` }
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const shortId = (jid) => String(jid || '').split('@')[0]

const SENTENCES = [
  'Buah kesukaanku adalah mangga harum manis',
  'Kucing hitam melompat pagar di malam hari',
  'Aku suka makan nasi goreng pedas di pagi hari',
  'Bunga mawar mekar indah di taman belakang rumah',
  'Pelangi muncul setelah hujan reda di sore hari',
  'Burung elang terbang tinggi mencari mangsa',
  'Anak kecil tertawa bahagia di taman bermain',
  'Sopir taksi menepi di pinggir jalan raya',
  'Roket meluncur tinggi menembus lapisan atmosfer',
  'Ikan hiu berenang cepat di lautan dalam',
  'Jangan lupa makan sebelum berangkat sekolah',
  'Guru kami sangat baik dan sabar mengajar',
  'Robot masa depan bisa membantu pekerjaan rumah',
  'Kopi hangat di pagi hari sangat menyegarkan',
  'Lampu jalan menyala terang sepanjang malam',
  'Musim semi membawa keindahan alam yang luar biasa',
  'Harimau berlari cepat mengejar mangsanya',
  'Buku cerita ini sangat menarik untuk dibaca',
  'Sepeda motor melaju kencang di jalanan lurus',
  'Es krim coklat meleleh di terik matahari siang'
]
const __race = globalThis.__raraGameBRace || (globalThis.__raraGameBRace = {})
function getRace(chat) {
  if (!__race[chat]) __race[chat] = { active: false, players: [], sentence: '', startedAt: null, winner: null, phase: 'idle' }
  return __race[chat]
}
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const args = text ? text.split(/\s+/) : []
  const sub = (args[0] || '').toLowerCase()
  try {
    const gid = m.chat || ''
    const sender = m.sender || m.chat
    const game = getRace(gid)
    if (sub === 'start') {
      if (game.active) return m.reply('Race sudah berjalan!')
      game.active = true; game.players = []; game.sentence = ''; game.phase = 'join'; game.winner = null
      return m.reply(`🏁 *TYPING RACE DIMULAI!*\n\nKetik ${p}typingrace join untuk ikut\nMinimal 2 player. Setelah semua join, ketik ${p}typingrace go`)
    }
    if (sub === 'join') {
      if (!game.active || game.phase !== 'join') return m.reply(`Belum ada race. Ketik ${p}typingrace start`)
      if (game.players.includes(sender)) return m.reply('❌ Sudah join!')
      game.players.push(sender)
      return m.reply(`@${shortId(sender)} joined!\nPeserta: ${game.players.length} orang\nKetik ${p}typingrace go untuk mulai!`)
    }
    if (sub === 'go') {
      if (!game.active || game.phase !== 'join') return m.reply('❌ Tidak dalam fase join.')
      if (game.players.length < 2) return m.reply('Minimal 2 player untuk mulai!')
      game.sentence = pick(SENTENCES)
      game.startedAt = Date.now()
      game.phase = 'racing'
      return m.reply(`🏁 *GO! Ketik kalimat ini persis sama:*\n\n"${game.sentence}"\n\nKetik ${p}typingrace done <kalimat di atas>`)
    }
    if (sub === 'done') {
      if (!game.active || game.phase !== 'racing') return m.reply(`Belum ada race berjalan. Ketik ${p}typingrace start`)
      if (!game.players.includes(sender)) return m.reply('Kamu tidak ikut race ini.')
      const typed = args.slice(1).join(' ').trim()
      if (!typed) return m.reply(`Cara: ${p}typingrace done <kalimat>`)
      if (typed === game.sentence) {
        const secs = ((Date.now() - game.startedAt) / 1000).toFixed(1)
        game.phase = 'done'; game.winner = sender; game.active = false
        const rpg = getRpg(m)
        addGold(rpg, 50); addExp(rpg, 30)
        return m.reply(`🏆 *@${shortId(sender)} MENANG!*\n\nWaktu: ${secs} detik\n+50 gold, +30 EXP!`)
      }
      return m.reply('SALAH! Ketik persis sama.')
    }
    if (sub === 'stop') {
      if (!game.active) return m.reply('Tidak ada race berjalan.')
      game.active = false; game.phase = 'idle'
      return m.reply('Race dihentikan.')
    }
    if (sub === 'leaderboard' || sub === 'top') {
      return m.reply('🏆 Leaderboard typing race belum tersedia di rewrite ini — pemenang terakhir dicatat per race saja.')
    }
    return m.reply(`⌨️ *TYPING RACE*\n\n${p}typingrace start — buat race\n${p}typingrace join — ikut race\n${p}typingrace go — mulai (min 2 player)\n${p}typingrace done <kalimat> — kirim jawaban\n${p}typingrace stop — hentikan race`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'typingrace',
  alias: ['typi', 'typn'],
  category: 'rpg',
  description: 'typingrace — balap mengetik (start/join/go/done/stop)',
  usage: 'typingrace — balap mengetik (start/join/go/done/stop)',
  isOwner: false
}


handler.command = ["typingrace", "typingracegroup", "typi", "typn"]
handler.help = ['typingrace — balap mengetik (start/join/go/done/stop)']
handler.tags = ['rpg']

module.exports = handler