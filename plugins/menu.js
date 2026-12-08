let fs = require('fs')
let path = require('path')
let levelling = require('../lib/levelling')
let theme = require('../lib/theme')
let tags = {
  'main': 'Main',
  'game': 'Game',
  'xp': 'Exp & Limit',
  'sticker': 'Sticker',
  'kerang': 'Kerang Ajaib',
  'quotes': 'Quotes',
  'admin': 'Admin',
  'group': 'Group',
  'premium': 'Premium',
  'internet': 'Internet',
  'anonymous': 'Anonymous Chat',
  'nulis': 'MagerNulis & Logo',
  'downloader': 'Downloader',
  'tools': 'Tools',
  'fun': 'Fun',
  'database': 'Database',
  'vote': 'Voting',
  'absen': 'Absen',
  'quran': 'Al Qur\'an',
  'jadibot': 'Jadi Bot',
  'owner': 'Owner',
  'host': 'Host',
  'advanced': 'Advanced',
  'info': 'Info',
  'ekonomi': 'Ekonomi',
  '': 'No Category',
}

// Kategori yang sebenarnya sama tapi beda ejaan/huruf besar di sumber
// (lokal vs repo asing): samakan ke satu bentuk kanonik supaya tidak
// muncul dua kali di menu. Kunci + nilai huruf kecil semua.
const tagAliases = {
  'download': 'downloader',
  'exp': 'xp',
  'economy': 'ekonomi',
}
// Normalisasi satu tag: buang spasi, huruf kecil, lalu samakan alias.
function canonicalTag(tag) {
  if (!tag) return tag
  const t = String(tag).trim().toLowerCase()
  return tagAliases[t] || t
}

// Link preview (externalAdReply) DIHAPUS 2026-12-05 atas permintaan user:
// kartu preview bikin .menu <kategori> / .menu all tidak tampil di WA.
// (link-preview-js sejak itu sudah dipasang untuk kebutuhan Baileys, tapi
// kartunya tetap tidak dikembalikan.)
// Semua menu kini dikirim polos (teks / gambar / GIF), tanpa kartu.
// Banner .menu-nya sendiri tetap dikirim sebagai GIF (video gifPlayback)
// supaya gerak — lihat pengiriman di bawah.
const defaultMenu = {
  before: `
╭─「 🥀 %me 👁️ 」
│ Hai, %name!
│ 🩸 Higanbana mekar di kegelapan
│
│ Tersisa *%limit Limit*
│ Role *%role*
│ Level *%level (%exp / %maxexp)* [%xp4levelup lagi untuk levelup]
│ %totalexp XP in Total
│ 
│ Tanggal: *%week %weton, %date*
│ Tanggal Islam: *%dateIslamic*
│ Waktu: *%time*
│
│ Uptime: *%uptime (%muptime)*
│ Database: %rtotalreg of %totalreg
│ Github:
│ %github
╰────
%readmore`.trimStart(),
  header: '╭─「 🥀 %category 」',
  body: '│  ◦ %cmd %islimit %isPremium',
  footer: '╰────\n',
  after: `
*%npmname@^%version*
${'```%npmdesc```'}

🥀 *wabot-aq*
`,
}

function helpToken(help) {
  return String(help == null ? '' : help).trim().split(/\s+/)[0].replace(/^[.!#/]+/, '').toLowerCase()
}

function commandAccepts(command, cmd) {
  if (command instanceof RegExp) {
    command.lastIndex = 0
    return command.test(cmd)
  }
  if (Array.isArray(command)) return command.some(c => commandAccepts(c, cmd))
  if (typeof command === 'string') return command.toLowerCase() === cmd
  return false
}

// Hanya tampilkan baris help yang perintahnya benar-benar diterima plugin itu.
// Tanpa ini menu menjanjikan perintah yang akan ditolak handler (69 entri pada
// audit 2026-12-05, mis. .tembak, .gay, .slot, .ephoto).
function helpIsReachable(menu, help) {
  if (menu.customPrefix) return true
  const tok = helpToken(help)
  if (!tok || !menu.command) return true
  return commandAccepts(menu.command, tok)
}

// Buang baris help dengan perintah yang sama (mis. tth punya 7 varian) supaya
// menu tidak menampilkan perintah yang sama berkali-kali.
function uniqueHelpLines(h) {
  const seen = new Set()
  const out = []
  for (const x of (Array.isArray(h) ? h : [h])) {
    if (x === undefined || x === null) continue
    const key = helpToken(x) || String(x)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(x)
  }
  return out
}

// Kategori yang benar-benar punya command (tag kosong dilewati), urut abjad,
// beserta jumlah baris command yang akan dirender di tiap kategori.
function helpLineCount(menu) {
  const h = menu.help
  if (!h) return 0
  return uniqueHelpLines(h).length
}
function visibleCategories(help) {
  const counts = new Map()
  for (const menu of help) {
    if (!menu || !menu.tags || !menu.help) continue
    const n = helpLineCount(menu)
    if (!n) continue
    for (const tag of menu.tags) {
      if (!tag) continue
      counts.set(tag, (counts.get(tag) || 0) + n)
    }
  }
  return [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([tag, count]) => ({ tag, count }))
}

// Baris-baris command untuk sekumpulan plugin (dipakai tampilan kategori + all).
// Prefix ganda dicegah: help yang sudah berawalan titik dibersihkan dulu.
function renderCommandLines(menus, body) {
  return menus.map(menu => {
    const lines = uniqueHelpLines(menu.help)
    if (menu.command) {
      const reachable = lines.filter(h => helpIsReachable(menu, h))
      if (reachable.length) lines.length = 0, lines.push(...reachable)
    }
    return lines.map(help => {
      return body.replace(/%cmd/g, menu.prefix ? help : '%p' + String(help).replace(/^\.+/, ''))
        .replace(/%islimit/g, menu.limit ? '(Limit)' : '')
        .replace(/%isPremium/g, menu.premium ? '(Premium)' : '')
        .trim()
    }).join('\n')
  }).join('\n')
}

// Tampilan indeks: sapaan + info bot + DAFTAR MENU (`.menu` tanpa argumen).
// Tiap kategori menampilkan jumlah command-nya, supaya daftar ini jelas
// dibangun dari data bot yang sedang jalan (bukan teks statis).
// Tema higanbana: header bunga + mata ghoul, seksi berpenanda, brand footer.
function renderIndex({ name, uptime, date, time, prefix, categories, total }) {
  const lines = categories.map(({ tag, count }) => theme.bullet(`.menu ${tag} (${count})`))
  return [
    theme.header('👁️ MENU'),
    theme.line(`Hi @${name}`),
    theme.line(`I am an automated system (WhatsApp Bot) that can help to do something, search and get data / information only through WhatsApp.`),
    theme.line(''),
    theme.line(`◦ *Library:* Baileys`),
    theme.line(`◦ *Function:* Assistant`),
    theme.line(''),
    theme.section('STATUS'),
    theme.line(`◦ Uptime : ${uptime}`),
    theme.line(`◦ Tanggal : ${date}`),
    theme.line(`◦ Waktu : ${time}`),
    theme.line(`◦ Prefix Used : *[ ${prefix} ]*`),
    theme.line(''),
    theme.section('DAFTAR MENU'),
    theme.bullet(`.menu all (${total})`),
    ...lines,
    theme.line(''),
    theme.line(`Total: ${total} command • ${categories.length} kategori`),
    theme.line(''),
    theme.line(`*Note:* Ketik .menu <category> untuk melihat menu spesifik`),
    theme.line(`Contoh: .menu tools`),
    theme.footer(),
    ``,
    theme.brandFooter(),
  ].join('\n')
}

// Tampilan satu kategori (`.menu <category>`). Memakai template
// header/body/footer yang sama dengan menu lama, jadi kustomisasi
// lewat `conn.menu` (setmenu) tetap berlaku.
function renderCategory(tag, label, help, header, body, footer) {
  const menus = help.filter(menu => menu.tags && menu.tags.includes(tag) && menu.help)
  return [
    header.replace(/%category/g, label),
    renderCommandLines(menus, body),
    footer.trimEnd(),
    ``,
    `Ketik .menu untuk daftar kategori`,
    theme.brandFooter(),
  ].join('\n')
}

// Tampilan lengkap (`.menu all`). Perilaku lama, tidak diubah.
function renderAll({ before, header, body, footer, after, help }) {
  return [
    before,
    ...Object.keys(tags).map(tag => {
      return header.replace(/%category/g, tags[tag]) + '\n' + [
        ...help.filter(menu => menu.tags && menu.tags.includes(tag) && menu.help).map(menu => {
          return uniqueHelpLines(menu.help).map(help => {
            return body.replace(/%cmd/g, menu.prefix ? help : '%p' + String(help).replace(/^\.+/, ''))
              .replace(/%islimit/g, menu.limit ? '(Limit)' : '')
              .replace(/%isPremium/g, menu.premium ? '(Premium)' : '')
              .trim()
          }).join('\n')
        }),
        footer
      ].join('\n')
    }),
    after
  ].join('\n')
}

let handler = async (m, { conn, usedPrefix: _p, args }) => {
  try {
    let package = JSON.parse(await fs.promises.readFile(path.join(__dirname, '../package.json')).catch(_ => '{}'))
    let { exp, limit, level, role } = global.db.data.users[m.sender]
    let { min, xp, max } = levelling.xpRange(level, global.multiplier)
    let name = conn.getName(m.sender)
    let d = new Date(new Date + 3600000)
    let locale = 'id'
    // d.getTimeZoneOffset()
    // Offset -420 is 18.00
    // Offset    0 is  0.00
    // Offset  420 is  7.00
    let weton = ['Pahing', 'Pon', 'Wage', 'Kliwon', 'Legi'][Math.floor(d / 84600000) % 5]
    let week = d.toLocaleDateString(locale, { weekday: 'long' })
    let date = d.toLocaleDateString(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
    let dateIslamic = Intl.DateTimeFormat(locale + '-TN-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(d)
    let time = d.toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric'
    })
    let _uptime = process.uptime() * 1000
    let _muptime
    if (process.send) {
      process.send('uptime')
      _muptime = await new Promise(resolve => {
        process.once('message', resolve)
        setTimeout(resolve, 1000)
      }) * 1000
    }
    let muptime = clockString(_muptime)
    let uptime = clockString(_uptime)
    let totalreg = Object.keys(global.db.data.users).length
    let rtotalreg = Object.values(global.db.data.users).filter(user => user.registered == true).length
    let help = Object.values(global.plugins).filter(plugin => !plugin.disabled).map(plugin => {
      return {
        help: Array.isArray(plugin.tags) ? plugin.help : [plugin.help],
        // Samakan tag duplikat (download/downloader, exp/xp, economy/ekonomi,
        // Premium/premium) sebelum dirender, supaya tiap kategori muncul sekali.
        tags: (Array.isArray(plugin.tags) ? plugin.tags : [plugin.tags]).map(canonicalTag),
        prefix: 'customPrefix' in plugin,
        command: plugin.command,
        customPrefix: 'customPrefix' in plugin,
        limit: plugin.limit,
        premium: plugin.premium,
        enabled: !plugin.disabled,
      }
    })
    for (let plugin of help)
      if (plugin && 'tags' in plugin)
        for (let tag of plugin.tags)
          if (!(tag in tags) && tag) tags[tag] = tag
    conn.menu = conn.menu ? conn.menu : {}
    let before = conn.menu.before || defaultMenu.before
    let header = conn.menu.header || defaultMenu.header
    let body = conn.menu.body || defaultMenu.body
    let footer = conn.menu.footer || defaultMenu.footer
    let after = conn.menu.after || (conn.user.jid == global.conn.user.jid ? '' : `Powered by https://wa.me/${global.conn.user.jid.split`@`[0]}`) + defaultMenu.after
    // Pilih tampilan dari argumen pertama: kosong = indeks, `all` = lengkap,
    // nama kategori = satu kategori saja (case-insensitive).
    const q = (args && args[0] ? String(args[0]) : '').trim().toLowerCase()
    const categories = visibleCategories(help)
    const total = categories.reduce((s, c) => s + c.count, 0)
    const indexOpts = { name, uptime, date, time, prefix: _p, categories, total }
    let text
    if (!q) {
      text = renderIndex(indexOpts)
    } else if (q === 'all') {
      text = renderAll({ before, header, body, footer, after, help })
    } else {
      // Samakan juga yang diketik user (.menu download/.menu EXP/.menu economy
      // tetap sampai ke kategori gabungannya).
      const found = categories.find(c => c.tag === canonicalTag(q))
      if (!found) {
        text = theme.error(`Kategori '${q}' tidak ditemukan.`) + '\n\n' + renderIndex(indexOpts)
      } else {
        text = renderCategory(found.tag, tags[found.tag] || found.tag, help, header, body, footer)
      }
    }
    // `conn.menu` string (setmenu) menimpa semua tampilan, seperti sebelumnya.
    if (typeof conn.menu == 'string') text = conn.menu
    let replace = {
      '%': '%',
      p: _p, uptime, muptime,
      me: conn.user.name,
      npmname: package.name,
      npmdesc: package.description,
      version: package.version,
      exp: exp - min,
      maxexp: xp,
      totalexp: exp,
      xp4levelup: max - exp,
      github: package.homepage ? package.homepage.url || package.homepage : '[unknown github url]',
      level, limit, name, weton, week, date, dateIslamic, time, totalreg, rtotalreg, role,
      readmore: readMore
    }
    text = text.replace(new RegExp(`%(${Object.keys(replace).sort((a, b) => b.length - a.length).join`|`})`, 'g'), (_, name) => '' + replace[name])
    // Banner (hanya indeks `.menu` tanpa argumen, dan hanya kalau
    // tidak ada override `conn.menu` string): coba GIF gerak dulu
    // (assets/menu-banner.mp4, gifPlayback), lalu gambar JPG
    // (kaneki-shibo.jpg). Caption berisi indeks LENGKAP, supaya tidak
    // ada info hilang kalau gambar gagal. Gagal apa pun (file hilang,
    // sendMessage tidak ada / throw) -> jatuh ke reply teks biasa.
    const parts = text.trim().length > 45000 ? splitText(text.trim(), 45000) : [text.trim()]
    const isIndex = !q && parts.length === 1
    let sentAsImage = false
    if (isIndex && typeof conn.menu !== 'string' && typeof conn.sendMessage === 'function') {
      try {
        const gifPath = path.join(__dirname, '../assets/menu-banner.mp4')
        if (fs.existsSync(gifPath)) {
          const vid = fs.readFileSync(gifPath)
          if (vid && vid.length) {
            // GIF TANPA externalAdReply: kombinasi gifPlayback +
            // externalAdReply tidak tampil di WA (menu 2026-12-03 tidak
            // muncul padahal bot sudah kirim 462 KB tanpa error).
            await conn.sendMessage(m.chat, { video: vid, gifPlayback: true, caption: text.trim() }, { quoted: m })
            sentAsImage = true
          }
        }
      } catch (_) { /* lanjut ke JPG */ }
      if (!sentAsImage) {
        try {
          const bannerPath = path.join(__dirname, '../assets/readme/kaneki-shibo.jpg')
          if (fs.existsSync(bannerPath)) {
            const img = fs.readFileSync(bannerPath)
            if (img && img.length) {
              await conn.sendMessage(m.chat, { image: img, caption: text.trim() }, { quoted: m })
              sentAsImage = true
            }
          }
        } catch (_) { /* fallback ke reply teks di bawah */ }
      }
    }
    if (!sentAsImage) {
      for (let i = 0; i < parts.length; i++) {
        const chunk = parts.length > 1 ? `(${i + 1}/${parts.length})\n` + parts[i] : parts[i]
        if (typeof conn.sendMessage === 'function') {
          await conn.sendMessage(m.chat, { text: chunk }, { quoted: i === 0 ? m : undefined })
        } else {
          conn.reply(m.chat, chunk, i === 0 ? m : undefined)
        }
      }
    }
  } catch (e) {
    conn.reply(m.chat, theme.error('Maaf, menu sedang error'), m)
    throw e
  }
}
handler.help = ['menu', 'menu <category>', 'help', '?']
handler.tags = ['main']
handler.command = /^(menu|help|\?)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false

handler.admin = false
handler.botAdmin = false

handler.fail = null
handler.exp = 3

module.exports = handler

const more = String.fromCharCode(8206)
const readMore = more.repeat(4001)

// Pecah teks panjang (mis. `.menu all`) menjadi beberapa pesan <= max karakter
// supaya tidak melewati batas pesan WhatsApp (65.536 byte).
function splitText(text, max = 45000) {
  const lines = String(text).split('\n')
  const parts = []
  let cur = ''
  for (const line of lines) {
    if (cur && cur.length + line.length + 1 > max) {
      parts.push(cur)
      cur = ''
    }
    cur += (cur ? '\n' : '') + line
  }
  if (cur) parts.push(cur)
  return parts
}

function clockString(ms) {
  let h = isNaN(ms) ? '--' : Math.floor(ms / 3600000)
  let m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60
  let s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60
  return [h, m, s].map(v => v.toString().padStart(2, 0)).join(':')
}
