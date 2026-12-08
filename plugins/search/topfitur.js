// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/info/topfitur.js
// — Stage 7 Batch A (2026-11-29).
// Perubahan BESAR pada sumber data (store xorizn TIDAK ADA di target):
// - Sumber baca `db.getStats()` key `command_<cmd>` + `db.groups[jid].featureStats`
//   + `pluginStore.commands` -> target TIDAK punya ketiganya.
// - Target PUNYA: global.db.data.stats[namaPlugin] = { total, success, last,
//   lastSuccess } (ditulis handler.js setiap eksekusi plugin; m.plugin = nama
//   file plugin). Ranking global dibaca dari sana (total pemakaian).
// - Target TIDAK punya statistik per grup -> mode grup tidak bisa dihitung;
//   bila diminta mode grup, tampilkan ranking global dengan catatan jelas.
// - Filter owner: iterasi registry global.plugins, kumpulkan nama plugin yang
//   handler.owner/rowner-nya true (nama di stats = nama file, mis. "menu.js").
// - Tanpa API. Tanpa tulis DB.
function toSmallCaps (text) {
  const map = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ',
    j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ',
    s: 's', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
  }
  return String(text).toLowerCase().split('').map(c => map[c] || c).join('')
}

function formatNumber (num) {
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + 'M'
  if (num >= 1_000) return (num / 1_000).toFixed(1) + 'K'
  return String(num)
}

function getRankMedal (rank) {
  if (rank === 1) return '🥇'
  if (rank === 2) return '🥈'
  if (rank === 3) return '🥉'
  return `${rank}.`
}

function getUsageBar (count, max, bars = 8) {
  if (!max) return '▱'.repeat(bars)
  const filled = Math.round((count / max) * bars)
  return '▰'.repeat(filled) + '▱'.repeat(bars - filled)
}

// Nama plugin owner (owner/rowner) dari registry global.plugins.
function getOwnerPluginSet () {
  const set = new Set()
  try {
    const plugins = global.plugins || {}
    for (const [name, plugin] of Object.entries(plugins)) {
      if (plugin && (plugin.owner || plugin.rowner)) {
        set.add(String(name).toLowerCase())
        set.add(String(name).toLowerCase().replace(/\.js$/, ''))
      }
    }
  } catch {}
  return set
}

// Ranking global dari global.db.data.stats (key = nama file plugin).
function getGlobalFeatureRanking (limit = 15) {
  const ownerSet = getOwnerPluginSet()
  let stats = {}
  try { stats = (global.db && global.db.data && global.db.data.stats) || {} } catch {}
  const entries = []
  for (const [key, st] of Object.entries(stats)) {
    const count = Number(st && (st.total ?? st.success ?? 0)) || 0
    if (!count || count <= 0) continue
    const name = String(key).replace(/\.js$/, '').toLowerCase()
    if (ownerSet.has(String(key).toLowerCase()) || ownerSet.has(name)) continue
    entries.push({ cmd: name, count })
  }
  entries.sort((a, b) => b.count - a.count)
  return entries.slice(0, limit)
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const rawArgs = Array.isArray(args) ? args : String(text || '').trim().split(/\s+/).filter(Boolean)
  let mode = 'global'
  let limit = 15
  let askedGroup = false
  for (const arg of rawArgs) {
    const a = String(arg).toLowerCase()
    if (['global', 'all', 'semua'].includes(a)) mode = 'global'
    if (['grup', 'group', 'here', 'sini'].includes(a)) { mode = 'group'; askedGroup = true }
    if (/^\d+$/.test(a)) limit = Math.min(25, Math.max(5, parseInt(a, 10)))
  }

  // Target tidak melacak statistik per grup -> mode grup jatuh ke global.
  if (mode === 'group') mode = 'global'

  const ranking = getGlobalFeatureRanking(limit)

  if (ranking.length === 0) {
    return m.reply(
      `📊 *TOP FITUR GLOBAL*\n\n` +
      `> Belum ada data penggunaan fitur nih~\n` +
      `> Mulai pakai fitur bot biar muncul di ranking! 🌟`
    )
  }

  const maxCount = ranking[0].count
  const totalUsage = ranking.reduce((s, e) => s + e.count, 0)

  let txt = `╔══════════════════════╗\n`
  txt += `   📊 *${toSmallCaps('TOP FITUR GLOBAL')}*\n`
  txt += `╚══════════════════════╝\n\n`
  txt += `╭┈┈⬡「 🌐 *STATISTIK* 」\n`
  txt += `┃ 🔢 Total Pemakaian: *${formatNumber(totalUsage)}x*\n`
  txt += `┃ 📌 Top ${ranking.length} Fitur Terpopuler\n`
  txt += `╰┈┈┈┈┈┈┈⬡\n\n`

  ranking.forEach((entry, i) => {
    const medal = getRankMedal(i + 1)
    const bar = getUsageBar(entry.count, maxCount)
    const pct = ((entry.count / totalUsage) * 100).toFixed(1)
    txt += `${medal} *.${entry.cmd}*\n`
    txt += `  ${bar} *${formatNumber(entry.count)}x* _(${pct}%)_\n`
  })

  txt += `\n*━━━━━━━━━━━━━━━━*\n`
  if (askedGroup) {
    txt += `ℹ️ Statistik per grup belum dilacak bot ini, jadi yang tampil ranking global.\n`
  }
  txt += `💡 *.topfitur [limit]* — contoh: *.topfitur 10*`

  await m.reply(txt)
}

handler.help = ['topfitur [limit]', 'topfeature [limit]', 'rankfitur [limit]']
handler.tags = ['info']
handler.command = /^(topfitur|topfeature|fiturterpakai|topf|rankfitur|tpf|tpft|fit|rnk)$/i
handler.cooldown = 10000

module.exports = handler
