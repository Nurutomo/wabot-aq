// Migrated from plugins-foreign/rara-rewrite/rara-otherA-grouppet.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-grouppet.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-grouppet.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aigrouppet.js): pet virtual kolaboratif grup
// — tumbuh dari aktivitas, bisa diberi makan / dibelai / diganti nama, punya
// level, HP, lapar, mood, dan tahap evolusi. Ditulis ulang dari nol dengan
// penyimpanan in-memory per grup. BATASAN: tanpa hook pesan, EXP hanya naik
// lewat command feed/play (bukan dari tiap pesan grup).
const COMMANDS = ['aigrouppet', 'grouppet']

const config = {
  name: 'aigrouppet',
  alias: ['grouppet', 'aigr', 'grpp'],
  category: 'smart',
  description: 'Pet virtual grup — beri makan, belai, dan besarkan bersama',
  usage: 'grouppet | grouppet feed | grouppet pet | grouppet rename <nama> | grouppet stats | grouppet reset'
}

const STAGES = [
  { name: 'Telur', emoji: '🥚', minLevel: 0, desc: 'Pet belum menetas' },
  { name: 'Bayi', emoji: '🐣', minLevel: 1, desc: 'Baru menetas, butuh perhatian' },
  { name: 'Anak', emoji: '🐥', minLevel: 5, desc: 'Sudah mulai aktif' },
  { name: 'Remaja', emoji: '🐤', minLevel: 15, desc: 'Tumbuh sehat dengan grup' },
  { name: 'Dewasa', emoji: '🦅', minLevel: 30, desc: 'Pet kuat dan mandiri' },
  { name: 'Legendaris', emoji: '🐉', minLevel: 60, desc: 'Pet puncak evolusi' }
]
const pets = new Map() // gid -> pet

function getPet(gid) {
  if (!pets.has(gid)) {
    pets.set(gid, {
      name: 'Rara Pet', level: 0, exp: 0, hp: 100, maxHp: 100,
      hunger: 0, mood: 'happy', lastActive: Date.now(),
      totalMessages: 0, milestones: [], fedBy: {}
    })
  }
  return pets.get(gid)
}
function getStage(level) {
  let stage = STAGES[0]
  for (const s of STAGES) if (level >= s.minLevel) stage = s
  return stage
}
function expNeeded(level) { return 10 + level * 15 }
function applyDecay(pet) {
  const hours = (Date.now() - pet.lastActive) / 3600000
  if (hours >= 1) {
    pet.hunger = Math.min(100, pet.hunger + Math.floor(hours * 2))
    if (pet.hunger > 70) pet.mood = 'hungry'
    else if (pet.hunger > 40) pet.mood = 'okay'
    pet.lastActive = Date.now()
  }
}
function addExp(pet, amount) {
  pet.exp += amount
  let leveled = false
  while (pet.exp >= expNeeded(pet.level)) {
    pet.exp -= expNeeded(pet.level)
    pet.level += 1
    leveled = true
  }
  return leveled
}
function moodEmoji(mood) {
  return { happy: '😄', okay: '😐', hungry: '😢', sleepy: '😴' }[mood] || '😄'
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const gid = m.chat
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  const isGroup = !!m.isGroup || String(gid || '').endsWith('@g.us')
  if (!isGroup) {
    await m.reply('👥 Group pet hanya bisa dipakai di grup.')
    return
  }
  const pet = getPet(gid)
  applyDecay(pet)
  pet.totalMessages += 1

  if (!sub || sub === 'status' || sub === 'cek') {
    const stage = getStage(pet.level)
    await m.reply(
      `${stage.emoji} *${pet.name}* — ${stage.name}\n` +
      `${stage.desc}\n\n` +
      `▪ Level: ${pet.level} (EXP ${pet.exp}/${expNeeded(pet.level)})\n` +
      `▪ HP: ${pet.hp}/${pet.maxHp}\n` +
      `▪ Lapar: ${pet.hunger}/100\n` +
      `▪ Mood: ${moodEmoji(pet.mood)} ${pet.mood}\n` +
      `▪ Total interaksi: ${pet.totalMessages}\n\n` +
      `Perintah: ${p}grouppet feed · ${p}grouppet pet · ${p}grouppet rename <nama>`
    )
    return
  }
  if (sub === 'feed' || sub === 'makan' || sub === 'kasihmakan') {
    if (pet.hunger <= 0) {
      await m.reply(`${pet.name} sedang tidak lapar. Coba lagi nanti ya!`)
      return
    }
    const before = pet.level
    pet.hunger = Math.max(0, pet.hunger - 30)
    pet.hp = Math.min(pet.maxHp, pet.hp + 10)
    pet.mood = 'happy'
    pet.fedBy[m.sender] = (pet.fedBy[m.sender] || 0) + 1
    const leveled = addExp(pet, 5)
    pet.lastActive = Date.now()
    await m.reply(
      `🍖 Kamu memberi makan ${pet.name}!\n\n` +
      `▪ Lapar: ${pet.hunger}/100\n` +
      `▪ HP: ${pet.hp}/${pet.maxHp}\n` +
      `▪ EXP +5\n` +
      (leveled ? `\n🎉 *LEVEL UP!* ${pet.name} sekarang level ${pet.level} — ${getStage(pet.level).emoji} ${getStage(pet.level).name}` : '')
    )
    return
  }
  if (sub === 'pet' || sub === 'belai' || sub === 'play') {
    const leveled = addExp(pet, 3)
    pet.mood = 'happy'
    pet.hp = Math.min(pet.maxHp, pet.hp + 5)
    pet.lastActive = Date.now()
    await m.reply(
      `🤗 Kamu membelai ${pet.name}. Dia senang!\n\n` +
      `▪ Mood: 😄 happy\n` +
      `▪ EXP +3 (level ${pet.level})\n` +
      (leveled ? `\n🎉 *LEVEL UP!* ${pet.name} sekarang level ${pet.level} — ${getStage(pet.level).emoji} ${getStage(pet.level).name}` : '')
    )
    return
  }
  if (sub === 'rename' || sub === 'namain') {
    const name = args.slice(1).join(' ').trim()
    if (!name) { await m.reply(`Format: ${p}grouppet rename <nama baru>`); return }
    if (name.length > 30) { await m.reply('Nama maksimal 30 karakter.'); return }
    const old = pet.name
    pet.name = name
    await m.reply(`✏️ Pet grup diganti namanya: ${old} → *${name}*`)
    return
  }
  if (sub === 'stats' || sub === 'statistik') {
    const stage = getStage(pet.level)
    const feeders = Object.entries(pet.fedBy).sort((a, b) => b[1] - a[1]).slice(0, 5)
    const lines = [
      `📊 *STATISTIK ${pet.name.toUpperCase()}*`, '',
      `▪ Tahap: ${stage.emoji} ${stage.name} (level ${pet.level})`,
      `▪ EXP: ${pet.exp}/${expNeeded(pet.level)}`,
      `▪ HP: ${pet.hp}/${pet.maxHp}`,
      `▪ Lapar: ${pet.hunger}/100`,
      `▪ Mood: ${moodEmoji(pet.mood)} ${pet.mood}`,
      `▪ Total interaksi: ${pet.totalMessages}`
    ]
    if (feeders.length) {
      lines.push('', '🏆 *Pemberi makan terbanyak:*')
      feeders.forEach(([jid, n], i) => lines.push(`${i + 1}. ${jid.split('@')[0]} — ${n}x`))
    }
    lines.push('', '_EXP naik lewat feed/play. Tanpa hook pesan, aktivitas chat biasa belum menambah EXP._')
    await m.reply(lines.join('\n'))
    return
  }
  if (sub === 'reset') {
    if (!(m.isAdmin || m.isOwner || m.isROwner)) { await m.reply('❌ Khusus admin/owner.'); return }
    pets.delete(gid)
    await m.reply('🥚 Pet grup direset. Pet baru akan menetas saat ada yang memanggil .grouppet lagi.')
    return
  }
  await m.reply(`❌ Sub-perintah tidak dikenal.\nKetik ${p}grouppet untuk status pet.`)
}

handler.command = [...COMMANDS, "aigr", "grpp"]
handler.help = ['grouppet', 'grouppet feed', 'grouppet stats']
handler.tags = ['smart']

module.exports = handler