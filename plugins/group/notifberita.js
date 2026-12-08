'use strict'
/**
 * Notifikasi berita detik.com berkala di grup.
 * Diadaptasi dari xorizn-bot (ISC)
 * src/engine/lumen/plugins/misc/notifberita.js
 * — Stage 9 Batch C (G089), 2026-11-29.
 *
 * Perubahan dari sumber:
 * - `handler.all` (hook global — adapter melewatinya) diganti pemindaian
 *   interval saat modul dimuat + saat diaktifkan (pola yang sama dipakai
 *   plugins/group/mutegc.js: `ensureTicker` + guard global).
 * - `conn.sendMessage` diganti sock mentah `(conn.sock || conn)`; pengiriman
 *   berkala memakai `(global.conn.sock || global.conn)`.
 * - `global.db.data.chats[].notifberita` dipertahankan.
 * - axios + cheerio sudah ada di node_modules target (tanpa npm install).
 * - Scraper detik.com diverifikasi dari VPS: GET /terpopuler HTTP 200,
 *   20 item `.list-content__item` (2026-11-29).
 * Gate: admin grup atau owner bot (dicek di dalam handler, seperti sumber).
 */
const axios = require('axios')
const cheerio = require('cheerio')

const delay = ms => new Promise(r => setTimeout(r, ms))
if (!global.beritaInterval) global.beritaInterval = new Map()

class DetikNews {
  constructor() {
    this.baseUrl = 'https://www.detik.com'
    this.headers = {
      'user-agent': 'Mozilla/5.0',
      referer: 'https://www.detik.com/',
      origin: 'https://www.detik.com/',
      accept: '*/*',
    }
  }

  async populer() {
    const { data } = await axios.get(this.baseUrl + '/terpopuler', { headers: this.headers })
    const $ = cheerio.load(data)
    let results = []
    $('.list-content__item').each((i, el) => {
      let title = $(el).find('.media__title').text().trim()
      let link = $(el).find('a').attr('href')
      let time = $(el).find('.media__date').text().trim()
      let image = $(el).find('img').attr('src')
      if (title && link) results.push({ no: i + 1, judul: title, jam: time, url: link, image })
    })
    return results
  }

  async search(query) {
    const url = `${this.baseUrl}/search/searchall?query=${encodeURIComponent(query)}`
    const { data } = await axios.get(url, { headers: this.headers })
    const $ = cheerio.load(data)
    let results = []
    $('.list-content__item').each((i, el) => {
      let title = $(el).find('.media__title').text().trim()
      let link = $(el).find('.media__title a').attr('href')
      let time = $(el).find('.media__date span').attr('title') || $(el).find('.media__date').text().trim()
      let image = $(el).find('img').attr('src')
      if (title && link) results.push({ no: i + 1, judul: title, jam: time, url: link, image })
    })
    return results
  }
}

function rawSock(conn) {
  return (conn && conn.sock) || conn || (global.conn && global.conn.sock) || global.conn
}

async function sendBerita(sock, jid) {
  let chat = global.db.data.chats[jid]
  if (!chat || !chat.notifberita || !chat.notifberita.status) return
  try {
    const detik = new DetikNews()
    let keyword = chat.notifberita.keyword || 'populer'
    let results = keyword === 'populer' ? await detik.populer() : await detik.search(keyword)
    if (!results.length) return
    let berita = results[0]
    if (chat.notifberita.lastUrl === berita.url) return
    chat.notifberita.lastUrl = berita.url
    let teks = `乂 *NOTIFIKASI BERITA DETIK*\n\n📰 *Judul:* ${berita.judul}\n🕒 *Waktu:* ${berita.jam || '-'}\n🔍 *Mode:* ${keyword}\n\n🔗 ${berita.url}`
    if (berita.image) {
      await sock.sendMessage(jid, { image: { url: berita.image }, caption: teks })
    } else {
      await sock.sendMessage(jid, { text: teks })
    }
  } catch (e) {
    console.log('Notif Berita Error:', e)
  }
}

function startBerita(sock, jid) {
  let chat = global.db.data.chats[jid]
  if (!chat || !chat.notifberita || !chat.notifberita.status) return
  if (global.beritaInterval.has(jid)) {
    clearInterval(global.beritaInterval.get(jid))
    global.beritaInterval.delete(jid)
  }
  let menit = chat.notifberita.interval || 30
  let timer = setInterval(() => { sendBerita(sock, jid) }, menit * 60 * 1000)
  if (timer.unref) timer.unref()
  global.beritaInterval.set(jid, timer)
}

// Pengganti handler.all sumber: saat modul dimuat, hidupkan kembali interval
// untuk grup yang status notifberitanya masih aktif (mis. setelah restart).
function ensureBeritaTimers() {
  try {
    const sock = rawSock()
    if (!sock || !global.db || !global.db.data || !global.db.data.chats) return
    for (let jid of Object.keys(global.db.data.chats)) {
      let chat = global.db.data.chats[jid]
      if (chat && chat.notifberita && chat.notifberita.status && !global.beritaInterval.has(jid)) {
        startBerita(sock, jid)
      }
    }
  } catch {}
}
ensureBeritaTimers()

let handler = async (m, { conn, text, command, usedPrefix, isAdmin, isOwner }) => {
  const _ALIASMAP = { 'not': 'notifberita', 'se': 'setberita', 'inte': 'intervalberita' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  if (!m.isGroup) return m.reply('Fitur ini khusus grup.')
  if (!isAdmin && !isOwner) return m.reply('Khusus admin grup.')
  const sock = rawSock(conn)
  if (!sock || typeof sock.sendMessage !== 'function') throw 'Socket WhatsApp belum siap.'

  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}
  if (!chat.notifberita) {
    chat.notifberita = { status: false, keyword: 'populer', interval: 30, lastUrl: '' }
  }

  if (command === 'notifberita') {
    if (!text) {
      return m.reply(`乂 *NOTIF BERITA DETIK*\n\n${usedPrefix}notifberita on\n${usedPrefix}notifberita off\n${usedPrefix}notifberita status\n${usedPrefix}setberita populer\n${usedPrefix}setberita teknologi\n${usedPrefix}intervalberita 30`)
    }
    if (text === 'on') {
      chat.notifberita.status = true
      startBerita(sock, m.chat)
      await sendBerita(sock, m.chat)
      return m.reply('✅ Notifikasi berita grup berhasil diaktifkan.')
    }
    if (text === 'off') {
      chat.notifberita.status = false
      if (global.beritaInterval.has(m.chat)) {
        clearInterval(global.beritaInterval.get(m.chat))
        global.beritaInterval.delete(m.chat)
      }
      return m.reply('✅ Notifikasi berita grup berhasil dimatikan.')
    }
    if (text === 'status') {
      return m.reply(`乂 *STATUS NOTIF BERITA*\n\nStatus: ${chat.notifberita.status ? 'Aktif' : 'Mati'}\nKeyword: ${chat.notifberita.keyword}\nInterval: ${chat.notifberita.interval} menit`)
    }
  }

  if (command === 'setberita') {
    if (!text) return m.reply(`Contoh:\n${usedPrefix}setberita populer\n${usedPrefix}setberita teknologi`)
    chat.notifberita.keyword = text.toLowerCase()
    chat.notifberita.lastUrl = ''
    return m.reply(`✅ Keyword berita diubah ke: *${text}*`)
  }

  if (command === 'intervalberita') {
    let menit = parseInt(text)
    if (!menit || menit < 5) return m.reply('Minimal interval 5 menit.')
    chat.notifberita.interval = menit
    if (chat.notifberita.status) startBerita(sock, m.chat)
    return m.reply(`✅ Interval berita diubah ke *${menit} menit*.`)
  }
}
handler.help = ['notifberita', 'setberita', 'intervalberita']
handler.tags = ['group']
handler.command = /^(notifberita|setberita|intervalberita|not|se|inte)$/i
handler.group = true
handler.cooldown = 5000

module.exports = handler
