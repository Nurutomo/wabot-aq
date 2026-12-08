// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-animeReact.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-animeReact.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-animeReact.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: 42 klaster anime-react Rara-AI (plugins/anime/anime-react.js +
// anime-<reaksi>.js + anime-react2.js): tiap command mengirim 1 GIF reaksi anime
// (bite, hug, kiss, ...), boleh menandai target lewat reply/teks; .animereact = daftar.
// Implementasi ditulis dari nol. Sumber GIF publik tanpa key:
//  - otakugifs.xyz (26 reaksi, dites live dari VPS 2026-11-29)
//  - nekos.life /api/v2/img (baka, feed, cuddle, hug, kiss, pat, poke, slap, smug, tickle)
//  - konachan.com/post.json (rating:safe, fallback untuk reaksi lain)
// waifu.pics & nekos.best TIDAK dipakai: keduanya tidak bisa dijangkau dari VPS
// (waifu.pics gagal DNS, nekos.best diblokir Cloudflare 403 — dites 2026-11-29).
// Trim konflik (cek dispatch): bite, gigit, cium, kiss, cuddle, manja, kill, poke,
// slap, tampar, tembak, tendang, tickle, tidur, sleep, smug, gaktau, peluk,
// animequote, animenotif sudah dimiliki plugin lain / target-commands.txt.
// Klaster 3862 + 3884-3916 + 3922-3929 + 3949 + 3952 digabung (dedup intra-batch).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const OTaku = 'https://api.otakugifs.xyz/gif?reaction='
const NEKOS = 'https://nekos.life/api/v2/img/'
const KONACHAN = 'https://konachan.com/post.json?tags=rating:safe+'

// reaksi yang terbukti hidup di otakugifs (probe VPS 2026-11-29, 26/40)
const OTAKU_OK = new Set(['bite', 'blush', 'cry', 'cuddle', 'dance', 'facepalm', 'handhold', 'happy', 'hug', 'kiss', 'laugh', 'lick', 'nom', 'pat', 'poke', 'pout', 'punch', 'slap', 'sleep', 'smile', 'smug', 'stare', 'thumbsup', 'tickle', 'wave', 'wink'])
// reaksi yang tersedia sebagai kategori gambar nekos.life
const NEKOS_OK = new Set(['baka', 'feed', 'cuddle', 'hug', 'kiss', 'pat', 'poke', 'slap', 'smug', 'tickle'])

const VERB = {
  awoo: 'meng-awoo ke', baka: 'mengatain baka', bite: 'menggigit', blush: 'salting ke',
  bonk: 'mengepuk', bored: 'bosan sama', bully: 'ngebully', cringe: 'jijik sama',
  cry: 'nangis di depan', cuddle: 'bermanja-manja dengan', dance: 'dansa bareng',
  facepalm: 'tepok jidat gara-gara', feed: 'menyuapi', glomp: 'menerjang',
  handhold: 'menggenggam tangan', happy: 'senang banget sama', highfive: 'tos dengan',
  hug: 'memeluk', kick: 'menendang', kill: 'menebas', kiss: 'mencium',
  laugh: 'tertawa bareng', lick: 'menjilat', nom: 'ngemil bareng', pat: 'membelai',
  poke: 'mencolek', pout: 'cemberut ke', punch: 'meninju', shoot: 'menembak',
  shrug: 'angkat bahu ke', slap: 'menampar', sleep: 'tidur bareng', smile: 'tersenyum ke',
  smug: 'tengil ke', stare: 'menatap', think: 'mikir soal', thumbsup: 'ngasih jempol ke',
  tickle: 'menggelitik', wave: 'menyapa', wink: 'mengedip ke', yeet: 'melempar'
}

// command -> reaksi (hanya command final pasca-trim konflik)
const CMD = {
  animeawoo: 'awoo',
  animebaka: 'baka', baka: 'baka', dungu: 'baka',
  animebite: 'bite',
  animeblush: 'blush', salting: 'blush',
  animebonk: 'bonk', gepuk: 'bonk',
  animebored: 'bored', bored: 'bored', bosan: 'bored',
  animebully: 'bully', bully: 'bully', godain: 'bully',
  animecringe: 'cringe', cringe: 'cringe', jijik: 'cringe',
  animecry: 'cry', cry: 'cry', nangis: 'cry',
  animecuddle: 'cuddle',
  animefacepalm: 'facepalm', facepalm: 'facepalm', tepokjidat: 'facepalm',
  animeglomp: 'glomp', glomp: 'glomp', terjang: 'glomp',
  animehandhold: 'handhold', handhold: 'handhold', genggam: 'handhold',
  animehappy: 'happy', happy: 'happy', senang: 'happy',
  animehighfive: 'highfive', highfive: 'highfive', tos: 'highfive',
  animehug: 'hug',
  animekick: 'kick',
  animekill: 'kill', tebas: 'kill',
  animekiss: 'kiss',
  animelaugh: 'laugh', laugh: 'laugh', tertawa: 'laugh',
  animelick: 'lick', lick: 'lick', jilat: 'lick',
  animenom: 'nom', nom: 'nom', nyemil: 'nom',
  animepat: 'pat', belai: 'pat',
  animepoke: 'poke', colok: 'poke',
  animepout: 'pout', pout: 'pout', cemberut: 'pout',
  animepunch: 'punch', punch: 'punch', tinju: 'punch',
  animeshoot: 'shoot', shoot: 'shoot',
  animeshrug: 'shrug', shrug: 'shrug',
  animeslap: 'slap',
  animesleep: 'sleep',
  animesmile: 'smile', smile: 'smile', senyum: 'smile',
  animesmug: 'smug', tengil: 'smug',
  animestare: 'stare', stare: 'stare', tatap: 'stare',
  animethink: 'think', think: 'think', mikir: 'think',
  animethumbsup: 'thumbsup', thumbsup: 'thumbsup', jempol: 'thumbsup',
  animetickle: 'tickle', gelitik: 'tickle',
  animewave: 'wave', wave: 'wave', sapa: 'wave',
  animewink: 'wink', kedip: 'wink',
  animeyeet: 'yeet', yeet: 'yeet', lempar: 'yeet',
  animefeed: 'feed', suap: 'feed',
  animedance: 'dance'
}
const COMMANDS = ['animereact', ...Object.keys(CMD)]

const config = {
  name: 'animereact',
  alias: [...COMMANDS.filter((c) => c !== 'animereact'), 'nmrc', 'nmw', 'nmb', 'nmbt', 'nmbl', 'salt', 'nmbn', 'nmbr', 'any', 'nmcr', 'ary', 'nmcd', 'nmfc', 'fcp', 'tep', 'nmgl', 'terj', 'nmh', 'hand', 'geng', 'nmhp', 'nmhg', 'high', 'aug', 'nmk', 'nmkl', 'nmks', 'nml', 'tert', 'nmlc', 'nmnm', 'nmpt', 'nmpk', 'anit', 'cem', 'nmpn', 'nmsh', 'anig', 'nmsl', 'anp', 'nmsm', 'ane', 'nmth', 'aup', 'thum', 'nmtc', 'geli', 'nmwv', 'nmwn', 'nmy', 'nmfd', 'nmd'],
  category: 'anime',
  description: 'GIF reaksi anime (otakugifs + nekos.life + konachan safe, tanpa key)',
  usage: '.animereact | .animehug @user | .hug | .kiss | .slap ...'
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchGifUrl(reaction) {
  // 1) otakugifs (GIF asli reaksi)
  if (OTAKU_OK.has(reaction)) {
    try {
      const r = await axios.get(OTaku + reaction, { timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200 && r.data?.url) return { url: String(r.data.url), kind: 'gif' }
    } catch {}
  }
  // 2) nekos.life (gambar kategori reaksi)
  if (NEKOS_OK.has(reaction)) {
    try {
      const r = await axios.get(NEKOS + reaction, { timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200 && r.data?.url) return { url: String(r.data.url), kind: /gif$/i.test(r.data.url) ? 'gif' : 'img' }
    } catch {}
  }
  // 3) konachan safe (gambar statis bertag reaksi)
  for (const tag of [reaction, 'anime']) {
    try {
      const r = await axios.get(KONACHAN + encodeURIComponent(tag) + '&limit=20', { timeout: 20000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      const list = Array.isArray(r.data) ? r.data.filter((p) => p?.file_url) : []
      if (r.status === 200 && list.length) {
        const pick = list[Math.floor(Math.random() * list.length)]
        return { url: String(pick.file_url), kind: 'img' }
      }
    } catch {}
    await sleep(500)
  }
  throw new Error('tidak dapat mengambil GIF reaksi ' + reaction)
}

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000, maxContentLength: 20 * 1024 * 1024, headers: { 'User-Agent': UA }, validateStatus: () => true })
  if (r.status !== 200) throw new Error('unduh media HTTP ' + r.status)
  const buf = Buffer.from(r.data || [])
  if (buf.length < 500) throw new Error('file media kosong/tidak valid')
  return buf
}

function actorName(m) {
  const n = String(m.pushName || m.name || '').trim()
  if (n) return n
  const s = String(m.sender || '').split('@')[0]
  return s ? '@' + s : 'Kamu'
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ane': 'animestare', 'anig': 'animeshrug', 'anit': 'animepout', 'anp': 'animesleep', 'any': 'animebully', 'ary': 'animecry', 'aug': 'animehug', 'aup': 'animethumbsup', 'cem': 'cemberut', 'fcp': 'facepalm', 'geli': 'gelitik', 'geng': 'genggam', 'hand': 'handhold', 'high': 'highfive', 'nmb': 'animebaka', 'nmbl': 'animeblush', 'nmbn': 'animebonk', 'nmbr': 'animebored', 'nmbt': 'animebite', 'nmcd': 'animecuddle', 'nmcr': 'animecringe', 'nmd': 'animedance', 'nmfc': 'animefacepalm', 'nmfd': 'animefeed', 'nmgl': 'animeglomp', 'nmh': 'animehandhold', 'nmhg': 'animehighfive', 'nmhp': 'animehappy', 'nmk': 'animekick', 'nmkl': 'animekill', 'nmks': 'animekiss', 'nml': 'animelaugh', 'nmlc': 'animelick', 'nmnm': 'animenom', 'nmpk': 'animepoke', 'nmpn': 'animepunch', 'nmpt': 'animepat', 'nmrc': 'animereact', 'nmsh': 'animeshoot', 'nmsl': 'animeslap', 'nmsm': 'animesmile', 'nmtc': 'animetickle', 'nmth': 'animethink', 'nmw': 'animeawoo', 'nmwn': 'animewink', 'nmwv': 'animewave', 'nmy': 'animeyeet', 'salt': 'salting', 'tep': 'tepokjidat', 'terj': 'terjang', 'tert': 'tertawa', 'thum': 'thumbsup' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const text = String(ctx.text ?? '').trim()
  if (command === 'animereact' || !CMD[command]) {
    const rows = [...new Set(Object.values(CMD))].sort().map((r) => `• ${p}anime${r} — ${VERB[r] || r}`)
    return m.reply(`🎭 *Anime React*\n\nKirim GIF reaksi anime. Balas pesan seseorang atau tulis nama target setelah command.\nContoh: ${p}animehug @teman\n\n${rows.join('\n')}\n\nSumber: otakugifs.xyz, nekos.life, konachan (rating:safe).`)
  }
  const reaction = CMD[command]
  let target = text.replace(/@\S+/g, '').trim()
  if (!target && m.quoted) target = 'dia'
  if (!target) target = ''
  const actor = actorName(m)
  const caption = target
    ? `*${actor}* ${VERB[reaction] || reaction} *${target}*`
    : `*${actor}* ${VERB[reaction] || reaction}`
  try {
    const { url, kind } = await fetchGifUrl(reaction)
    const buf = await fetchBuffer(url)
    const isGif = kind === 'gif' || /\.gif(\?|$)/i.test(url)
    if (!sock || typeof sock.sendMessage !== 'function') throw new Error('conn tidak menyediakan sendMessage')
    if (isGif) await sock.sendMessage(m.chat, { video: buf, gifPlayback: true, caption }, { quoted: m })
    else await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m })
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...COMMANDS, "ane", "anig", "anit", "anp", "any", "ary", "aug", "aup", "cem", "fcp", "geli", "geng", "hand", "high", "nmb", "nmbl", "nmbn", "nmbr", "nmbt", "nmcd", "nmcr", "nmd", "nmfc", "nmfd", "nmgl", "nmh", "nmhg", "nmhp", "nmk", "nmkl", "nmks", "nml", "nmlc", "nmnm", "nmpk", "nmpn", "nmpt", "nmrc", "nmsh", "nmsl", "nmsm", "nmtc", "nmth", "nmw", "nmwn", "nmwv", "nmy", "salt", "tep", "terj", "tert", "thum"]
handler.help = ['animereact', 'animehug <@target>', 'animekiss <@target>', 'animepat <@target>']
handler.tags = ['anime']

module.exports = handler