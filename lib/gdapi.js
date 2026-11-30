// Lib bersama Stage 7 (Batch A, 2026-11-29) — Geometry Dash.
// Dipakai plugins/search/gddaily.js, searchgd.js, levelgd.js.
// Sumber: xorizn-bot src/engine/aurora/plugins/{search/searchgd.js,
// stalker/levelgd.js, stalker/gddaily.js} (ISC) — logika dipindah utuh,
// kontrak xorizn (sock/m.react/m.args) dilepas; axios + timeout dipertahankan.
// CATATAN SECRET: GD_SECRET di bawah BUKAN kredensial privat — ini konstanta
// protokol publik server resmi Geometry Dash (boomlings.com), nilainya sama
// di semua klien GD dan terdokumentasi publik di dokumentasi API GD.
// Tanpa nilai ini server resmi menolak request. Tidak ada key/token privat
// lain yang dipakai lib ini.
const axios = require('axios')

const GD_SECRET = 'Wmfd2893gb7'
const GDBROWSER_URL = 'https://gdbrowser.com'
const BOOMLINGS_URL = 'https://www.boomlings.com/database'

const LENGTHS = ['Tiny', 'Short', 'Medium', 'Long', 'XL', 'Platformer']
const DEMON_DIFF = { 3: 'Easy Demon', 4: 'Medium Demon', 0: 'Hard Demon', 5: 'Insane Demon', 6: 'Extreme Demon' }
const DEMON_FACE = { 3: 'demon-easy', 4: 'demon-medium', 0: 'demon-hard', 5: 'demon-insane', 6: 'demon-extreme' }
const NORMAL_DIFF = { 0: 'Unrated', 10: 'Easy', 20: 'Normal', 30: 'Hard', 40: 'Harder', 50: 'Insane' }
const NORMAL_FACE = { 0: 'na', 10: 'easy', 20: 'normal', 30: 'hard', 40: 'harder', 50: 'insane' }
const OFFICIAL_SONGS = [
  'Stereo Madness', 'Back on Track', 'Polargeist', 'Dry Out', 'Base After Base', "Can't Let Go",
  'Jumper', 'Time Machine', 'Cycles', 'xStep', 'Clutterfunk', 'Theory of Everything',
  'Electroman Adventures', 'Clubstep', 'Electrodynamix', 'Hexagon Force', 'Blast Processing',
  'Theory of Everything 2', 'Geometrical Dominator', 'Deadlocked', 'Fingerdash', 'Dash'
]

function fmtNum (n) { return (Number(n) || 0).toLocaleString('id-ID') }
function fmtOpt (n) { return n === undefined || n === null ? '-' : fmtNum(n) }

function parseKV (str) {
  const parts = String(str || '').split(':')
  const obj = {}
  for (let i = 0; i + 1 < parts.length; i += 2) obj[parts[i]] = parts[i + 1]
  return obj
}

const num = v => (v === undefined || v === null || v === '' ? undefined : Number(v))

function parseDifficulty (o) {
  let text, face
  if (o['25'] === '1') { text = 'Auto'; face = 'auto' } else if (o['17'] === '1') {
    const d = Number(o['43'] || 0)
    text = DEMON_DIFF[d] || 'Demon'
    face = DEMON_FACE[d] || 'demon-hard'
  } else {
    const val = Number(o['9'] || 0)
    const den = Number(o['8'] || 10) || 10
    const key = (val / den) * 10
    text = NORMAL_DIFF[key] || 'Unrated'
    face = NORMAL_FACE[key] || 'na'
  }
  return { text, face }
}

function fmtGameVersion (v) {
  const n = Number(v)
  if (!n) return '-'
  if (n >= 20) return (n / 10).toFixed(1)
  if (n === 10) return '1.9'
  if (n < 10) return `1.${n - 1}`
  return String(n)
}

// Password: base64 -> XOR key 26364. "0" = private, "1" = free copy.
function decodePassword (raw) {
  if (!raw || raw === '0') return 0
  if (raw === '1') return 1
  try {
    const buf = Buffer.from(raw, 'base64')
    const key = '26364'
    let out = ''
    for (let i = 0; i < buf.length; i++) out += String.fromCharCode(buf[i] ^ key.charCodeAt(i % key.length))
    if (out === '1') return 1
    if (out.length > 1) return out.slice(1)
    return 0
  } catch { return 0 }
}

async function gdPost (endpoint, params) {
  const body = new URLSearchParams({ ...params, secret: GD_SECRET }).toString()
  const res = await axios.post(`${BOOMLINGS_URL}/${endpoint}`, body, {
    timeout: 15000,
    headers: {
      'User-Agent': '', // server GD menolak request yang membawa User-Agent
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    responseType: 'text',
    transformResponse: [d => d],
    validateStatus: () => true
  })
  const text = String(res.data || '').trim()
  if (res.status >= 400 || text.startsWith('<')) throw new Error(`BOOMLINGS_${res.status}`)
  return text // '-1' = tidak ketemu
}

// Response getGJLevels21: levels # creators # songs # pageInfo # hash
function parseSearchResponse (text) {
  const [levelsRaw = '', creatorsRaw = '', songsRaw = ''] = text.split('#')
  const creators = {}
  for (const c of creatorsRaw.split('|')) {
    const [playerID, name, accountID] = c.split(':')
    if (playerID) creators[playerID] = { name, accountID }
  }
  const songs = {}
  for (const s of songsRaw.split('~:~')) {
    const p = s.split('~|~')
    const so = {}
    for (let i = 0; i + 1 < p.length; i += 2) so[p[i]] = p[i + 1]
    if (so['1']) songs[so['1']] = so
  }
  return levelsRaw.split('|').filter(Boolean).map(raw => {
    const o = parseKV(raw)
    return { o, creator: creators[o['6']], song: songs[o['35']] }
  })
}

function normalizeLevel (searchEntry, dlO = {}) {
  const o = { ...(searchEntry?.o || {}) }
  for (const [k, v] of Object.entries(dlO)) {
    if (v !== '' && v !== undefined) o[k] = v
  }
  const diff = parseDifficulty(o)
  const featured = Number(o['19'] || 0) > 0
  const epic = Number(o['42'] || 0) > 0
  const likes = Number(o['14'] || 0)
  const objects = num(o['45'])
  const songId = o['35'] && o['35'] !== '0' ? o['35'] : null
  const song = songId ? searchEntry?.song : null
  let songName
  if (songId) songName = song?.['2'] || `Song ID ${songId}`
  else {
    const idx = Number(o['12'] || 0)
    songName = OFFICIAL_SONGS[idx] || `Official Track #${idx}`
  }
  let description = ''
  try { description = o['3'] ? Buffer.from(o['3'], 'base64').toString('utf8') : '' } catch {}
  return {
    id: num(o['1']),
    name: o['2'],
    author: searchEntry?.creator?.name || '-',
    authorID: num(searchEntry?.creator?.accountID),
    difficulty: diff.text,
    difficultyFace: diff.face + (epic ? '-epic' : featured ? '-featured' : ''),
    length: LENGTHS[Number(o['15'])] || '-',
    gameVersion: fmtGameVersion(o['13']),
    version: num(o['5']),
    stars: Number(o['18'] || 0),
    downloads: Number(o['10'] || 0),
    likes,
    disliked: likes < 0,
    coins: num(o['37']),
    verifiedCoins: o['38'] === '1',
    objects,
    large: (objects || 0) > 40000,
    featured,
    epic,
    twoPlayer: o['31'] === '1',
    password: decodePassword(o['27']),
    copiedID: num(o['30']),
    customSong: songId ? Number(songId) : 0,
    songName,
    songAuthor: song?.['4'],
    songSize: song?.['5'],
    description,
    uploaded: o['28'],
    updated: o['29']
    // orbs, diamonds, cp, demonList: tidak tersedia dari server resmi GD
  }
}

// Bentuk ringkas gaya GDBrowser (untuk searchgd): field yang dipakai levelLine.
function toSearchRow (entry) {
  const o = entry.o
  const diff = parseDifficulty(o)
  const songId = o['35']
  return {
    id: o['1'],
    name: o['2'],
    author: entry.creator?.name || '-',
    difficulty: diff.text,
    stars: Number(o['18'] || 0),
    featured: Number(o['19'] || 0) > 0,
    epic: Number(o['42'] || 0) > 0,
    downloads: Number(o['10'] || 0),
    likes: Number(o['14'] || 0),
    length: LENGTHS[Number(o['15'])] || '-',
    songName: songId && songId !== '0'
      ? (entry.song?.['2'] || `Song ID ${songId}`)
      : `Official Track #${o['12'] ?? '-'}`
  }
}

// ── GDBrowser (sering 403 Cloudflare dari VPS; pemanggil wajib fallback) ──
async function gdbSearch (query, count = 5) {
  const res = await axios.get(`${GDBROWSER_URL}/api/search/${encodeURIComponent(query)}`, {
    params: { count },
    timeout: 10000,
    headers: { 'User-Agent': 'xoriznBot/1.0', Accept: 'application/json' },
    validateStatus: () => true
  })
  const data = res.data
  if (data === -1 || data === '-1' || (Array.isArray(data) && data.length === 0)) return []
  if (res.status >= 400 || !Array.isArray(data)) throw new Error(`GDBROWSER_${res.status}`)
  return data.slice(0, count)
}

async function gdbLevel (query) {
  const byId = /^\d+$/.test(query) || /^(daily|weekly)$/i.test(query)
  const url = byId
    ? `${GDBROWSER_URL}/api/level/${encodeURIComponent(query)}`
    : `${GDBROWSER_URL}/api/search/${encodeURIComponent(query)}`
  const res = await axios.get(url, {
    params: byId ? undefined : { count: 1 },
    timeout: 10000,
    headers: { 'User-Agent': 'xoriznBot/1.0', Accept: 'application/json' },
    validateStatus: () => true
  })
  const data = res.data
  if (data === -1 || data === '-1') return null
  if (res.status >= 400) throw new Error(`GDBROWSER_${res.status}`)
  if (byId) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('GDBROWSER_INVALID')
    return data
  }
  if (!Array.isArray(data)) throw new Error('GDBROWSER_INVALID')
  return data[0] || null
}

async function gdbDaily (type) {
  const url = type === 'weekly'
    ? `${GDBROWSER_URL}/api/level/weekly`
    : type === 'event'
      ? `${GDBROWSER_URL}/api/level/event`
      : `${GDBROWSER_URL}/api/level/daily`
  const res = await axios.get(url, {
    timeout: 20000,
    headers: { 'User-Agent': 'xoriznBot/1.0', Accept: 'application/json' },
    validateStatus: () => true
  })
  if (res.status >= 400) throw new Error(`GDBROWSER_${res.status}`)
  const data = res.data
  if (!data || data === '-1') throw new Error('Level tidak ditemukan')
  return data
}

// ── Boomlings (server resmi GD; terverifikasi live dari VPS 2026-11-29) ──
async function searchBoomlings (query, limit = 5) {
  const text = await gdPost('getGJLevels21.php', { str: query, type: '0', page: '0', total: '0' })
  if (text === '-1' || text === '') return []
  return parseSearchResponse(text).slice(0, limit).map(toSearchRow)
}

async function fetchLevelBoomlings (query) {
  const q = String(query).toLowerCase()
  let levelId = null
  let base = null
  let dlO = null
  if (q === 'daily' || q === 'weekly') {
    const dl = await gdPost('downloadGJLevel22.php', { levelID: q === 'daily' ? '-1' : '-2' })
    if (!dl || dl === '-1') return null
    dlO = parseKV(dl.split('#')[0])
    levelId = dlO['1']
  } else if (/^\d+$/.test(query)) {
    levelId = query
  } else {
    const res = await gdPost('getGJLevels21.php', { str: query, type: '0', page: '0', total: '0' })
    if (!res || res === '-1') return null
    base = parseSearchResponse(res)[0]
    if (!base) return null
    levelId = base.o['1']
  }
  if (!base && levelId) {
    try {
      const res = await gdPost('getGJLevels21.php', { str: levelId, type: '0', page: '0', total: '0' })
      if (res && res !== '-1') base = parseSearchResponse(res)[0]
    } catch (e) { console.error('[gdapi] search by ID gagal:', e.message) }
  }
  if (!dlO && levelId) {
    try {
      const dl = await gdPost('downloadGJLevel22.php', { levelID: levelId })
      if (dl && dl !== '-1') dlO = parseKV(dl.split('#')[0])
    } catch (e) { console.error('[gdapi] download level gagal:', e.message) }
  }
  if (!base && !dlO) return null
  return normalizeLevel(base, dlO || {})
}

async function fetchImageBuffer (url) {
  try {
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 8000,
      headers: { 'User-Agent': 'xoriznBot/1.0' },
      validateStatus: s => s === 200
    })
    const type = String(res.headers['content-type'] || '')
    if (!type.startsWith('image/')) return null
    return Buffer.from(res.data)
  } catch { return null }
}

module.exports = {
  GDBROWSER_URL, BOOMLINGS_URL,
  fmtNum, fmtOpt,
  gdbSearch, gdbLevel, gdbDaily,
  searchBoomlings, fetchLevelBoomlings, fetchImageBuffer
}
