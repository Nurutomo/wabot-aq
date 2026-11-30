// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/aurora/plugins/owner/testplugin.js -> plugins/owner/testplugin.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch F 2026-11-29] REWRITE dari xorizn-bot
// src/engine/aurora/plugins/owner/testplugin.js (ISC, atribusi dipertahankan).
// Alasan rewrite (bukan salin verbatim):
// - Sumber memakai getPlugin dari '../../src/lib/plugins' (registry xorizn,
//   tidak ada di target) + ctx db richbot (db.setting/getUser/checkCooldown)
//   + m.isOwner/m.isPremium/m.isAdmin/m.isBotAdmin/m.isPartner yang tidak
//   ada di m target.
// - Ditulis ulang memakai registry target: global.plugins (lokal + asing,
//   dimuat main.js), pencocokan kata command (string/array/RegExp), dan
//   flag akses dari ctx dispatcher (isOwner/isAdmin/isBotAdmin/isPrems).
// - Tetap dry-run: command TIDAK dieksekusi, limit TIDAK terpotong.
const pluginConfig = {
  name: 'testplugin',
  alias: ['dryrun', 'simulateplugin', 'tstp', 'simu'],
  category: 'owner',
  description: 'Simulasi eksekusi command tanpa efek samping (dry run) — buat ngetes plugin baru',
  usage: '.testplugin <command> [args]',
  example: '.testplugin menu',
  isOwner: true,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 0,
  energi: 0,
  isEnabled: true
}

function expandRegexBody (body) {
  let s = String(body || '').replace(/^\^/, '').replace(/\$$/, '')
  function expand (str) {
    const i = str.indexOf('(')
    if (i === -1) return [str.replace(/\\(.)/g, '$1')]
    let depth = 0
    let j = i
    for (; j < str.length; j++) {
      if (str[j] === '(') depth++
      else if (str[j] === ')') { depth--; if (depth === 0) break }
    }
    if (j >= str.length) return [str.replace(/\\(.)/g, '$1')]
    const pre = str.slice(0, i)
    const grp = str.slice(i + 1, j)
    const post = str.slice(j + 1)
    const optional = post.startsWith('?')
    const rest = optional ? post.slice(1) : post
    const inner = grp.startsWith('?:') ? grp.slice(2) : grp
    const parts = []
    let d = 0
    let cur = ''
    for (const ch of inner) {
      if (ch === '(') d++
      if (ch === ')') d--
      if (ch === '|' && d === 0) { parts.push(cur); cur = '' } else cur += ch
    }
    parts.push(cur)
    const out = []
    for (const a of parts) for (const p of expand(pre + a + rest)) out.push(p)
    if (optional) for (const p of expand(pre + rest)) out.push(p)
    return out.slice(0, 64)
  }
  return [...new Set(expand(s))].map(w => w.toLowerCase()).filter(w => /^[a-z0-9_-]+$/.test(w))
}

function commandWords (cmd) {
  const out = new Set()
  if (cmd instanceof RegExp) {
    for (const w of expandRegexBody(cmd.source)) out.add(w)
    if (!out.size) out.add('re:' + cmd.source)
  } else if (Array.isArray(cmd)) {
    for (const c of cmd) for (const w of commandWords(c)) out.add(w)
  } else if (typeof cmd === 'string') out.add(cmd.toLowerCase())
  return [...out]
}

function matches (cmd, word) {
  if (cmd instanceof RegExp) {
    // Regex kosong (source '' atau '(?:)' dari `new RegExp`) cocok dengan APA
    // PUN — itu bukan command, melainkan pola `customPrefix` yang salah tempat
    // (mis. citacita.js lokal: command = new RegExp + customPrefix
    // /^cita ?cita$/i). Jangan jadikan itu hit; customPrefix dicocokkan
    // terpisah di bawah.
    if (!cmd.source || cmd.source === '(?:)') return false
    return cmd.test(word)
  }
  if (Array.isArray(cmd)) return cmd.some(c => matches(c, word))
  if (typeof cmd === 'string') return cmd.toLowerCase() === word
  return false
}

function findPlugin (cmd, rawInput) {
  const plugins = global.plugins || {}
  for (const [key, plugin] of Object.entries(plugins)) {
    if (typeof plugin !== 'function' && typeof plugin !== 'object') continue
    if (matches(plugin.command, cmd)) return { key, plugin }
  }
  // Fallback: plugin customPrefix (prefix-nya regex, bukan command biasa)
  for (const [key, plugin] of Object.entries(plugins)) {
    if (typeof plugin !== 'function' && typeof plugin !== 'object') continue
    if (plugin.customPrefix instanceof RegExp && plugin.customPrefix.test(rawInput)) return { key, plugin }
  }
  return null
}

const handler = async (m, { args, isOwner, isAdmin, isBotAdmin, isPrems }) => {
  const input = (args || []).join(' ').trim()

  if (!input) {
    return m.reply(
      '🧪 *ᴅʀʏ ʀᴜɴ ᴄᴏᴍᴍᴀɴᴅ*\n\n' +
        'Masukin command yang mau ditest~ ✨\n\n' +
        '*Contoh:*\n' +
        `\`${m.prefix}testplugin menu\`\n` +
        `\`${m.prefix}dryrun ping\``
    )
  }

  const parts = input.split(/\s+/)
  let cmdRaw = parts[0]
  const restArgs = parts.slice(1)

  let prefix = m.prefix
  let cmd = cmdRaw
  if (cmdRaw.startsWith(m.prefix)) {
    cmd = cmdRaw.slice(m.prefix.length)
  } else {
    const possiblePrefixes = ['.', '/', '#', '!', ',']
    const foundPrefix = possiblePrefixes.find(p => cmdRaw.startsWith(p))
    if (foundPrefix) {
      prefix = foundPrefix
      cmd = cmdRaw.slice(foundPrefix.length)
    }
  }
  cmd = cmd.toLowerCase()
  void prefix

  const found = findPlugin(cmd, input)

  if (!found) {
    return m.reply(
      '❌ *ᴄᴏᴍᴍᴀɴᴅ ᴛɪᴅᴀᴋ ᴅɪᴛᴇᴍᴜᴋᴀɴ*\n\n' +
        `Eeh~ command \`${cmd}\` nggak ada di plugin store nih~ 🌸\n` +
        'Cek lagi typo-nya ya~'
    )
  }

  const { key, plugin: pc } = found
  const words = commandWords(pc.command)

  let result = '🧪 *ᴅʀʏ ʀᴜɴ ʀᴇsᴜʟᴛ*\n\n'
  result += `📦 *Plugin:* ${key}\n`
  result += `📂 *Category:* ${(pc.tags && pc.tags[0]) || pc.category || '-'}\n`
  result += `📝 *Description:* ${pc.desc || pc.description || '-'}\n`
  result += `🎯 *Command terdeteksi:* ${cmd}\n`
  result += `📋 *Args:* ${restArgs.length ? restArgs.join(' ') : '(kosong)'}\n`
  result += `🔢 *Jumlah args:* ${restArgs.length}\n`
  result += `🏷️ *Alias:* ${words.length > 1 ? words.join(', ') : '(tidak ada)'}\n\n`

  result += '⚙️ *ᴋᴏɴꜰɪɢ*\n'
  result += `• owner: ${pc.owner || pc.rowner ? '✅' : '❌'}\n`
  result += `• premium: ${pc.premium ? '✅' : '❌'}\n`
  result += `• group: ${pc.group ? '✅' : '❌'}\n`
  result += `• admin: ${pc.admin ? '✅' : '❌'}\n`
  result += `• botAdmin: ${pc.botAdmin || pc.botadmin ? '✅' : '❌'}\n`
  result += `• limit: ${pc.limit ? pc.limit : 0}\n`
  result += `• cooldown: ${pc.cooldown ? (pc.cooldown / 1000) + 's' : '0s'}\n\n`

  result += '🔍 *ᴄᴇᴋ ᴀᴋsᴇs (kondisi kamu saat ini)*\n'

  if (pc.disabled) {
    result += '⚠️ Plugin sedang *disabled*, tidak akan jalan\n'
  }

  if ((pc.owner || pc.rowner) && !isOwner) {
    result += '⛔ Butuh akses *Owner* — kamu bukan owner\n'
  } else if (pc.owner || pc.rowner) {
    result += '✅ Akses Owner terpenuhi\n'
  }

  if (pc.premium && !isPrems && !isOwner) {
    result += '⛔ Butuh akses *Premium* — kamu bukan premium\n'
  } else if (pc.premium) {
    result += '✅ Akses Premium terpenuhi\n'
  }

  if (pc.group && !m.isGroup) {
    result += '⛔ Command ini *hanya untuk grup*, kamu lagi di chat pribadi\n'
  }

  if (pc.private && m.isGroup) {
    result += '⛔ Command ini *hanya untuk private chat*, kamu lagi di grup\n'
  }

  if (pc.admin && m.isGroup && !isAdmin && !isOwner) {
    result += '⛔ Butuh akses *Admin grup*\n'
  }

  if ((pc.botAdmin || pc.botadmin) && m.isGroup && !isBotAdmin) {
    result += '⛔ Bot belum jadi *Admin grup* di sini\n'
  }

  result += '\n💡 *Catatan:* Ini cuma simulasi, command beneran *tidak dieksekusi* dan limit *tidak terpotong* ya~ 🌸'

  return m.reply(result)
}

module.exports = wrapRichbot(pluginConfig, handler);
