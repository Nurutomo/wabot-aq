// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/src/lib/xorizn-level.js -> lib/xorizn/xorizn-level.js.
// Format sumber: lib/other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim level RPG untuk plugin xorizn-bot — Stage 10 Batch C (2026-11-29).
// Menggantikan src/engine/nimbus/src/lib/xorizn-level.js asli. Rumus level
// dipertahankan (EXP_PER_LEVEL 10000, level = floor(exp/10000)+1, role sama,
// user.rpg.level + maxHealth/maxMana/maxStamina naik per level).
//
// Penyimpangan dari sumber (disengaja):
// - TIDAK ada kartu level-up bergambar: sumber memakai @napi-rs/canvas
//   (TIDAK terinstal di target) + sock.sendMedia + sock.profilePictureUrl
//   (keduanya TIDAK ada di LegacyClient). Notifikasi level-up di sini hanya
//   teks via m.reply (dengan mention pengirim).
// - Level RPG tinggal di user.rpg.level; user.level target (default 0,
//   dipakai gate plugin.level dispatcher) TIDAK disentuh.
// - Toggle notifikasi: sumber memeriksa user.settings.levelupNotif, sedangkan
//   plugin .leveluprpg menyetel user.settings.rpgLevelupNotif (bug nama di
//   sumber). Shim ini menghormati KEDUANYA: bila salah satunya false, diam.

const EXP_PER_LEVEL = 10000

function calculateLevel(exp) {
  return Math.floor(exp / EXP_PER_LEVEL) + 1
}

function expForLevel(level) {
  return (level - 1) * EXP_PER_LEVEL
}

function getRole(level) {
  if (level >= 100) return '🐉 Mythic'
  if (level >= 80) return '⚔️ Legend'
  if (level >= 60) return '💜 Epic'
  if (level >= 40) return '💪 Grandmaster'
  if (level >= 20) return '🎖️ Master'
  if (level >= 10) return '⭐ Elite'
  return '🛡️ Warrior'
}

function _mentionJid(m) {
  const s = String((m && m.sender) || '')
  if (!s) return null
  return s.includes('@') ? s : s + '@s.whatsapp.net'
}

async function checkAndNotifyLevelUp(sock, m, db, user, oldExp, newExp) {
  if (!user) return { leveledUp: false, notified: false, oldLevel: 1, newLevel: 1 }
  if (!user.rpg) user.rpg = {}
  const oldLevel = calculateLevel(oldExp)
  const newLevel = calculateLevel(newExp)
  if (newLevel <= oldLevel) {
    return { leveledUp: false, notified: false, oldLevel, newLevel: oldLevel }
  }
  user.rpg.level = newLevel
  user.rpg.maxHealth = 100 + (newLevel - 1) * 10
  user.rpg.maxMana = 100 + (newLevel - 1) * 5
  user.rpg.maxStamina = 100 + (newLevel - 1) * 5
  user.rpg.health = user.rpg.maxHealth
  user.rpg.mana = user.rpg.maxMana
  user.rpg.stamina = user.rpg.maxStamina
  try { if (db && typeof db.save === 'function') await db.save() } catch {}
  const notifOff = user.settings && (user.settings.levelupNotif === false || user.settings.rpgLevelupNotif === false)
  if (notifOff) return { leveledUp: true, notified: false, oldLevel, newLevel }
  const role = getRole(newLevel)
  const prefix = (m && m.prefix) || '.'
  const txt = `🎊 *SELAMAT!*\n\nLevel kamu bertambah ${newLevel - oldLevel}\n🥗 Level kamu sekarang *${newLevel}*\n\nSekarang kamu berada di rank *${role}*\n\nMau cek detail level? Ketik _${prefix}level_\n\nSering-seringlah berinteraksi dengan bot agar level kamu bertambah!`
  try {
    const jid = _mentionJid(m)
    if (m && typeof m.reply === 'function') {
      await m.reply(txt, m.chat, jid ? { mentions: [jid] } : {})
    } else if (sock && typeof sock.reply === 'function') {
      await sock.reply(m.chat, txt)
    }
    return { leveledUp: true, notified: true, oldLevel, newLevel }
  } catch {
    return { leveledUp: true, notified: false, oldLevel, newLevel }
  }
}

async function addExpWithLevelCheck(sock, m, db, user, expAmount) {
  if (!user) return { leveledUp: false, notified: false, oldLevel: 1, newLevel: 1 }
  if (!user.rpg) user.rpg = {}
  const oldExp = user.exp || 0
  const newExp = db.updateExp(m.sender, expAmount)
  user.exp = newExp
  const result = await checkAndNotifyLevelUp(sock, m, db, user, oldExp, newExp)
  try { db.setUser(m.sender, { rpg: user.rpg }) } catch {}
  return result
}

module.exports = { calculateLevel, expForLevel, getRole, checkAndNotifyLevelUp, addExpWithLevelCheck };
