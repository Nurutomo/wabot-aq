// [Migrasi RYO 2026-11-30] GABUNG: plugins-foreign/RYO-YAMADA-MD/plugins/rpg/ceklevel.js
// (.ceklvl, info level/XP sederhana) digabung ke sini — fungsi SAMA, implementasi lokal
// lebih lengkap (progress bar + target mention); perintah 'ceklvl' dipertahankan.
// [Stage 14 Batch A 2026-11-29] Tulis ulang (CJS) dari richbot
// plugins/user/level.js. Perbedaan dari sumber: TIDAK memakai database dan
// sistem pangkat Astral richbot (EXP_PER_LEVEL, claimlevel, boostexp, bonus
// koin/energi tidak ada di target); progres dihitung dari lib/levelling.js
// target + global.db.data.users (exp/level). Alias 'level' DIBUANG (bentrok
// plugins/xp/levelup.js) dan 'pangkat' DIBUANG (bentrok tools/mathkit2.js).
// Perintah: .ceklevel / .lvl / .rank
let levelling = require('../../lib/levelling')
let handler = async (m, { usedPrefix }) => {
  let target = (m.mentionedJid && m.mentionedJid[0]) || (m.quoted && m.quoted.sender) || m.sender
  let user = global.db.data.users[target]
  if (!user) return m.reply('❌ Data user tidak ditemukan.')
  let exp = Number(user.exp) || 0
  let level = Number(user.level) || 0
  let { min, max, xp } = levelling.xpRange(level, global.multiplier)
  let expInLevel = Math.max(0, exp - min)
  let pct = xp > 0 ? Math.min(100, Math.floor((expInLevel / xp) * 100)) : 0
  let filled = Math.floor(pct / 10)
  let bar = '█'.repeat(filled) + '░'.repeat(10 - filled)
  let name = user.name || (target === m.sender ? (m.pushName || 'Kamu') : target.split('@')[0])
  let txt =
    `╭─── ❖ 『 📊 *LEVEL & RANK* 』 ❖\n` +
    `│ 👤 *User:* @${target.split('@')[0]}\n` +
    `│ 📛 *Nama:* *${name}*\n` +
    `├─── ❖ 『 📈 *PROGRES* 』 ❖\n` +
    `│ 📈 *Level Saat Ini:* *Lv.${level}*\n` +
    `│ ✨ *Total EXP:* ${exp.toLocaleString('id-ID')} XP\n` +
    `│ 🔋 *Progres Level ${level + 1}:*\n` +
    `│ [${bar}] *${pct}%*\n` +
    `│ ◦ _${expInLevel.toLocaleString('id-ID')} / ${xp.toLocaleString('id-ID')} XP (Kurang ${(max - exp).toLocaleString('id-ID')} XP)_\n` +
    `╰──────────────────────────❖\n` +
    `_Gunakan ${usedPrefix}levelup untuk naik level bila EXP sudah cukup._`
  await m.reply(txt, m.chat, { mentions: [target] })
}
handler.help = ['ceklevel [@user]', 'ceklvl']
handler.tags = ['xp']
handler.command = /^(ceklevel|lvl|rank|cekl|ceklvl)$/i
module.exports = handler
