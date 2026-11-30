// plugins/tools/carbon.js — Port xorizn-bot carbon.js (ISC).
// Perintah: carbon, carboncode, carbonify. Ubah kode jadi gambar ala Carbon.
// Adaptasi target:
// - @microlink/mql TIDAK terpasang -> diganti puppeteer 25.19.0 (terpasang,
//   Chrome bundled terverifikasi di VPS): buka carbon.now.sh dengan URL
//   yang sama, screenshot elemen .export-container. Terverifikasi live di
//   VPS 2026-11-29 (screenshot PNG 5.366 byte).
// - error handler xorizn dihapus; react via raw sock;
//   kirim gambar via conn.sendFile; branding 'xorizn-bot' dihapus.
'use strict'

const puppeteer = require('puppeteer')

const THEMES = [
  'dracula-pro', 'monokai', 'nord', 'solarized-dark', 'solarized-light',
  'one-dark', 'material', 'panda-syntax', 'night-owl', 'cobalt2'
]

const FONTS = [
  'Fira Code', 'JetBrains Mono', 'Hack', 'Source Code Pro', 'Inconsolata',
  'Droid Sans Mono', 'Anonymous Pro'
]

function buildCarbonUrl(config) {
  const theme = THEMES.includes(config.theme) ? config.theme : 'dracula-pro'
  const font = FONTS.includes(config.font) ? config.font : 'Fira Code'

  const params = new URLSearchParams({
    bg: config.background,
    t: theme,
    wt: 'none',
    l: config.language || 'auto',
    ds: 'false',
    dsyoff: '20px',
    dsblur: '68px',
    wc: 'true',
    wa: 'true',
    pv: '56px',
    ph: '56px',
    ln: config.lineNumbers ? 'true' : 'false',
    fl: '1',
    fm: font,
    fs: config.fontSize || '14px',
    lh: '152%',
    si: 'false',
    es: '2x',
    wm: 'false'
  })

  params.append('code', config.code)
  return `https://carbon.now.sh/?${params.toString()}`
}

async function react(conn, m, emoji) {
  try {
    const raw = (conn && conn.sock) || conn
    await raw.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => null)
  } catch {}
}

const handler = async (m, { conn, text, usedPrefix }) => {
  const code = (text || '').trim() || (m.quoted && m.quoted.text ? m.quoted.text.trim() : '')

  if (!code) {
    return m.reply(
      '🖥️ *CARBON CODE*\n\n' +
      'Fitur ini mengubah teks kode program kamu menjadi gambar cantik ala Carbon\n\n' +
      '*Cara pakai:*\n' +
      `> \`${usedPrefix}carbon <kode>\`\n` +
      '> Atau kamu bisa reply pesan yang berisi kode\n\n' +
      '*Contoh:*\n' +
      `> \`${usedPrefix}carbon console.log("Halo")\``
    )
  }

  await react(conn, m, '🕕')

  let browser = null
  try {
    const config = {
      code,
      language: 'auto',
      theme: 'dracula-pro',
      font: 'Fira Code',
      fontSize: '14px',
      background: 'rgba(226,233,239,1)',
      lineNumbers: true,
      width: 1024,
      height: 768
    }

    const targetUrl = buildCarbonUrl(config)

    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
    })
    const page = await browser.newPage()
    await page.setViewport({ width: config.width, height: config.height })
    await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 60000 })
    await new Promise((r) => setTimeout(r, 3000))
    const el = await page.$('.export-container')
    if (!el) throw new Error('Gagal generate carbon gambar (elemen tidak ditemukan)')
    const shot = await el.screenshot({ type: 'png' })
    await browser.close()
    browser = null

    if (!shot || !shot.length) throw new Error('Gagal generate carbon gambar')
    await conn.sendFile(m.chat, shot, 'carbon.png', '', m)
    await react(conn, m, '✅')
  } catch (err) {
    if (browser) await browser.close().catch(() => {})
    console.error('[CARBON ERROR]', err)
    await react(conn, m, '❌')
    return m.reply(`❌ Gagal membuat gambar carbon: ${err.message || err}`)
  }
}

handler.help = ['carbon <kode>']
handler.tags = ['tools']
handler.command = ['carbon', 'carboncode', 'carbonify', 'carb', 'crb']
handler.limit = true

module.exports = handler
