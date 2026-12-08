// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-upload.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-upload.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-upload.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: tmpfilesorg (convert/tmpfilesorg.js) — upload media ke
// tmpfiles.org (publik, tanpa key; durasi opsional); uploadtmpfiles &
// uploadtmpfilesxemoz (tools/uploadtmpfiles*.js) — upload media ke
// api-xemoz-official.my.id (publik, tanpa key); tempmailv2 (tools/tempmailv2.js)
// — email sementara via api.catchmail.io (publik, tanpa key): new/inbox/
// read/delete/gen. Semua endpoint publik, tanpa key. Ditulis dari nol.
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getMedia(m) {
  const q = m.quoted
  if (q && typeof q.download === 'function') { try { const b = await q.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  if (typeof m.download === 'function') { try { const b = await m.download(); if (Buffer.isBuffer(b) && b.length > 50) return b } catch {} }
  return null
}
function parseDuration(s) {
  if (!s) return null
  const mm = String(s).match(/^(\d+)\s*([smhd])?$/i)
  if (!mm) return null
  const n = parseInt(mm[1], 10)
  const mult = { s: 1, m: 60, h: 3600, d: 86400 }[(mm[2] || 'm').toLowerCase()]
  return n * mult
}
function fmtSize(n) {
  if (n < 1024) return n + ' B'
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'
  return (n / 1048576).toFixed(2) + ' MB'
}
function extFor(m) {
  const mt = String(m?.quoted?.mimetype || '')
  if (mt.includes('png')) return '.png'
  if (mt.includes('webp')) return '.webp'
  if (mt.includes('mp4')) return '.mp4'
  if (mt.includes('gif')) return '.gif'
  if (mt.includes('pdf')) return '.pdf'
  if (mt.includes('mp3') || mt.includes('audio')) return '.mp3'
  return '.jpg'
}
const CATCHMAIL = 'https://api.catchmail.io'
const CATCH_DOMAIN = 'catchmail.io'
async function catchmail(path) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15000)
  try {
    const res = await fetch(CATCHMAIL + path, { headers: { Accept: 'application/json' }, signal: ctrl.signal })
    const j = await res.json().catch(() => null)
    if (!res.ok) throw new Error('HTTP ' + res.status)
    return j
  } finally { clearTimeout(timer) }
}
function randomLocalPart() {
  const cons = 'bcdfghjklmnpqrstvwxz'
  const vow = 'aeiou'
  let out = ''
  for (let i = 0; i < 8; i++) out += (i % 2 === 0 ? cons : vow)[Math.floor(Math.random() * (i % 2 === 0 ? cons.length : vow.length))]
  return out + Math.floor(Math.random() * 100)
}

const config = {
  name: 'tmpfilesorg',
  alias: ['tmpfilesorg', 'uploadtmpfiles', 'uploadtmpfilesxemoz', 'tempmailv2', 'tmp', 'upl', 'uplo', 'temp'],
  category: 'tools',
  description: 'Upload file sementara (tmpfiles.org / Xemoz) & email sementara (CatchMail)',
  usage: '.tmpfilesorg [durasi] (reply/kirim media) | .uploadtmpfiles (reply/kirim media) | .uploadtmpfilesxemoz (reply/kirim media) | .tempmailv2 new <username>|inbox [email]|read <id> [email]|delete <id> <email>|gen'
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'temp': 'tempmailv2', 'tmp': 'tmpfilesorg', 'upl': 'uploadtmpfiles', 'uplo': 'uploadtmpfilesxemoz' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')

  if (cmd === 'tmpfilesorg') {
    const durArg = text.split(/\s+/)[0] || ''
    const expireSec = parseDuration(durArg)
    const buf = await getMedia(m)
    if (!buf) return m.reply('📁 *tmpfiles.org*\n\nReply atau kirim media dengan caption ' + p + 'tmpfilesorg untuk dapat link sementara.\n\nDurasi opsional: angka = menit, atau pakai satuan s/m/h/d\nContoh: ' + p + 'tmpfilesorg 60m')
    if (buf.length > 100 * 1024 * 1024) return m.reply('📁 Ukuran file ' + fmtSize(buf.length) + ' melebihi batas server 100 MB. Kompres dulu.')
    try {
      const form = new FormData()
      form.append('file', new Blob([buf], { type: 'application/octet-stream' }), 'file' + extFor(m))
      if (expireSec) form.append('expire', String(expireSec))
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 120000)
      let res
      try { res = await fetch('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: form, signal: ctrl.signal }) } finally { clearTimeout(timer) }
      const j = await res.json().catch(() => null)
      const url = j?.data?.url
      if (!url) throw new Error('upload gagal')
      const lines = [
        'File: ' + fmtSize(buf.length),
        'Link: ' + url,
        expireSec ? 'Kedaluwarsa: ' + new Date(Date.now() + expireSec * 1000).toLocaleString('id-ID') : 'Kedaluwarsa: default server (60 menit)'
      ]
      return m.reply('📁 *tmpfiles.org*\n\n' + lines.join('\n'))
    } catch (e) { return m.reply('📁 Upload gagal: ' + String(e?.message || e).slice(0, 120)) }
  }

  if (cmd === 'uploadtmpfiles' || cmd === 'uploadtmpfilesxemoz') {
    const buf = await getMedia(m)
    if (!buf) return m.reply('📤 *UploadTmpFiles*\n\nReply ke file (gambar/video/audio/berkas) ya!\n\nCara pakai:\n1. Kirim media dengan caption ' + p + cmd + '\n2. Atau reply media dengan ' + p + cmd)
    try {
      const form = new FormData()
      form.append('file', new Blob([buf], { type: 'application/octet-stream' }), 'file' + extFor(m))
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 120000)
      let res
      try { res = await fetch('https://api-xemoz-official.my.id/api/uploader/tempfile.php', { method: 'POST', body: form, signal: ctrl.signal }) } finally { clearTimeout(timer) }
      const j = await res.json().catch(() => null)
      const url = j?.result?.url || j?.url || j?.data?.url || (typeof j?.result === 'string' ? j.result : null)
      if (!url) throw new Error(j?.message || ('HTTP ' + res.status))
      return m.reply('📤 *UploadTmpFiles*\n\nFile: ' + fmtSize(buf.length) + '\nLink: ' + url)
    } catch (e) { return m.reply('📤 *UploadTmpFiles Error*\n\n' + String(e?.message || e).slice(0, 120)) }
  }

  if (cmd === 'tempmailv2') {
    const parts = text.split(/\s+/)
    const sub = (parts[0] || '').toLowerCase()
    const HELP = '📧 *Temp Email V2*\n\n' + p + 'tempmailv2 new <username> — buat email baru\n' + p + 'tempmailv2 gen — buat email acak\n' + p + 'tempmailv2 inbox [email] — lihat inbox\n' + p + 'tempmailv2 read <id> [email] — baca pesan\n' + p + 'tempmailv2 delete <id> <email> — hapus pesan\n\nAPI: api.catchmail.io'
    if (!sub || sub === 'help') return m.reply(HELP)
    if (sub === 'gen' || sub === 'new') {
      let username = sub === 'gen' ? randomLocalPart() : (parts[1] || '')
      if (sub === 'new' && (username.length < 2 || !/^[a-zA-Z0-9._-]+$/.test(username))) return m.reply('📧 *Temp Email V2*\n\nUsername minimal 2 karakter (huruf, angka, titik, underscore, strip).')
      const email = username.toLowerCase() + '@' + CATCH_DOMAIN
      return m.reply('📧 *Temp Email V2*\n\nEmail aktif: ' + email + '\n\nCek inbox: ' + p + 'tempmailv2 inbox ' + email)
    }
    if (sub === 'inbox') {
      const email = parts[1] || ''
      if (!email.includes('@')) return m.reply('📧 *Temp Email V2*\n\nFormat: ' + p + 'tempmailv2 inbox <email>\n\nContoh: ' + p + 'tempmailv2 inbox aizat@catchmail.io')
      try {
        const j = await catchmail('/api/v1/mailbox?address=' + encodeURIComponent(email) + '&page=1&page_size=10')
        const msgs = j?.data?.messages || j?.messages || j?.data || []
        if (!Array.isArray(msgs) || !msgs.length) return m.reply('📧 *Temp Email V2 — ' + email + '*\n\nInbox kosong.')
        const lines = msgs.slice(0, 10).map((x, i) => (i + 1) + '. #' + (x.id || x._id || '?') + ' — ' + (x.subject || '(tanpa subjek)') + '\n   Dari: ' + (x.from || x.sender || '?'))
        return m.reply('📧 *Temp Email V2 — ' + email + '*\n\n' + lines.join('\n') + '\n\nBaca: ' + p + 'tempmailv2 read <id> ' + email)
      } catch (e) { return m.reply('📧 Gagal ambil inbox: ' + String(e?.message || e).slice(0, 100)) }
    }
    if (sub === 'read') {
      const id = parts[1] || ''
      const email = parts[2] || ''
      if (!id || !email.includes('@')) return m.reply('📧 Format: ' + p + 'tempmailv2 read <id> <email>\n\nContoh: ' + p + 'tempmailv2 read abc123 aizat@catchmail.io')
      try {
        const j = await catchmail('/api/v1/message/' + encodeURIComponent(id) + '?mailbox=' + encodeURIComponent(email))
        const msg = j?.data || j
        if (!msg || (!msg.subject && !msg.body && !msg.text)) return m.reply('📧 Pesan tidak ditemukan.')
        const lines = [
          'Dari: ' + (msg.from || msg.sender || '?'),
          'Subjek: ' + (msg.subject || '(tanpa subjek)'),
          'Tanggal: ' + (msg.date || msg.created_at || '-'),
          '',
          String(msg.body || msg.text || msg.html || '').replace(/<[^>]+>/g, '').slice(0, 1500)
        ]
        return m.reply('📧 *Temp Email V2 — Pesan #' + id + '*\n\n' + lines.join('\n'))
      } catch (e) { return m.reply('📧 Gagal ambil pesan: ' + String(e?.message || e).slice(0, 100)) }
    }
    if (sub === 'delete') {
      const id = parts[1] || ''
      const email = parts[2] || ''
      if (!id || !email.includes('@')) return m.reply('📧 Format: ' + p + 'tempmailv2 delete <id> <email>\n\nContoh: ' + p + 'tempmailv2 delete abc123 aizat@catchmail.io')
      try {
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), 15000)
        let res
        try { res = await fetch(CATCHMAIL + '/api/v1/message/' + encodeURIComponent(id) + '?mailbox=' + encodeURIComponent(email), { method: 'DELETE', signal: ctrl.signal }) } finally { clearTimeout(timer) }
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return m.reply('📧 Pesan #' + id + ' dihapus.')
      } catch (e) { return m.reply('📧 Gagal hapus pesan: ' + String(e?.message || e).slice(0, 100)) }
    }
    return m.reply(HELP)
  }

  return m.reply('📁 *Upload Tools*\n\n' + p + 'tmpfilesorg [durasi] (reply media)\n' + p + 'uploadtmpfiles (reply media)\n' + p + 'tempmailv2 new <username>')
}

handler.command = ['tmpfilesorg', 'uploadtmpfiles', 'uploadtmpfilesxemoz', 'tempmailv2', 'temp', 'tmp', 'upl', 'uplo']
handler.help = ['tmpfilesorg [durasi]', 'uploadtmpfiles', 'uploadtmpfilesxemoz', 'tempmailv2 new <username>']
handler.tags = ['tools']
module.exports = handler