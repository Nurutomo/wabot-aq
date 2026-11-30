// Adaptasi dari xorizn-bot (ISC) src/plugins/info/cmd.js — Stage 7 Batch B (2026-11-29).
// Perubahan:
// - Sumber membaca registry plugin engine xorizn (objek {name, command[], desc,
//   category, emoji, usage, owner, group, admin, botAdmin}) + helper lib/ui,
//   lib/menuicons, lib/uitext (panel, catIcon, labelOf) yang TIDAK ADA di target.
// - Target tidak punya registry seperti itu: plugin target adalah fungsi dengan
//   .help (string/array, contoh 'gimage <query>'), .tags, .command (RegExp/array/
//   string), .owner/.group/.admin/.botAdmin. Adaptasi ini membaca
//   Object.values(global.plugins) — pola yang sama dipakai plugins/menu.js — dan
//   mengambil nama perintah dari kata pertama tiap entri .help.
// - Helper panel/catIcon/labelOf di-inline versi sederhana (tanpa lib xorizn).
// - Perilaku dipertahankan: `.cmd <perintah>` detail, `.carifitur <kata>` /
//   `.caricmd <kata>` cari perintah (maks. 15 hasil), saran perintah mirip.
// - Tanpa API, tanpa store.
const CATEGORY_LABEL = {
  main: 'Utama', info: 'Info', internet: 'Internet', search: 'Pencarian',
  ai: 'AI', tools: 'Tools', downloader: 'Downloader', sticker: 'Stiker',
  game: 'Game', rpg: 'RPG', group: 'Grup', admin: 'Admin', owner: 'Owner',
  random: 'Random', xp: 'XP', religi: 'Religi', nsfw: 'NSFW'
}
const CATEGORY_ICON = {
  main: '🏠', info: 'ℹ️', internet: '🌐', search: '🔎', ai: '🤖',
  tools: '🛠️', downloader: '⬇️', sticker: '🎨', game: '🎮', rpg: '⚔️',
  group: '👥', admin: '🛡️', owner: '👑', random: '🎲', xp: '⭐',
  religi: '🕌', nsfw: '🔞'
}
const catIcon = (cat) => CATEGORY_ICON[cat] || '📁'
const labelOf = (cat) => CATEGORY_LABEL[cat] || cat

function pluginCommands(p) {
  const helps = []
  if (Array.isArray(p.help)) helps.push(...p.help)
  else if (typeof p.help === 'string') helps.push(p.help)
  return helps
    .map((h) => String(h).trim().split(/\s+/)[0].replace(/^\.+/, ''))
    .filter(Boolean)
}

function pluginTags(p) {
  if (Array.isArray(p.tags)) return p.tags.map(String)
  if (typeof p.tags === 'string') return [p.tags]
  return []
}

function listPlugins(isOwner) {
  const all = Object.values(global.plugins || {})
    .filter((p) => p && !p.disabled)
    .filter((p) => !p.owner || isOwner)
  return all.map((p) => {
    const cmds = pluginCommands(p)
    const tags = pluginTags(p)
    const helpText = pluginCommands(p).join(' ')
    return {
      plugin: p,
      names: cmds,
      main: cmds[0] || '',
      tags,
      category: tags[0] || 'lainnya',
      desc: pluginCommands(p).join(', ')
    }
  }).filter((e) => e.main)
}

function score(e, q) {
  const n = e.names.map((x) => x.toLowerCase())
  const desc = e.desc.toLowerCase()
  let s = 0
  if (n.includes(q)) s += 100
  else if (n.some((x) => x.startsWith(q))) s += 60
  else if (n.some((x) => x.includes(q))) s += 40
  if (desc.includes(q)) s += 20
  if (String(e.category).toLowerCase() === q) s += 10
  return s
}

let handler = async (m, { conn, args, text, usedPrefix, command, isOwner, isROwner }) => {
  const _ALIASMAP = { 'crf': 'carifitur', 'crc': 'caricmd' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const prefix = usedPrefix || '.'
  const owner = isOwner || isROwner
  const searching = command === 'carifitur' || command === 'caricmd'
  const q = (args || []).join(' ').toLowerCase().replace(new RegExp(`^\\${prefix}`), '').trim()

  if (!q) {
    return m.reply(
      '🔎 *CARI PERINTAH*\n\n' +
      '📖 *CARA PAKAI*\n' +
      `${prefix}cmd <perintah> → detail & cara pakai\n` +
      `${prefix}carifitur <kata> → cari perintah\n` +
      `Contoh: ${prefix}cmd play\n` +
      `Contoh: ${prefix}carifitur sticker`
    )
  }

  const visible = listPlugins(owner)

  const search = () =>
    visible
      .map((e) => [e, score(e, q)])
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1] || a[0].main.localeCompare(b[0].main))
      .map(([e]) => e)

  if (searching) {
    const found = search()
    if (!found.length) return m.reply(`Tidak ada perintah yang cocok dengan "${q}". Coba kata lain, atau lihat ${prefix}menu.`)
    const shown = found.slice(0, 15)
    return m.reply(
      '🔎 *HASIL PENCARIAN*\n\n' +
      `🔎 *"${q}"* • ${found.length} cocok\n` +
      shown.map((e) => `${prefix}${e.main}${e.desc && e.desc !== e.main ? ` — ${e.desc}` : ''}`).join('\n') +
      (found.length > shown.length ? `\n\n💡 Detail lengkap: ${prefix}cmd <perintah>  (${found.length - shown.length} lainnya tidak ditampilkan)` : `\n\n💡 Detail lengkap: ${prefix}cmd <perintah>`)
    )
  }

  // ---- detail satu perintah
  const word = q.split(/\s+/)[0]
  const p = visible.find((e) => e.names.some((n) => n.toLowerCase() === word))
  if (!p) {
    const sim = search().slice(0, 5)
    return m.reply(
      `Perintah "${word}" tidak ditemukan.` +
        (sim.length ? `\n\nMungkin maksud kamu:\n${sim.map((e) => `• ${prefix}${e.main}`).join('\n')}` : `\n\nCoba ${prefix}carifitur <kata>.`)
    )
  }
  const [main, ...alias] = p.names
  const cat = p.category
  const pl = p.plugin
  const syarat = [
    pl.owner && 'Khusus owner',
    (pl.group || pl.admin || pl.botAdmin) && 'Hanya di grup',
    pl.admin && 'Harus admin grup',
    pl.botAdmin && 'Bot harus jadi admin'
  ].filter(Boolean)
  await m.reply(
    '🔎 *DETAIL PERINTAH*\n\n' +
    `${catIcon(cat)} *${prefix}${main.toUpperCase()}*\n` +
    `Kategori : ${catIcon(cat)} ${labelOf(cat)}\n` +
    (alias.length ? `Alias : ${alias.map((a) => prefix + a).join(', ')}\n` : '') +
    `Pakai : ${prefix}${main}${pl.help && pl.help[0] && String(pl.help[0]).includes(' ') ? ' ' + String(pl.help[0]).split(/\s+/).slice(1).join(' ') : ''}\n` +
    (syarat.length ? `Syarat : ${syarat.join(' • ')}\n` : '') +
    `\n💡 Lihat kategori: ${prefix}menu ${cat}`
  )
}

handler.help = ['cmd <perintah>', 'carifitur <kata>', 'cekcmd <perintah>', 'caricmd <kata>']
handler.tags = ['info']
handler.command = /^(cmd|cekcmd|carifitur|caricmd|crf|crc)$/i

module.exports = handler
