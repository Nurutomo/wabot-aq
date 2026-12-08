// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/src/lib/features/elysia-roleplay.js -> lib/rich-elysia-roleplay.js.
// [Stage 14 Batch E 2026-11-29] Port elysia-roleplay.js richbot ke wabot-aq.
// Perubahan dari sumber:
// - getDatabase() richbot (../data/database.js) diganti helper lokal ke
//   global.db.data.users target; skor RP disimpan di user.rpStats
//   (bukan mata uang/exp/limit ekonomi target).
// - fetchAnimeReaction: nekos.best dulu (api.waifu.pics mati dari VPS, 000),
//   waifu.pics sebagai fallback.
// - Header promo author (situs + channel) dihapus.
const axios = require('axios')

const DEFAULT_RP = {
  mood: "✨ Santai",
  affection: 0,
  given: 0,
  received: 0,
  counts: {},
};

function _getUser(jid) {
  if (!globalThis.db?.data) return null
  const users = globalThis.db.data.users || (globalThis.db.data.users = {})
  const key = String(jid || '')
  if (!key) return null
  if (!users[key] || typeof users[key] !== 'object') users[key] = {}
  return users[key]
}

function getRpStats(jid) {
  const user = _getUser(jid)
  const rp = user?.rpStats && typeof user.rpStats === "object" ? user.rpStats : {}
  return {
    mood: rp.mood || DEFAULT_RP.mood,
    affection: Number(rp.affection || 0),
    given: Number(rp.given || 0),
    received: Number(rp.received || 0),
    counts: rp.counts && typeof rp.counts === "object" ? { ...rp.counts } : {},
  }
}

function saveRpStats(jid, rpStats) {
  const user = _getUser(jid)
  if (!user) return
  user.rpStats = rpStats
}

function getRpTitle(affection = 0) {
  if (affection >= 200) return "🌸 Elysian Soulmate"
  if (affection >= 100) return "💖 Starlight Sweetheart"
  if (affection >= 50) return "✨ Crystal Companion"
  if (affection >= 20) return "🌷 Warm Friend"
  return "🌱 Newcomer"
}

function resolveRpTarget(m) {
  const mentioned =
    (Array.isArray(m.mentionedJid) && m.mentionedJid[0]) ||
    (Array.isArray(m.mentions) && m.mentions[0]) ||
    null
  if (mentioned) return mentioned
  if (m.quoted?.sender) return m.quoted.sender
  return null
}

async function fetchAnimeReaction(action) {
  const waifuMap = {
    hug: "hug",
    pat: "pat",
    kiss: "kiss",
    slap: "slap",
    cuddle: "cuddle",
    bonk: "bonk",
    poke: "poke",
    bite: "bite",
    dance: "dance",
    blush: "blush",
  }
  const endpoint = waifuMap[action] || "hug"

  try {
    const res = await axios.get(`https://nekos.best/api/v2/${endpoint}`, {
      timeout: 10000,
    })
    const url = res.data?.results?.[0]?.url
    if (url) return url
  } catch {}

  try {
    const res = await axios.get(`https://api.waifu.pics/sfw/${endpoint}`, {
      timeout: 10000,
    })
    if (res.data?.url) return res.data.url
  } catch {}

  return null
}

async function executeRpAction(
  m,
  sock,
  {
    action,
    emoji,
    label,
    needTarget = true,
    affectionDelta = 5,
    templateTarget,
    templateSelf,
  }
) {
  const target = resolveRpTarget(m)
  const senderTag = `@${String(m.sender || "").split("@")[0]}`

  if (needTarget && !target) {
    return m.reply(
      `${emoji} Tag atau reply seseorang untuk melakukan *${label}*!\n> Contoh: \`${m.prefix}${action} @user\``
    )
  }

  const isSelf = !target || target === m.sender
  const targetTag = target ? `@${String(target).split("@")[0]}` : senderTag

  // Update RP stats
  const senderStats = getRpStats(m.sender)
  senderStats.given += 1
  senderStats.counts[action] = (senderStats.counts[action] || 0) + 1
  senderStats.affection = Math.max(0, senderStats.affection + Math.max(1, Math.floor(affectionDelta / 2)))
  saveRpStats(m.sender, senderStats)

  if (!isSelf && target) {
    const targetStats = getRpStats(target)
    targetStats.received += 1
    targetStats.affection = Math.max(0, targetStats.affection + affectionDelta)
    saveRpStats(target, targetStats)
  }

  const line = isSelf
    ? templateSelf.replace(/\{sender\}/g, senderTag)
    : templateTarget
        .replace(/\{sender\}/g, senderTag)
        .replace(/\{target\}/g, targetTag)

  const caption =
    `╭─❖「 ${emoji} *ROLEPLAY — ${label.toUpperCase()}* 」\n` +
    `│ ${line}\n` +
    `╰─────────────────────❖`

  const mentions = isSelf ? [m.sender] : [m.sender, target]
  const mediaUrl = await fetchAnimeReaction(action)

  if (mediaUrl) {
    try {
      await sock.sendMessage(
        m.chat,
        { image: { url: mediaUrl }, caption, mentions },
        { quoted: m }
      )
      return
    } catch {}
  }

  await sock.sendMessage(m.chat, { text: caption, mentions }, { quoted: m })
}

module.exports = { getRpStats, saveRpStats, getRpTitle, resolveRpTarget, fetchAnimeReaction, executeRpAction }
