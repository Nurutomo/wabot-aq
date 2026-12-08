// Migrated from plugins-foreign/rara-rewrite/rara-gameB-working.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-gameB-working.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-gameB-working.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: plugins/rpg/working.js — Bekerja per job/profesi (19 pilihan, energi 15, CD 5 mnt, gaji Rp + gold + EXP). Alias kerja di-drop (bentrok). Mode cheat infinite TIDAK ditulis ulang (fitur curang).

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

const WORK_ENERGY = 15
const WORK_COOLDOWN = 5 * 60 * 1000
const JOB_FLAVOR = {
  novice: ['membersihkan halaman', 'membantu warga', 'mengantar barang'],
  warrior: ['menjaga keamanan desa', 'berpatroli', 'melatih rekrutan'],
  mage: ['meneliti mantra baru', 'mengajar sihir', 'meramal nasib'],
  archer: ['berburu hama', 'menjaga perbatasan', 'melatih tembak'],
  assassin: ['misi penyamaran', 'mengumpulkan intel', 'misi senyap'],
  tank: ['menjaga gerbang', 'mengangkut batu', 'melindungi pedagang'],
  healer: ['mengobati penduduk', 'meracik ramuan', 'merawat luka'],
  berserker: ['menebang pohon', 'memecah batu', 'bertarung arena']
}
const JOB_PAY = { novice: 15000, warrior: 25000, mage: 30000, archer: 25000, assassin: 35000, tank: 25000, healer: 30000, berserker: 30000 }
const JOB_CHOICES = {
  pemula: 'novice', novice: 'novice', petarung: 'warrior', warrior: 'warrior', penyihir: 'mage', mage: 'mage',
  pemanah: 'archer', archer: 'archer', pembunuh: 'assassin', assassin: 'assassin', tank: 'tank',
  tabib: 'healer', healer: 'healer', berserker: 'berserker',
  penebang: 'penebang', nebang: 'penebang', petani: 'petani', tani: 'petani', farmer: 'petani',
  penambang: 'penambang', tambang: 'penambang', miner: 'penambang', nelayan: 'nelayan', fisherman: 'nelayan',
  kantor: 'kantor', office: 'kantor', karyawan: 'kantor', dokter: 'dokter', doctor: 'dokter',
  guru: 'guru', teacher: 'guru', polisi: 'polisi', police: 'polisi', pilot: 'pilot',
  chef: 'chef', koki: 'chef', programmer: 'programmer', coder: 'programmer', dev: 'programmer'
}
const PROFESI_PAY = { penebang: 20000, petani: 22000, penambang: 30000, nelayan: 25000, kantor: 40000, dokter: 60000, guru: 35000, polisi: 38000, pilot: 55000, chef: 32000, programmer: 50000 }
const PROFESI_FLAVOR = {
  penebang: ['menebang pohon jati', 'mengangkut kayu gelondongan', 'membersihkan semak'],
  petani: ['memanen padi', 'menyiram kebun sayur', 'memupuk tanaman'],
  penambang: ['menggali bijih besi', 'memecah batu bara', 'menyaring emas'],
  nelayan: ['menjala ikan di laut', 'memperbaiki jaring', 'menjual tangkapan'],
  kantor: ['menyusun laporan', 'rapat dengan klien', 'mengurus arsip'],
  dokter: ['memeriksa pasien', 'menangani gawat darurat', 'menulis resep'],
  guru: ['mengajar murid', 'memeriksa PR', 'membuat soal ujian'],
  polisi: ['berpatroli di jalan', 'mengatur lalu lintas', 'menilang pelanggar'],
  pilot: ['menerbangkan pesawat', 'cek pra-penerbangan', 'mendarat mulus'],
  chef: ['memasak untuk tamu', 'meracik menu baru', 'menghias hidangan'],
  programmer: ['menulis kode', 'memperbaiki bug', 'deploy ke server']
}
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim().toLowerCase()
  try {
    const rpg = getRpg(m)
    const menu = () => {
      const jobs = ['pemula', 'petarung', 'penyihir', 'pemanah', 'pembunuh', 'tank', 'tabib', 'berserker']
      const profesi = Object.keys(PROFESI_PAY)
      return [
        '💼 *MENU KERJA*', '',
        'Job RPG:', ...jobs.map((j) => `• ${p}working ${j}`),
        '', 'Profesi:', ...profesi.map((j) => `• ${p}working ${j}`),
        '', `💡 Contoh: ${p}working pemula | ${p}working dokter`,
        `📌 Job kamu: ${rpg.job} (Lv.${rpg.jobLevel || 1})`,
        '📌 Reward naik seiring job level'
      ].join('\n')
    }
    if (!text || !JOB_CHOICES[text]) return m.reply(menu())
    const chosen = JOB_CHOICES[text]
    if ((rpg.energy || 0) < WORK_ENERGY) return m.reply(`Energi kurang! Butuh *${WORK_ENERGY} energy*. Energy kamu: *${rpg.energy}/${rpg.maxEnergy}*\nGunakan .heal untuk recover.`)
    const cd = (rpg.lastWork || 0) + WORK_COOLDOWN - Date.now()
    if (cd > 0) return m.reply(`Cooldown kerja tersisa *${fmtDur(cd)}*`)
    rpg.energy -= WORK_ENERGY
    rpg.lastWork = Date.now()
    const isProfesi = !!PROFESI_PAY[chosen]
    const flavors = isProfesi ? PROFESI_FLAVOR[chosen] : JOB_FLAVOR[chosen]
    const flavor = pick(flavors)
    const basePay = isProfesi ? PROFESI_PAY[chosen] : JOB_PAY[chosen]
    const jobLv = rpg.jobLevel || 1
    const cashGain = Math.floor(basePay * (1 + 0.1 * (jobLv - 1)))
    const goldGain = 20 + Math.floor(Math.random() * 31)
    const expGain = 20 + Math.floor(Math.random() * 21)
    rpg.cash = (rpg.cash || 0) + cashGain
    addGold(rpg, goldGain)
    addExp(rpg, expGain)
    rpg.jobExp = (rpg.jobExp || 0) + 10
    if (rpg.jobExp >= 50 * jobLv) { rpg.jobExp = 0; rpg.jobLevel = jobLv + 1 }
    return m.reply(`💼 *GAJIAN!* — ${chosen}\n\nKamu ${flavor}.\n\n💵 Gaji: ${rp(cashGain)}\n🪙 Gold: +${goldGain}\n✨ EXP: +${expGain}\n⚡ Energi: ${rpg.energy}/${rpg.maxEnergy}\n💼 Job: ${rpg.job} (Lv.${rpg.jobLevel})`)
  } catch (e) { await m.reply('❌ Terjadi error: ' + String(e?.message || e).slice(0, 120)) }
}

const config = {
  name: 'working',
  alias: ['wrkn'],
  category: 'rpg',
  description: 'working <job> — bekerja (15 energi, CD 5 mnt)',
  usage: 'working <job> — bekerja (15 energi, CD 5 mnt)',
  isOwner: false
}


handler.command = ["working", "wrkn"]
handler.help = ['working <job> — bekerja (15 energi, CD 5 mnt)']
handler.tags = ['rpg']

module.exports = handler