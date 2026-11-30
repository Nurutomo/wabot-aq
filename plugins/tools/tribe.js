// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-tribe.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-tribe.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-tribe.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: tribe (plugins/smart/tribe.js) — game tribe: buat/gabung/
// keluar tribe, serang tribe musuh, kumpulkan resource, lihat info & list.
// State di global.db bot (fallback memori). Angka & aturan ditulis dari nol.
const MEM = (globalThis.__raraOtherTools || (globalThis.__raraOtherTools = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherTools || typeof d.raraOtherTools !== 'object') d.raraOtherTools = {}
      return d.raraOtherTools
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const phone = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')
const MAX_MEMBERS = 10
const ATTACK_COST = 20

const config = {
  name: 'tribe',
  alias: ['tribe'],
  category: 'other',
  description: 'Game tribe: create, join, attack, gather',
  usage: '.tribe create <nama> | .tribe join <nama> | .tribe leave | .tribe list | .tribe info | .tribe attack <nama> | .tribe gather | .tribe top'
}
function myTribe(box, jid) {
  return Object.values(box.tribes).find((t) => t.members.includes(jid)) || null
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = esc(ctx.text ?? '')
  const s = store()
  if (!s.tribe) s.tribe = { tribes: {} }
  const box = s.tribe
  const [subRaw, ...restArr] = text.split(' ')
  const sub = (subRaw || '').toLowerCase()
  const arg = esc(restArr.join(' '))
  const HELP = '🏕️ *Tribe*\n\n' + p + 'tribe create <nama> — buat tribe (maks. 20 huruf)\n' + p + 'tribe join <nama> — gabung tribe\n' + p + 'tribe leave — keluar dari tribe\n' + p + 'tribe list — daftar tribe\n' + p + 'tribe info — info tribemu\n' + p + 'tribe attack <nama> — serang tribe lain (biaya ' + ATTACK_COST + ' resource)\n' + p + 'tribe gather — kumpulkan resource (+10-30)\n' + p + 'tribe top — peringkat tribe'

  if (!sub || sub === 'help' || sub === 'menu') return m.reply(HELP)

  if (sub === 'create') {
    if (myTribe(box, m.sender)) return m.reply('🏕️ Kamu sudah di tribe. Keluar dulu: ' + p + 'tribe leave.')
    if (!arg || arg.length > 20) return m.reply('🏕️ Format: ' + p + 'tribe create <nama max 20 huruf>')
    const key = arg.toLowerCase()
    if (box.tribes[key]) return m.reply('🏕️ Nama tribe sudah dipakai.')
    box.tribes[key] = { name: arg, leader: m.sender, members: [m.sender], territory: 3, resources: 100, attackPower: 10, defensePower: 10, wins: 0, losses: 0, createdAt: Date.now() }
    saveDb()
    return m.reply('🏕️ Tribe "' + arg + '" dibuat!\nLeader: @' + phone(m.sender) + '\nTerritory: 3 | Resources: 100\nKetik ' + p + 'tribe info untuk cek.', { mentions: [m.sender] })
  }

  if (sub === 'join') {
    if (myTribe(box, m.sender)) return m.reply('🏕️ Kamu sudah di tribe. Keluar dulu: ' + p + 'tribe leave.')
    if (!arg) return m.reply('🏕️ Format: ' + p + 'tribe join <nama tribe>')
    const t = box.tribes[arg.toLowerCase()]
    if (!t) return m.reply('🏕️ Tribe tidak ditemukan. Ketik ' + p + 'tribe list.')
    if (t.members.length >= MAX_MEMBERS) return m.reply('🏕️ Tribe penuh (max ' + MAX_MEMBERS + ' member).')
    t.members.push(m.sender)
    t.attackPower += 2; t.defensePower += 2
    saveDb()
    return m.reply('🏕️ Bergabung dengan "' + t.name + '"!\nMembers: ' + t.members.length + '/' + MAX_MEMBERS + '\nAttack: ' + t.attackPower + ' | Defense: ' + t.defensePower)
  }

  if (sub === 'leave') {
    const t = myTribe(box, m.sender)
    if (!t) return m.reply('🏕️ Kamu tidak di tribe manapun.')
    t.members = t.members.filter((x) => x !== m.sender)
    if (t.members.length === 0) {
      delete box.tribes[t.name.toLowerCase()]
      saveDb()
      return m.reply('🏕️ Keluar dari "' + t.name + '". Tribe bubar (0 member).')
    }
    if (t.leader === m.sender) {
      t.leader = t.members[0]
      saveDb()
      return m.reply('🏕️ Keluar dari "' + t.name + '". Leader baru: @' + phone(t.leader), { mentions: [t.leader] })
    }
    saveDb()
    return m.reply('🏕️ Kamu keluar dari "' + t.name + '".')
  }

  if (sub === 'list') {
    const all = Object.values(box.tribes)
    if (!all.length) return m.reply('🏕️ Belum ada tribe. Buat dengan ' + p + 'tribe create <nama>.')
    const lines = all.map((t, i) => (i + 1) + '. ' + t.name + ' — ' + t.members.length + '/' + MAX_MEMBERS + ' member, ⚔️' + t.attackPower + ' 🛡️' + t.defensePower)
    return m.reply('🏕️ *Daftar Tribe*\n\n' + lines.join('\n'))
  }

  if (sub === 'info') {
    const t = myTribe(box, m.sender)
    if (!t) return m.reply('🏕️ Kamu tidak di tribe. Ketik ' + p + 'tribe create/join.')
    return m.reply('🏕️ *Tribe: ' + t.name + '*\n\nLeader: @' + phone(t.leader) + '\nMembers: ' + t.members.length + '/' + MAX_MEMBERS + '\nTerritory: ' + t.territory + ' | Resources: ' + t.resources + '\nAttack: ' + t.attackPower + ' | Defense: ' + t.defensePower + '\nMenang: ' + t.wins + ' • Kalah: ' + t.losses, { mentions: [t.leader] })
  }

  if (sub === 'gather') {
    const t = myTribe(box, m.sender)
    if (!t) return m.reply('🏕️ Kamu tidak di tribe.')
    const gain = Math.floor(Math.random() * 21) + 10
    t.resources += gain
    saveDb()
    return m.reply('🌿 Kamu mengumpulkan +' + gain + ' resource untuk "' + t.name + '".\nTotal resource: ' + t.resources)
  }

  if (sub === 'attack') {
    const mine = myTribe(box, m.sender)
    if (!mine) return m.reply('🏕️ Kamu tidak di tribe.')
    if (!arg) return m.reply('🏕️ Format: ' + p + 'tribe attack <nama tribe musuh>')
    const target = box.tribes[arg.toLowerCase()]
    if (!target || target === mine) return m.reply('🏕️ Tribe target tidak ditemukan atau itu tribe sendiri.')
    if (mine.resources < ATTACK_COST) return m.reply('🏕️ Resources tidak cukup! Butuh ' + ATTACK_COST + ', punya ' + mine.resources + '.')
    mine.resources -= ATTACK_COST
    const attackRoll = Math.random() * mine.attackPower
    const defenseRoll = Math.random() * target.defensePower
    if (attackRoll > defenseRoll) {
      const loot = Math.floor(Math.random() * 30) + 10
      mine.resources += loot
      mine.wins++; target.losses++
      if (target.territory > 1) { target.territory--; mine.territory++ }
      saveDb()
      return m.reply('⚔️ *Tribe War — MENANG!*\n\n"' + mine.name + '" menyerang "' + target.name + '"!\nSerangan ' + attackRoll.toFixed(1) + ' vs pertahanan ' + defenseRoll.toFixed(1) + '\nLoot: +' + loot + ' resource\nTerritory: ' + mine.territory)
    }
    target.wins++; mine.losses++
    saveDb()
    return m.reply('⚔️ *Tribe War — KALAH*\n\n"' + mine.name + '" menyerang "' + target.name + '"!\nSerangan ' + attackRoll.toFixed(1) + ' vs pertahanan ' + defenseRoll.toFixed(1) + '\nTribe musuh bertahan. Coba lagi nanti!')
  }

  if (sub === 'top') {
    const all = Object.values(box.tribes).sort((a, b) => (b.wins - b.losses) - (a.wins - a.losses))
    if (!all.length) return m.reply('🏕️ Belum ada tribe.')
    const lines = all.map((t, i) => (i + 1) + '. ' + t.name + ' — ' + t.wins + 'W/' + t.losses + 'L, territory ' + t.territory)
    return m.reply('🏆 *Top Tribe*\n\n' + lines.join('\n'))
  }

  return m.reply(HELP)
}

handler.command = ['tribe']
handler.help = ['tribe create <nama>', 'tribe join <nama>', 'tribe attack <nama>', 'tribe gather', 'tribe info']
handler.tags = ['other']
module.exports = handler