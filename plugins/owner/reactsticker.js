// Stage 5 Batch C #104 — react sticker (adaptasi HITOSHIMD-V4 plugins/owner/reactsticker.js, MIT)
// Perubahan dari sumber: penyimpanan lib/database/reactstc.json dipertahankan
// (relatif terhadap root target: lib/database/reactstc.json); m.quoted dibaca
// sesuai bentuk target (lib/wa/normalize.js: quoted.sender, quoted.msg,
// m.msg.contextInfo.stanzaId); SEMUA command kini rowner — sumber membiarkan
// non-owner memakai .reactstc, di target dibatasi ke owner (anti-spam reaksi).
'use strict'
const fs = require('fs')
const path = require('path')

const STC_PATH = path.join(__dirname, '..', '..', 'lib', 'database', 'reactstc.json')
const MAX_REACT = 100
const DELAY = 500
const KEYS = ['url', 'fileSha256', 'fileEncSha256', 'mediaKey', 'mimetype', 'directPath', 'fileLength', 'mediaKeyTimestamp', 'isAnimated', 'isAvatar']

const load = () => {
  try {
    if (!fs.existsSync(STC_PATH)) { fs.mkdirSync(path.dirname(STC_PATH), { recursive: true }); fs.writeFileSync(STC_PATH, '[]') }
    const d = JSON.parse(fs.readFileSync(STC_PATH, 'utf8'))
    return Array.isArray(d) ? d : []
  } catch { return [] }
}
const save = (list) => fs.writeFileSync(STC_PATH, JSON.stringify(list, null, 2))
const idOf = (j) => String(j || '').split('@')[0].split(':')[0]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const running = new Set()

let handler = async (m, { conn, command, args, usedPrefix }) => {
  const _ALIASMAP = { 'cle': 'clearstc', 'reac': 'reactstc' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const cmd = String(command).toLowerCase()
  const p = usedPrefix || '.'

  if (cmd === 'addstc') {
    if (!m.quoted) return m.reply('Reply stiker yang mau ditambahkan')
    if (!String(m.quoted.mtype || '').includes('sticker')) return m.reply('Yang kamu reply bukan sticker')
    const raw = JSON.parse(JSON.stringify(m.quoted.msg || m.quoted))
    const st = {}
    for (const k of KEYS) if (raw[k] !== undefined) st[k] = raw[k]
    if (typeof st.mediaKey !== 'string' || !st.directPath) return m.reply('Data sticker tidak lengkap, coba sticker lain')
    const list = load()
    if (list.some((s) => s.fileSha256 === st.fileSha256)) return m.reply('Sticker ini sudah ada di database')
    list.push(st); save(list)
    return m.reply(`Sticker berhasil ditambahkan! Total sticker: ${list.length}`)
  }

  if (cmd === 'delstc') {
    const list = load()
    if (!list.length) return m.reply('Database sticker masih kosong')
    const n = parseInt(args[0], 10)
    if (isNaN(n) || n < 1) return m.reply(`Contoh: ${p}delstc 1`)
    if (n > list.length) return m.reply(`Total sticker di database cuma ${list.length}`)
    list.splice(0, n); save(list)
    return m.reply(`Berhasil menghapus ${n} sticker. Sisa sticker: ${list.length}`)
  }

  if (cmd === 'clearstc') {
    const total = load().length
    if (!total) return m.reply('Database sticker sudah kosong')
    save([])
    return m.reply(`Berhasil menghapus semua sticker (${total} sticker)`)
  }

  // reactstc
  if (!m.quoted) return m.reply('Reply chat orang yang mau di-react stiker')
  const stickers = load()
  if (!stickers.length) return m.reply(`Database sticker masih kosong, tambah dulu pakai ${p}addstc`)
  let n = parseInt(args[0], 10)
  if (isNaN(n) || n < 1) return m.reply(`Contoh: ${p}reactstc 30`)
  if (n > MAX_REACT) n = MAX_REACT
  if (running.has(m.chat)) return m.reply('Reaksi stiker di chat ini masih berjalan, tunggu selesai.')

  const ctx = (m.msg && m.msg.contextInfo) || {}
  const stanzaId = ctx.stanzaId || (m.quoted.key && m.quoted.key.id)
  const quotedSender = ctx.participant || m.quoted.sender
  if (!stanzaId) return m.reply('Gagal membaca pesan yang di-reply, coba reply ulang.')
  const mine = [(conn.user && (conn.user.id || conn.user.jid)), conn.user && conn.user.lid].filter(Boolean).map(idOf)
  const isMine = mine.includes(idOf(quotedSender)) || !!m.quoted.fromMe
  const targetKey = {
    remoteJid: m.chat,
    fromMe: isMine,
    id: stanzaId,
    ...(m.isGroup && !isMine ? { participant: quotedSender } : {})
  }

  running.add(m.chat)
  let sent = 0
  try {
    for (let i = 0; i < n; i++) {
      await conn.relayMessage(m.chat, {
        messageContextInfo: { messageAssociation: { associationType: 11, parentMessageKey: targetKey } },
        stickerMessage: stickers[i % stickers.length]
      }, {})
      sent++
      if (i < n - 1) await sleep(DELAY)
    }
  } catch (e) {
    console.error('[REACTSTC]', e.message)
    return m.reply(`❌ Berhenti di ${sent}/${n} reaksi: ${e.message}`)
  } finally { running.delete(m.chat) }
  if (sent < parseInt(args[0], 10)) return m.reply(`ℹ️ Dibatasi maksimal ${MAX_REACT} reaksi per perintah. Terkirim: ${sent}.`)
  return m.reply(`✅ Terkirim ${sent} reaksi stiker.`)
}

handler.help = ['addstc', 'delstc', 'clearstc', 'reactstc <jumlah>']
handler.tags = ['owner']
handler.command = /^(addstc|delstc|clearstc|reactstc|cle|reac)$/i
handler.rowner = true

module.exports = handler
