// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-stalk.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-stalk.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-stalk.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: stalker Rara-AI — profil Roblox, profil YouTube, profil TikTok.
// Implementasi ditulis dari nol memakai API/halaman publik tanpa key:
//  - Roblox: users.roblox.com resmi (username -> id -> profil + teman) +
//    thumbnails.roblox.com (avatar headshot)
//  - YouTube: halaman channel youtube.com/@handle (data publik di HTML)
//  - TikTok: halaman tiktok.com/@username (data publik SIGI_STATE di HTML)
// Klaster 2883 (zelff) & 3032 (ffstalk2) TIDAK ditulis ulang: sumbernya zelapi.eu.cc
// (butuh apikey) dan api.nexray.web.id (host mati — tidak resolve dari VPS,
// dites 2026-11-29); tidak ada API publik Free Fire yang terverifikasi.
// 3230 (tiktokstalk) ditulis ulang via halaman TikTok (bukan firefly.maiku.my.id
// yang juga mati DNS).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const config = {
  name: 'robloxstalk2',
  alias: ['rbxstalk2', 'robloxstalker2', 'ytstalk2', 'ytstalker2', 'ydstalk2', 'tiktokstalk', 'robl', 'rbx', 'rbl', 'ytst', 'yt2', 'yd', 'tikk'],
  category: 'search',
  description: 'Stalk profil publik: Roblox, YouTube, TikTok',
  usage: '.robloxstalk2 <username> | .ytstalk2 <@channel> | .tiktokstalk <username>'
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, tries = 3, opts = {}) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios({ method: opts.method || 'get', url, timeout: 25000, data: opts.data, headers: { 'User-Agent': UA, ...(opts.headers || {}) }, validateStatus: () => true })
      if (r.status === 200) return r.data
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
async function getText(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }, validateStatus: () => true })
      if (r.status === 200) return String(r.data || '')
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
const fmtNum = (n) => Number(n || 0).toLocaleString('id-ID')
const short = (s, n = 200) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t }

async function robloxText(username, m, sock) {
  const d = await getJson('https://users.roblox.com/v1/usernames/users', 3, { method: 'post', data: { usernames: [username], excludeBannedUsers: false }, headers: { 'Content-Type': 'application/json' } })
  const user = (d?.data || [])[0]
  if (!user?.id) return { text: `Pengguna Roblox "${username}" tidak ditemukan.` }
  const id = user.id
  const [profile, friends] = await Promise.all([
    getJson(`https://users.roblox.com/v1/users/${id}`, 2).catch(() => ({})),
    getJson(`https://friends.roblox.com/v1/users/${id}/friends/count`, 2).catch(() => ({}))
  ])
  let avatar = null
  try {
    const th = await getJson(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${id}&size=150x150&format=Png`, 2)
    avatar = th?.data?.[0]?.imageUrl || null
  } catch {}
  const created = profile.created ? String(profile.created).slice(0, 10) : '-'
  const text = `🎮 *Profil Roblox*\n\nNama: ${profile.displayName || user.displayName || user.name} (@${user.name})\nID: ${id}\nDeskripsi: ${short(profile.description || '(kosong)', 200)}\nDibuat: ${created}\nTeman: ${friends.count != null ? fmtNum(friends.count) : '-'}\n${profile.isBanned ? '⚠️ Akun ini di-banned.' : ''}\n\nProfil: https://www.roblox.com/users/${id}/profile`
  return { text, avatar }
}

async function youtubeText(handle) {
  let h = String(handle || '').trim().replace(/^@/, '')
  if (!h) throw new Error('contoh: .ytstalk2 pewdiepie')
  const html = await getText(`https://www.youtube.com/@${encodeURIComponent(h)}`)
  const pick = (re) => { const m2 = html.match(re); return m2 ? m2[1] : '' }
  const channelId = pick(/"channelId":"(UC[\w-]{22})"/)
  const subs = pick(/"subscriberCountText":\s*\{\s*"simpleText":"([^"]+)"/) || pick(/"subscriberCountText":\s*\{\s*"accessibility":\s*\{\s*"accessibilityData":\s*\{\s*"label":"([^"]+)"/)
  const videos = pick(/"videoCountText":\s*\{\s*"simpleText":"([^"]+)"/)
  const views = pick(/"viewCountText":\s*\{\s*"simpleText":"([^"]+)"/)
  const name = pick(/"channelName":"([^"]+)"/) || pick(/<title>([^<]+) - YouTube<\/title>/) || h
  const desc = pick(/"description":\s*\{\s*"simpleText":"((?:[^"\\]|\\.)*)"/)
  const joined = pick(/"joinedDateText":\s*\{\s*"content":\s*"([^"]+)"/)
  if (!channelId && !subs) return `Channel YouTube "@${h}" tidak ditemukan atau tidak bisa dibaca.`
  const lines = [`▶️ *Channel YouTube*`, ``, `Nama: ${name.replace(/\\"/g, '"')}`, `Handle: @${h}`]
  if (channelId) lines.push(`Channel ID: ${channelId}`)
  if (subs) lines.push(`Subscriber: ${subs}`)
  if (videos) lines.push(`Video: ${videos}`)
  if (views) lines.push(`Total views: ${views}`)
  if (joined) lines.push(`Bergabung: ${joined}`)
  if (desc) lines.push(`\nTentang: ${short(desc.replace(/\\n/g, ' ').replace(/\\"/g, '"'), 300)}`)
  lines.push(`\nLink: https://www.youtube.com/@${h}`)
  return lines.join('\n')
}

async function tiktokText(username) {
  let u = String(username || '').trim().replace(/^@/, '')
  if (!u) throw new Error('contoh: .tiktokstalk tiktok')
  const html = await getText(`https://www.tiktok.com/@${encodeURIComponent(u)}`)
  const num = (re) => { const m2 = html.match(re); return m2 ? m2[1] : null }
  const str = (re) => { const m2 = html.match(re); return m2 ? m2[1] : '' }
  const follower = num(/"followerCount":(\d+)/)
  const following = num(/"followingCount":(\d+)/)
  const hearts = num(/"heartCount":(\d+)/) || num(/"heart":(\d+)/)
  const videos = num(/"videoCount":(\d+)/)
  const nickname = str(/"nickname":"((?:[^"\\]|\\.)*)"/)
  const signature = str(/"signature":"((?:[^"\\]|\\.)*)"/)
  const avatar = str(/"avatarLarger":"((?:[^"\\]|\\.)*)"/).replace(/\\u002F/g, '/')
  const verified = /"verified":true/.test(html.slice(0, 200000))
  if (!follower && !nickname) return `Akun TikTok "@${u}" tidak ditemukan atau tidak bisa dibaca.`
  const lines = [`🎵 *Profil TikTok*`, ``, `Nama: ${nickname.replace(/\\"/g, '"') || u} (@${u})${verified ? ' ✅ terverifikasi' : ''}`]
  if (signature) lines.push(`Bio: ${short(signature.replace(/\\n/g, ' ').replace(/\\"/g, '"'), 200)}`)
  if (follower != null) lines.push(`Followers: ${fmtNum(follower)}`)
  if (following != null) lines.push(`Following: ${fmtNum(following)}`)
  if (hearts != null) lines.push(`Total likes: ${fmtNum(hearts)}`)
  if (videos != null) lines.push(`Video: ${fmtNum(videos)}`)
  lines.push(`\nLink: https://www.tiktok.com/@${u}`)
  return { text: lines.join('\n'), avatar: avatar || null }
}

async function sendImageIfAny(m, sock, text, imageUrl) {
  if (imageUrl && sock && typeof sock.sendMessage === 'function') {
    try {
      const r = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      const buf = Buffer.from(r.data || [])
      if (r.status === 200 && buf.length > 500) {
        await sock.sendMessage(m.chat, { image: buf, caption: text }, { quoted: m })
        return true
      }
    } catch {}
  }
  await m.reply(text)
  return false
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'rbl': 'robloxstalker2', 'rbx': 'rbxstalk2', 'robl': 'robloxstalk2', 'tikk': 'tiktokstalk', 'yd': 'ydstalk2', 'yt2': 'ytstalker2', 'ytst': 'ytstalk2' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  try {
    if (['rbxstalk2', 'robloxstalk2', 'robloxstalker2'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}robloxstalk2 builderman`)
      const { text: t, avatar } = await robloxText(text.split(/\s+/)[0], m, sock)
      return sendImageIfAny(m, sock, t, avatar)
    }
    if (['ytstalk2', 'ytstalker2', 'ydstalk2'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}ytstalk2 pewdiepie`)
      return m.reply(await youtubeText(text.split(/\s+/)[0]))
    }
    if (command === 'tiktokstalk') {
      if (!text) return m.reply(`Contoh: ${p}tiktokstalk tiktok`)
      const { text: t, avatar } = await tiktokText(text.split(/\s+/)[0])
      return sendImageIfAny(m, sock, t, avatar)
    }
    return m.reply(`Contoh: ${p}robloxstalk2 builderman | ${p}ytstalk2 pewdiepie | ${p}tiktokstalk tiktok`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['robloxstalk2 <username>', 'ytstalk2 <@channel>', 'tiktokstalk <username>']
handler.tags = ['search']

module.exports = handler