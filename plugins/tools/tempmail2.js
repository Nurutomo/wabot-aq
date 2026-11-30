// Diadaptasi dari xorizn-bot src/plugins/tools/tempmail2.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. createStore (lib/store sumber, tidak ada di target) diganti
// global.db.data.tempmail2 (lowdb target, pola plugins/game/bank.js); userOf diganti m.sender langsung.
// Endpoint https://api.lmngh.site/api (liveness VPS 200) dipertahankan; token akses disimpan di DB
// dan TIDAK pernah ditampilkan (seperti sumber). Cooldown buat baru 30 detik dipertahankan.
// Command dipertahankan: tempmail2, tmail2, tm2, emailx.
const axios = require('axios')
const cheerio = require('cheerio')

const API = 'https://api.lmngh.site/api'
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Content-Type': 'application/json',
  Accept: 'application/json, text/plain, */*',
  Origin: 'https://lmngh.site',
  Referer: 'https://lmngh.site/'
}
const COOLDOWN = 30 * 1000
const clean = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n)

function getUsers() {
  if (!global.db) global.db = { data: {} }
  if (!global.db.data) global.db.data = {}
  if (!global.db.data.tempmail2) global.db.data.tempmail2 = { users: {} }
  if (!global.db.data.tempmail2.users) global.db.data.tempmail2.users = {}
  return global.db.data.tempmail2.users
}

function htmlToText(html) {
  try {
    const $ = cheerio.load(html)
    $('script,style,head').remove()
    $('br').replaceWith('\n')
    $('p,div,tr,li,h1,h2,h3').append('\n')
    return $.root().text().replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n').trim()
  } catch {
    return String(html || '').replace(/<[^>]+>/g, ' ').trim()
  }
}

function links(m) {
  const out = new Set()
  const html = String(m.html_body || '')
  for (const x of html.matchAll(/href=["']([^"']+)["']/gi)) if (/^https?:\/\//i.test(x[1])) out.add(x[1])
  for (const x of String(m.text_body || '').matchAll(/https?:\/\/[^\s<>"']+/gi)) out.add(x[0])
  return [...out]
}

function otp(text) {
  const t = String(text || '')
  const near = t.match(/(?:kode|code|otp|verification|verifikasi|pin)[^\d\n]{0,40}(\d{4,8})\b/i)
  if (near) return near[1]
  const any = t.match(/(?<![\d.,])\d{6}(?![\d.,])/)
  return any ? any[0] : ''
}

async function inbox(token) {
  const { data } = await axios.get(`${API}/inbox`, { params: { token }, headers: HEADERS, timeout: 15000, validateStatus: () => true })
  if (!data || !data.success) throw new Error((data && data.message) || 'inbox gagal')
  return data
}

let handler = async (m, { args, usedPrefix }) => {
  const id = m.sender
  const users = getUsers()
  const mine = users[id]
  const sub = (args[0] || '').toLowerCase()
  if (sub === 'hapus' || sub === 'delete') {
    delete users[id]
    return m.reply('🗑️ Email sementara dilupakan dari bot.')
  }
  if (sub === 'baru' || sub === 'new' || sub === 'create' || (!sub && !mine)) {
    if (mine && Date.now() - mine.at < COOLDOWN) return m.reply(`Tunggu ${Math.ceil((COOLDOWN - (Date.now() - mine.at)) / 1000)} detik sebelum membuat email baru.`)
    try {
      const { data } = await axios.post(`${API}/create-inbox`, {}, { headers: HEADERS, timeout: 15000, validateStatus: () => true })
      if (!data || !data.success || !data.email || !data.access_token) throw new Error('respons tidak memuat email/token')
      const exp = Date.now() + (data.expires_in || 86400) * 1000
      users[id] = { email: data.email, token: data.access_token, at: Date.now(), exp }
      return m.reply(`📧 EMAIL SEMENTARA\n\nEmail: ${data.email}\nAktif: ${((data.expires_in || 86400) / 3600).toFixed(1)} jam\n\nCek kotak masuk: ${usedPrefix}tempmail2 inbox\nJangan dipakai untuk akun penting.`)
    } catch (err) {
      console.log('[TEMPMAIL2]', err.message)
      return m.reply('❌ Gagal membuat email sementara. Coba lagi nanti.')
    }
  }
  if (!mine) return m.reply(`Belum punya email sementara. Buat dengan ${usedPrefix}tempmail2 baru`)
  if (mine.exp && Date.now() > mine.exp) {
    delete users[id]
    return m.reply(`⌛ Email ${mine.email} sudah kedaluwarsa. Buat yang baru: ${usedPrefix}tempmail2 baru`)
  }
  let data
  try {
    data = await inbox(mine.token)
  } catch (err) {
    console.log('[TEMPMAIL2]', err.message)
    return m.reply('❌ Gagal membaca kotak masuk. Coba lagi nanti.')
  }
  const msgs = Array.isArray(data.messages) ? data.messages : []
  if (sub === 'baca' || sub === 'read') {
    const n = parseInt(args[1], 10)
    const msg = msgs[n - 1]
    if (!msg) return m.reply(`Nomor tidak valid. Lihat daftar: ${usedPrefix}tempmail2 inbox`)
    const body = (msg.text_body && String(msg.text_body).trim()) || htmlToText(msg.html_body) || '(tanpa isi teks)'
    const code = otp(body)
    const ls = links(msg).filter((l) => !/unsubscribe|\.(png|jpe?g|gif)(\?|$)/i.test(l)).slice(0, 3)
    return m.reply(
      [
        `📩 #${n} ${clean(msg.subject, 100) || '(tanpa subjek)'}`,
        `Dari: ${clean(msg.sender_name ? `${msg.sender_name} <${msg.sender}>` : msg.sender, 90) || '-'}`,
        code ? `Kode OTP: ${code}` : '',
        ...ls.map((l, i) => `Link ${i + 1}: ${l}`),
        '',
        body.replace(/\r/g, '').slice(0, 1500) + (body.length > 1500 ? '\n…(dipotong)' : '')
      ].filter((x, i) => x !== '' || i > 3).join('\n')
    )
  }
  if (!msgs.length) return m.reply(`📭 Kotak masuk masih kosong.\nEmail: ${mine.email}\nCek lagi beberapa detik lagi: ${usedPrefix}tempmail2 inbox`)
  return m.reply(
    [
      `📬 KOTAK MASUK (${msgs.length})`,
      `Email: ${mine.email}`,
      '',
      ...msgs.slice(0, 10).map((mm, i) => `${i + 1}. ${clean(mm.subject, 60) || '(tanpa subjek)'}\n   ${clean(mm.sender, 50) || '-'}`),
      '',
      `Baca isi: ${usedPrefix}tempmail2 baca <no>`
    ].join('\n')
  )
}
handler.help = ['tempmail2 baru|inbox|baca <no>|hapus']
handler.tags = ['tools']
handler.command = /^(tempmail2|tmail2|tm2|emailx|tem)$/i

module.exports = handler
